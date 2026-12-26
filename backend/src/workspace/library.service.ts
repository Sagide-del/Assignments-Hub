import { BadRequestException, ConflictException, ForbiddenException, HttpException, Injectable, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { PersonalResourcePublication, Prisma, Role } from "@prisma/client";
import { randomUUID } from "crypto";
import { AcademicService } from "../academic/academic.service";
import { AuditService } from "../audit/audit.service";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { checkDocument, documentHash, DocumentWriterService, DOCUMENTS } from "../curriculum-registry/document-writer.service";
import { choosePlace, Destination, labOfRoute, toolsOf } from "../curriculum-registry/destinations";
import { CurriculumGroundingService, levelCode } from "../curriculum-registry/grounding.service";
import { PdfService } from "../pdf/pdf.service";
import { PrismaService } from "../prisma/prisma.service";
import { allowedAssignmentSubject } from "../student/assignment-subjects";
import { allowedSubject, subjectKey } from "../student/student-scope.policy";
import { labConfigFor } from "../student/lab-config.policy";
import { StudentScopeService } from "../student/student-scope.service";
import { TeacherProductivityAccess } from "../teacher/productivity-access.service";
import { TeacherSubscriptionService } from "../teacher/subscription.service";
import { BrowseLibraryDto, GenerateOwnDto, ListLibraryDto, ProgressDto, PublishLibraryDto, ReviewLibraryDto, ReviewManyDto, ScheduleLibraryDto, Stage, SUPPORT, UpdateLibraryDto } from "./library.dto";
import { PRACTICE_LEVELS } from "./explorer.service";
import { schoolPeriod } from "./school-periods";
import { checkWritten } from "../curriculum-registry/quality";
import { documentHtml, lessonHeading } from "./document-html";
import { clashes, periodWindow, planReleases } from "./publication-schedule";
import { WorkspaceService } from "./workspace.service";

const WEEK = 7 * 86_400_000;
const SUMMARY = {
  id: true, type_code: true, title: true, level: true, subject: true, strand: true, difficulty: true, review_status: true, updated_at: true,
  type: { select: { label: true } },
} as const;

/** A cycle repeats: week 2 of 4 shows a document every fourth week, starting in the second week after publish_at. */
/** A lesson for a class belongs to the school curriculum, so its teaching methods are read as diploma study. */
export const METHOD_TYPE = "STUDY_GUIDES";

export function isLive(p: Pick<PersonalResourcePublication, "publish_at" | "expires_at" | "cycle_weeks" | "cycle_week">, now = new Date()) {
  if (p.publish_at > now || (p.expires_at && p.expires_at <= now)) return false;
  if (!p.cycle_weeks) return true;
  return (Math.floor((now.getTime() - p.publish_at.getTime()) / WEEK) % p.cycle_weeks) + 1 === p.cycle_week;
}

type Target = Destination & { resource_id: string; profile: string; school_id: number | null };
const sameTarget = (a: Omit<Target, "component"> & { component: string | null }, b: Target) =>
  a.resource_id === b.resource_id && a.profile === b.profile && a.school_id === b.school_id && a.component === b.component && a.lab === b.lab;

function stageOf(row: { review_status: string | null; withdrawn_at: Date | null }, publications: { publish_at: Date; expires_at: Date | null }[], now: Date): Stage {
  if (row.review_status !== "APPROVED") return row.review_status === "REJECTED" ? "REJECTED" : "AWAITING_REVIEW";
  if (publications.some((p) => p.publish_at <= now && (!p.expires_at || p.expires_at > now))) return "PUBLISHED";
  if (publications.some((p) => p.publish_at > now)) return "SCHEDULED";
  return row.withdrawn_at ? "WITHDRAWN" : "APPROVED";
}

/** Platform documents: written by a batch, reviewed by a person, then published to chosen accounts. */
@Injectable()
export class LibraryDocumentService {
  constructor(
    private readonly db: PrismaService,
    private readonly curriculum: CurriculumGroundingService,
    private readonly workspace: WorkspaceService,
    private readonly students: StudentScopeService,
    private readonly teachers: TeacherProductivityAccess,
    private readonly subscriptions: TeacherSubscriptionService,
    private readonly writer: DocumentWriterService,
    private readonly audit: AuditService,
    private readonly academic: AcademicService,
    private readonly pdf: PdfService,
  ) {}

  async adminList(q: ListLibraryDto) {
    const where: Prisma.PersonalResourceWhereInput = {
      review_status: q.status ?? { not: null }, ...(q.level ? { level: q.level } : {}), ...(q.subject ? { subject: q.subject } : {}), ...(q.type ? { type_code: q.type } : {}),
    };
    const now = new Date(), live = { publish_at: { lte: now }, OR: [{ expires_at: null }, { expires_at: { gt: now } }] }, later = { publish_at: { gt: now } };
    const none = { AND: [{ publications: { none: live } }, { publications: { none: later } }] };
    const and: Prisma.PersonalResourceWhereInput[] = [];
    if (q.stage) and.push({
      AWAITING_REVIEW: { review_status: "DRAFT" }, REJECTED: { review_status: "REJECTED" },
      APPROVED: { review_status: "APPROVED", withdrawn_at: null, ...none }, WITHDRAWN: { review_status: "APPROVED", withdrawn_at: { not: null }, ...none },
      SCHEDULED: { review_status: "APPROVED", publications: { none: live, some: later } }, PUBLISHED: { review_status: "APPROVED", publications: { some: live } },
    }[q.stage] as Prisma.PersonalResourceWhereInput);
    if (q.strand) and.push({ strand: q.strand });
    if (q.difficulty) and.push({ difficulty: q.difficulty });
    if (q.search) and.push({ title: { contains: q.search, mode: "insensitive" } });
    if (q.profile || q.component) {
      // Where it was written for, or where it has been published.
      const meant = await this.db.$queryRaw<{ resource_id: string }[]>`SELECT resource_id FROM curriculum_resource_provenance WHERE kind = 'document'
        AND (${q.profile ?? null}::text IS NULL OR provenance->>'intended_profile' = ${q.profile ?? null}) AND (${q.component ?? null}::text IS NULL OR provenance->'destination'->>'component' = ${q.component ?? null})`;
      and.push({ OR: [{ id: { in: meant.map((m) => m.resource_id) } }, { publications: { some: { ...(q.profile ? { profile: q.profile } : {}), ...(q.component ? { component: q.component } : {}) } } }] });
    }
    where.AND = and;
    const page = q.page ?? 1, pageSize = 25;
    const [total, items] = await Promise.all([
      this.db.personalResource.count({ where }),
      this.db.personalResource.findMany({ where, select: { ...SUMMARY, withdrawn_at: true, _count: { select: { publications: true, versions: true } }, publications: { select: { publish_at: true, expires_at: true, profile: true, component: true } } }, orderBy: [{ updated_at: "desc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize }),
    ]);
    const made = items.length ? await this.db.$queryRaw<{ resource_id: string; cost_usd: number | null; component: string | null; profile: string | null }[]>`
      SELECT resource_id, (provenance->'generation'->>'cost_usd')::float / greatest(1, coalesce((provenance->'generation'->>'resources')::float, 1)) AS cost_usd, provenance->'destination'->>'component' AS component, provenance->>'intended_profile' AS profile
      FROM curriculum_resource_provenance WHERE kind = 'document' AND resource_id IN (${Prisma.join(items.map((i) => i.id))})` : [];
    const shown = items.map(({ publications, ...i }) => {
      const m = made.find((x) => x.resource_id === i.id);
      return { ...i, stage: stageOf(i, publications, now), cost_usd: m?.cost_usd ?? null, meant_for: { profile: m?.profile ?? null, component: m?.component ?? null }, places: [...new Set(publications.map((p) => `${p.profile}|${p.component ?? ""}`))].map((p) => ({ profile: p.split("|")[0], component: p.split("|")[1] || null })) };
    });
    return { page, pageSize, total, items: shown, publishing_enabled: this.curriculum.flag("CURRICULUM_PUBLISHING_ENABLED") };
  }

  async adminGet(id: string) {
    const row = await this.db.personalResource.findFirst({ where: { id, review_status: { not: null } }, include: { type: { select: { label: true, profiles: { select: { profile: true } } } }, publications: { orderBy: { id: "asc" }, include: { period: { select: { name: true } } } }, versions: { orderBy: { id: "desc" }, take: 20 } } });
    if (!row) throw new NotFoundException("Document not found.");
    const [provenance, traces] = await Promise.all([this.curriculum.provenanceOf("document", id), this.curriculum.traces("document", [id])]);
    return { ...row, stage: stageOf(row, row.publications, new Date()), provenance, quality: checkWritten(row, traces.get(id)) };
  }

  /** A changed document needs review again, so it also stops being published. */
  async edit(id: string, dto: UpdateLibraryDto, actor: AuthenticatedUser) {
    const row = await this.adminGet(id);
    const clean = checkDocument(dto, row.type_code);
    try {
      await this.db.$transaction(async (tx) => {
        await this.claim(tx, id, dto.updated_at, { ...clean, content_hash: documentHash(clean.body), review_status: "DRAFT", reviewed_by: null, reviewed_at: null });
        await tx.personalResourceVersion.create({ data: { resource_id: id, title: row.title, body: row.body, review_status: row.review_status, replaced_by: actor.id } });
        await tx.personalResourcePublication.deleteMany({ where: { resource_id: id } });
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new ConflictException("Another document already has this text.");
      throw e;
    }
    this.log("edited", id, actor);
    return this.adminGet(id);
  }

  async review(id: string, dto: ReviewLibraryDto, actor: AuthenticatedUser) {
    const row = await this.adminGet(id);
    if (dto.decision === "APPROVED") {
      checkDocument(row, row.type_code);
      await this.curriculum.assertCurrent("document", id);
    }
    await this.db.$transaction(async (tx) => {
      await this.claim(tx, id, dto.updated_at, { review_status: dto.decision, reviewed_by: actor.id, reviewed_at: new Date() });
      if (dto.decision === "REJECTED") await tx.personalResourcePublication.deleteMany({ where: { resource_id: id } });
    });
    this.log(dto.decision.toLowerCase(), id, actor, { note: dto.note });
    return this.adminGet(id);
  }

  /** Approves several documents that a reviewer has read. One that changed meanwhile, or has a certain fault, is kept back with the reason. */
  async reviewMany(dto: ReviewManyDto, actor: AuthenticatedUser) {
    const kept: { id: string; reason: string }[] = [];
    let approved = 0;
    for (const { id, updated_at } of dto.items) {
      try {
        const fault = (await this.adminGet(id)).quality.find((f) => f.severity === "PROBLEM");
        if (fault) throw new BadRequestException(fault.message);
        await this.review(id, { decision: "APPROVED", updated_at }, actor);
        approved++;
      } catch (e) {
        if (!(e instanceof HttpException)) throw e;
        kept.push({ id, reason: e.message });
      }
    }
    return { approved, kept };
  }

  async publish(id: string, dto: PublishLibraryDto, actor: AuthenticatedUser) {
    this.need("CURRICULUM_PUBLISHING_ENABLED", "Publishing curriculum documents is switched off.");
    const row = await this.adminGet(id);
    if (row.review_status !== "APPROVED") throw new BadRequestException("Approve this document before publishing it.");
    if (!row.type.profiles.some((p) => p.profile === dto.profile)) throw new BadRequestException("This content type is not for that audience.");
    if (!dto.cycle_weeks !== !dto.cycle_week || (dto.cycle_week ?? 0) > (dto.cycle_weeks ?? 0)) throw new BadRequestException("Choose a week within the publishing cycle.");
    await this.checkAudience([dto.profile], dto);
    const place = choosePlace(dto, row.provenance?.destination, row.type_code, dto.profile, row.level!, row.subject!);
    const window = { ...(await this.window(dto)), cycle_weeks: dto.cycle_weeks ?? null, cycle_week: dto.cycle_week ?? null };
    await this.curriculum.assertCurrent("document", id);
    const made = await this.db.$transaction(async (tx) => {
      // Holds the row, so an edit cannot slip an unreviewed text under this publication.
      const [locked] = await tx.$queryRaw<{ review_status: string }[]>`SELECT review_status FROM personal_resource WHERE id = ${id} FOR UPDATE`;
      if (locked?.review_status !== "APPROVED") throw new ConflictException("This document changed. Reload it and try again.");
      const target = { resource_id: id, profile: dto.profile, school_id: dto.school_id ?? null, ...place };
      if ((await this.sameTarget(tx, [id])).some((p) => sameTarget(p, target) && clashes(p, window))) throw new ConflictException("It is already published there for some of this time.");
      await tx.$executeRaw`UPDATE personal_resource SET withdrawn_at = NULL WHERE id = ${id}`;
      return tx.personalResourcePublication.create({ data: { ...target, ...window, requires_subscription: dto.requires_subscription ?? false, created_by: actor.id } });
    });
    this.log("published", id, actor, { publication: made.id, profile: dto.profile, component: place.component, lab: place.lab });
    return made;
  }

  /** Previews a rotation of approved documents, or starts it when an administrator is given. What is already published there is left out. */
  async schedule(dto: ScheduleLibraryDto, actor?: AuthenticatedUser) {
    if (actor) this.need("CURRICULUM_PUBLISHING_ENABLED", "Publishing curriculum documents is switched off.");
    if (!dto.ids && !dto.level && !dto.subject && !dto.type) throw new BadRequestException("Choose documents, or a level, subject or content type.");
    await this.checkAudience(dto.profiles, dto);
    const window = await this.window(dto);
    const rows = await this.db.personalResource.findMany({
      where: { review_status: "APPROVED", ...(dto.ids ? { id: { in: dto.ids } } : {}), ...(dto.level ? { level: dto.level } : {}), ...(dto.subject ? { subject: dto.subject } : {}), ...(dto.type ? { type_code: dto.type } : {}) },
      select: { id: true, title: true, level: true, subject: true, type_code: true, type: { select: { profiles: { select: { profile: true } } } } }, orderBy: [{ level: "asc" }, { subject: "asc" }, { strand: "asc" }, { title: "asc" }, { id: "asc" }], take: 201,
    });
    if (rows.length > 200) throw new BadRequestException("One schedule may hold at most 200 documents. Choose fewer.");
    const skipped: { id: string; title: string; reason: string }[] = [];
    const outdated = await this.curriculum.outdated("document", rows.map((r) => r.id));
    const intended = await this.curriculum.destinations(rows.map((r) => r.id));
    const targets = new Map<string, { profile: (typeof dto.profiles)[number]; place: Destination }[]>();
    const ready = rows.flatMap((r) => {
      const skip = (reason: string) => { skipped.push({ id: r.id, title: r.title, reason }); return []; };
      if (outdated.has(r.id)) return skip("A learning outcome behind it was withdrawn or changed.");
      const profiles = dto.profiles.filter((p) => r.type.profiles.some((t) => t.profile === p));
      if (!profiles.length) return skip("Its content type is not for that audience.");
      try {
        targets.set(r.id, profiles.map((profile) => ({ profile, place: choosePlace(dto, intended.get(r.id), r.type_code, profile, r.level!, r.subject!) })));
      } catch (e) {
        if (!(e instanceof BadRequestException)) throw e;
        return skip(e.message);
      }
      return [{ id: r.id, title: r.title, level: r.level!, subject: r.subject!, component: targets.get(r.id)![0].place.component }];
    });
    const plan = (items: typeof ready) => planReleases(items, { start: window.publish_at, until: window.expires_at, every: dto.every, per_release: dto.per_release, rotate_by: dto.rotate_by, keep: dto.keep ?? false });
    const build = async (tx: Prisma.TransactionClient) => {
      const existing = await this.sameTarget(tx, ready.map((r) => r.id));
      const span = { publish_at: window.publish_at, expires_at: window.expires_at };
      const free = ready.filter((r) => {
        const taken = targets.get(r.id)!.some((t) => existing.some((p) => sameTarget(p, { resource_id: r.id, profile: t.profile, school_id: dto.school_id ?? null, ...t.place }) && clashes(p, span)));
        if (taken) skipped.push({ id: r.id, title: r.title, reason: "It is already published there in this time." });
        return !taken;
      });
      return plan(free);
    };
    const present = ({ releases, left }: ReturnType<typeof plan>) => ({
      enabled: this.curriculum.flag("CURRICULUM_PUBLISHING_ENABLED"),
      releases: releases.map((r) => ({ ...r, items: r.items.map((i) => ({ ...i, places: targets.get(i.id)!.map((t) => ({ profile: t.profile, ...t.place })) })) })),
      publications: releases.flatMap((r) => r.items).reduce((n, i) => n + targets.get(i.id)!.length, 0),
      left: left.map(({ id, title }) => ({ id, title })), skipped,
    });
    if (!actor) return present(await build(this.db));
    const series_id = randomUUID();
    const planned = await this.db.$transaction(async (tx) => {
      const ids = ready.map((r) => r.id).sort();
      const locked = ids.length ? await tx.$queryRaw<{ review_status: string }[]>`SELECT review_status FROM personal_resource WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE` : [];
      if (locked.length !== ids.length || locked.some((l) => l.review_status !== "APPROVED")) throw new ConflictException("A document changed. Check the schedule again.");
      const result = await build(tx), released = result.releases.flatMap((r) => r.items.map((i) => i.id));
      if (released.length) await tx.$executeRaw`UPDATE personal_resource SET withdrawn_at = NULL WHERE id IN (${Prisma.join(released)})`;
      await tx.personalResourcePublication.createMany({ data: result.releases.flatMap((r) => r.items.flatMap((i) => targets.get(i.id)!.map((t) => ({
        resource_id: i.id, profile: t.profile, school_id: dto.school_id ?? null, ...t.place, requires_subscription: dto.requires_subscription ?? false,
        publish_at: r.publish_at, expires_at: r.expires_at, period_id: window.period_id, series_id, created_by: actor.id,
      })))) });
      return result;
    }, { timeout: 30_000 });
    const shown = present(planned);
    if (!shown.publications) throw new BadRequestException("Nothing can be published with this schedule.");
    this.log("scheduled", series_id, actor, { publications: shown.publications });
    return { ...shown, series_id };
  }

  /** Ends a rotation. Readers keep their own records. */
  async cancelSeries(series_id: string, actor: AuthenticatedUser) {
    const ids = [...new Set((await this.db.personalResourcePublication.findMany({ where: { series_id }, select: { resource_id: true } })).map((p) => p.resource_id))];
    const { count } = await this.db.personalResourcePublication.deleteMany({ where: { series_id } });
    if (!count) throw new NotFoundException("Schedule not found.");
    await this.markWithdrawn(ids);
    this.log("schedule_cancelled", series_id, actor, { publications: count });
    return { removed: count };
  }

  private async checkAudience(profiles: string[], dto: { school_id?: number; requires_subscription?: boolean }) {
    if (dto.school_id && profiles.some((p) => !["LS", "TS"].includes(p))) throw new BadRequestException("Only school accounts can be limited to a school.");
    if (dto.requires_subscription && profiles.includes("DT")) throw new BadRequestException("Trainee accounts have no subscription.");
    if (dto.school_id && !(await this.db.school.findUnique({ where: { id: dto.school_id }, select: { id: true } }))) throw new NotFoundException("School not found.");
  }

  private async window(dto: { period_id?: number; school_id?: number; publish_at?: string; expires_at?: string }) {
    if (dto.period_id) {
      if (dto.publish_at || dto.expires_at) throw new BadRequestException("Choose a term or holiday, or your own dates, not both.");
      const period = await schoolPeriod(this.db, dto.period_id, dto.school_id ?? null);
      if (!period) throw new NotFoundException("Period not found.");
      const { start, end } = periodWindow(period);
      if (end <= new Date()) throw new BadRequestException(`${period.name} has ended.`);
      return { publish_at: start, expires_at: end, period_id: period.id };
    }
    const publish_at = dto.publish_at ? new Date(dto.publish_at) : new Date(), expires_at = dto.expires_at ? new Date(dto.expires_at) : null;
    if (expires_at && expires_at <= publish_at) throw new BadRequestException("The end date must be after the start date.");
    return { publish_at, expires_at, period_id: null };
  }
  private sameTarget(tx: Prisma.TransactionClient, ids: string[]) {
    return tx.personalResourcePublication.findMany({ where: { resource_id: { in: ids }, OR: [{ expires_at: null }, { expires_at: { gt: new Date() } }] } });
  }

  async unpublish(id: string, publication: number, actor: AuthenticatedUser) {
    const { count } = await this.db.personalResourcePublication.deleteMany({ where: { id: publication, resource_id: id } });
    if (!count) throw new NotFoundException("Publication not found.");
    await this.markWithdrawn([id]);
    this.log("unpublished", id, actor, { publication });
    return { removed: true };
  }

  /** Takes a document back from every workspace. It stays approved in the repository, and readers keep their own records. */
  async withdraw(id: string, actor: AuthenticatedUser) {
    const { count } = await this.db.personalResourcePublication.deleteMany({ where: { resource_id: id } });
    if (!count) throw new BadRequestException("This document is not published.");
    await this.markWithdrawn([id]);
    this.log("withdrawn", id, actor, { publications: count });
    return this.adminGet(id);
  }
  /** Raw, so that `updated_at` keeps meaning the text a reviewer read. */
  private async markWithdrawn(ids: string[]) {
    if (ids.length) await this.db.$executeRaw`UPDATE personal_resource r SET withdrawn_at = now() AT TIME ZONE 'UTC' WHERE id IN (${Prisma.join(ids)}) AND NOT EXISTS (SELECT 1 FROM personal_resource_publication p WHERE p.resource_id = r.id)`;
  }

  /**
   * Published documents this account may open: its profile, school, grade, subjects and subscription all count.
   * Each one says where it belongs. A learner is shown lab activities only for the lab they have.
   */
  async list(actor: AuthenticatedUser, q: BrowseLibraryDto = {}, id?: string) {
    const own = await this.workspace.profile(actor);
    if (!own || !this.curriculum.flag("CURRICULUM_PUBLISHING_ENABLED")) return [];
    if (q.audience && actor.role !== Role.TEACHER) throw new ForbiddenException("Teacher access required.");
    // A teacher may read what the same kind of learner account receives, in order to assign it.
    const profile = q.audience ? (own === "TI" ? "LI" : "LS") : own;
    const now = new Date();
    // A publication that lasts a whole platform period follows this school's own dates for that period.
    const own_dates = (await this.db.academicPeriod.findMany({ where: { school_id: actor.schoolId ?? -1, replaces_id: { not: null } }, include: { replaces: true } })).map((p) => {
      const from = periodWindow(p.replaces!);
      return { ...periodWindow(p), whole: { period_id: p.replaces_id!, publish_at: from.start, expires_at: from.end } };
    });
    const usual = { publish_at: { lte: now }, OR: [{ expires_at: null }, { expires_at: { gt: now } }] };
    const timed: Prisma.PersonalResourcePublicationWhereInput = own_dates.length
      ? { OR: [{ ...usual, AND: [{ OR: [{ period_id: null }, { NOT: { OR: own_dates.map((d) => d.whole) } }] }] }, ...own_dates.filter((d) => d.start <= now && now < d.end).map((d) => d.whole)] }
      : usual;
    const live: Prisma.PersonalResourcePublicationWhereInput = {
      profile, ...(q.component ? { component: q.component } : {}),
      AND: [timed, { OR: [{ school_id: null }, { school_id: actor.schoolId }] }],
    };
    const scope = actor.role === Role.STUDENT ? await this.students.getStudentScope(actor.id, actor.schoolId) : null;
    const lab = scope && labOfRoute(labConfigFor(scope).route);
    const rows = await this.db.personalResource.findMany({
      where: { ...(id ? { id } : {}), review_status: "APPROVED", ...(scope ? { level: `G${scope.grade}` } : {}), publications: { some: live } },
      select: { ...SUMMARY, publications: { where: live }, progress: { where: { user_id: actor.id }, select: { status: true, evidence: true, completed_at: true } } },
      orderBy: [{ subject: "asc" }, { title: "asc" }, { id: "asc" }], take: 1000,
    });
    const taught = actor.role === Role.TEACHER && rows.length ? await this.teachers.classes(actor.id).catch(() => []) : [];
    let subscribed: boolean | undefined;
    const visible = [];
    for (const { publications, progress, review_status: _, ...row } of rows) {
      if (scope && !allowedSubject(scope, row.subject!) && !allowedAssignmentSubject(scope, row.subject!)) continue;
      let open = publications.map((p) => {
        const d = own_dates.find((x) => x.whole.period_id === p.period_id && x.whole.publish_at.getTime() === p.publish_at.getTime() && x.whole.expires_at.getTime() === p.expires_at?.getTime());
        return d ? { ...p, publish_at: d.start, expires_at: d.end } : p;
      }).filter((p) => isLive(p, now) && (!scope || !p.lab || p.lab === lab));
      if (!open.length) continue;
      if (open.some((p) => p.requires_subscription) && !(subscribed ??= await this.subscribed(actor, own))) open = open.filter((p) => !p.requires_subscription);
      if (!open.length) continue;
      const places = [...new Map(open.map((p) => [`${p.component}|${p.lab}|${p.tool}`, { component: p.component, lab: p.lab, tool: p.tool }])).values()];
      visible.push({
        ...row, places, since: open.reduce((d, p) => (p.publish_at > d ? p.publish_at : d), open[0].publish_at), progress: progress[0] ?? null,
        ...(actor.role === Role.TEACHER ? { mine: taught.some((c) => levelCode(c.stream.grade) === row.level && subjectKey(c.subject) === subjectKey(row.subject!)) } : {}),
      });
    }
    return visible;
  }

  async get(id: string, actor: AuthenticatedUser) {
    let [row] = await this.list(actor, {}, id);
    if (!row && actor.role === Role.TEACHER) [row] = await this.list(actor, { audience: "LEARNERS" }, id);
    if (!row) throw new NotFoundException("Document not found.");
    try {
      await this.curriculum.assertCurrent("document", id);
    } catch (e) {
      if (!(e instanceof HttpException)) throw e;
      throw new NotFoundException("This document is being reviewed.");
    }
    const { body } = await this.db.personalResource.findUniqueOrThrow({ where: { id }, select: { body: true } });
    return { ...row, places: row.places.map((p) => ({ ...p, open: p.lab ? toolsOf(p.lab).find((t) => t.key === p.tool) ?? null : null })), body, curriculum: await this.curriculum.describe("document", id) };
  }

  /** What a reader did with a document. Finished work is not reopened by reading it again. */
  async progress(id: string, dto: ProgressDto, actor: AuthenticatedUser) {
    const [row] = await this.list(actor, {}, id);
    if (!row) throw new NotFoundException("Document not found.");
    const key = { resource_id: id, user_id: actor.id }, done = dto.status === "COMPLETED";
    await this.db.$executeRaw`INSERT INTO personal_resource_progress (resource_id, user_id, status, evidence, completed_at, updated_at)
      VALUES (${id}, ${actor.id}, ${dto.status}, ${dto.evidence ?? null}, ${done ? new Date() : null}, now())
      ON CONFLICT (resource_id, user_id) DO UPDATE SET evidence = coalesce(EXCLUDED.evidence, personal_resource_progress.evidence), updated_at = now(),
        status = CASE WHEN personal_resource_progress.status = 'COMPLETED' THEN 'COMPLETED' ELSE EXCLUDED.status END,
        completed_at = coalesce(personal_resource_progress.completed_at, EXCLUDED.completed_at)`;
    return this.db.personalResourceProgress.findUniqueOrThrow({ where: { resource_id_user_id: key }, select: { status: true, evidence: true, completed_at: true } });
  }

  /** On-demand: a teacher or trainee writes a document for a subject they teach or study. It stays private to them. */
  async generateOwn(dto: GenerateOwnDto, actor: AuthenticatedUser) {
    this.need("CURRICULUM_CONTEXT_ENABLED", "Curriculum-guided writing is switched off.");
    this.need("CURRICULUM_GENERATION_ENABLED", "Curriculum-guided writing is switched off.");
    const profile = await this.workspace.profile(actor);
    if (!profile || !["TS", "TI", "DT"].includes(profile)) throw new ForbiddenException("Teacher or trainee access required.");
    if (!DOCUMENTS[dto.type_code] || !(await this.workspace.resourceTypes(actor)).some((t) => t.code === dto.type_code))
      throw new BadRequestException("Choose a document type available in your workspace.");
    if (actor.role === Role.TEACHER) {
      if (!(await this.subscriptions.getStatus(actor.id)).isActive) throw new ForbiddenException({ message: "Subscription required.", upgradeUrl: "/teacher/subscribe" });
      const level = levelCode(dto.grade);
      if (!(await this.teachers.classes(actor.id)).some((c) => levelCode(c.stream.grade) === level && subjectKey(c.subject) === subjectKey(dto.subject)))
        throw new ForbiddenException("Choose a grade and subject you teach.");
    }
    const level = levelCode(dto.grade)!, course = level === "DTE";
    if (profile === "DT" && !course && !(PRACTICE_LEVELS as readonly string[]).includes(level)) throw new ForbiddenException("Choose a pre-primary or primary class, or your diploma course.");
    if (dto.method_area && (profile !== "DT" || course)) throw new BadRequestException("Teaching methods are added when a trainee writes for a class.");
    if (!dto.topic && !dto.strand && !dto.sub_strand && !dto.outcomes?.length && dto.type_code !== "SCHEMES_OF_WORK") throw new BadRequestException("Choose a strand, sub-strand or outcomes for this document.");
    await this.academic.check({ level, subject: dto.subject, pathway: dto.pathway, track: dto.track });
    const grounding = await this.curriculum.require({
      grade: dto.grade, subject: dto.subject, topic: dto.topic, strand: dto.strand, subStrand: dto.sub_strand, outcomes: dto.outcomes, version: dto.version,
      resourceType: dto.type_code, profile, detail: dto.type_code === "SCHEMES_OF_WORK" ? "OUTLINE" : "FULL",
    });
    // The class curriculum says what is taught; the diploma area says how the trainee is learning to teach it.
    const method = dto.method_area
      ? await this.curriculum.require({ grade: "DTE", subject: dto.method_area, strand: dto.method_strand, subStrand: dto.method_sub_strand, outcomes: dto.method_outcomes, resourceType: METHOD_TYPE, profile, detail: "OUTLINE" }) : null;
    const text = method ? `${grounding.text}\nTeach the class outcomes above. Use the diploma course below only for teaching methods, and do not teach its content to the class.${method.text}` : grounding.text;
    const usual = DOCUMENTS[dto.type_code], minutes = dto.lesson?.minutes;
    const spec = { ...usual, purpose: minutes && usual.purpose.includes("40-minute") ? usual.purpose.replace("40-minute", `${minutes}-minute`) : usual.purpose, extra: `${minutes && !usual.purpose.includes("40-minute") ? ` It must fit a lesson of ${minutes} minutes.` : ""}${dto.support ? ` ${SUPPORT[dto.support]}` : ""}` };
    const doc = await this.writer.write(dto.type_code, { ...grounding, text }, { profile, difficulty: dto.difficulty ?? "MIXED" }, { userId: actor.id, schoolId: actor.schoolId }, undefined, spec);
    const row = await this.workspace.createPersonal({ type_code: dto.type_code, title: doc.title, body: lessonHeading(dto.lesson) + doc.body }, actor);
    await this.curriculum.record("document", [row.id], grounding, actor.id, undefined, { result: doc.result });
    return row;
  }

  /** A person's own document with the curriculum it was written from, so it can be written again. */
  async getOwn(id: string, actor: AuthenticatedUser) {
    const row = await this.workspace.getPersonal(id, actor), p = await this.curriculum.provenanceOf("document", id);
    return { ...row, curriculum: p && { level: p.level, subject: p.subject, version: p.curriculum_version, outcomes: p.outcomes.map((o) => o.id), sub_strands: [...new Map(p.outcomes.map((o) => [`${o.strand}|${o.sub_strand}`, { strand: o.strand, sub_strand: o.sub_strand }])).values()] } };
  }

  /** For printing and offline use. Teachers download with their existing subscription, as for schemes and lesson plans. */
  async exportOwn(id: string, format: "pdf" | "word", actor: AuthenticatedUser, plain = false) {
    const row = await this.workspace.getPersonal(id, actor);
    if (actor.role === Role.TEACHER && !(await this.subscriptions.getStatus(actor.id)).isActive) throw new ForbiddenException({ message: "Subscription required.", upgradeUrl: "/teacher/subscribe" });
    if (plain) {
      const own = { title: row.title, content_html: documentHtml(row.body) };
      return format === "pdf" ? this.pdf.generatePersonalDocument(own) : Buffer.from(await this.pdf.personalDocumentHtml(own));
    }
    const type = await this.db.curriculumResourceType.findUnique({ where: { code: row.type_code }, select: { label: true } });
    const learners = ["WORKSHEETS", "PRACTICE_QUESTIONS", "ASSIGNMENTS", "PRACTICAL_ACTIVITY", "EXAMINATIONS", "MOCK_EXAMINATIONS"].includes(row.type_code) && !/\bname\b[^\n]{0,12}_{3}/i.test(row.body), subject = (await this.curriculum.provenanceOf("document", id))?.subject;
    const data = { subject, name_line: learners, title: row.title, metadata: [type?.label, actor.name].filter(Boolean).join(" · "), headers: [], rows: [], entry_headers: null, entry_rows: [], note: "", content_html: documentHtml(row.body) };
    return format === "pdf" ? this.pdf.generateTeacherDocument(data) : Buffer.from(await this.pdf.teacherDocumentHtml(data));
  }

  /** Whether this account can write a guided document now, and which types. */
  async writing(actor: AuthenticatedUser) {
    const context = this.curriculum.flag("CURRICULUM_CONTEXT_ENABLED"), enabled = context && this.curriculum.flag("CURRICULUM_GENERATION_ENABLED");
    // The menus stay available for browsing; only the writing itself waits for the switches.
    return {
      types: (await this.workspace.resourceTypes(actor)).filter((t) => DOCUMENTS[t.code]).map(({ code, label }) => ({ code, label })),
      assignments: actor.role === Role.TEACHER, context, enabled,
      reason: enabled ? null : "Writing from the curriculum is not switched on yet. You can still browse the curriculum and use your other tools.",
    };
  }

  private async subscribed(actor: AuthenticatedUser, profile: string) {
    if (profile === "TI") return (await this.subscriptions.getStatus(actor.id)).isActive;
    if (profile === "LI") return !actor.isIndependentTrial;
    const school = await this.db.school.findUnique({ where: { id: actor.schoolId }, select: { subscriptionStatus: true } });
    return profile !== "DT" && school?.subscriptionStatus === "ACTIVE";
  }

  private async claim(tx: Prisma.TransactionClient, id: string, updated_at: string, data: Prisma.PersonalResourceUpdateManyMutationInput) {
    const { count } = await tx.personalResource.updateMany({ where: { id, review_status: { not: null }, updated_at: new Date(updated_at) }, data });
    if (!count) throw new ConflictException("This document changed. Reload it and try again.");
  }
  private need(flag: Parameters<CurriculumGroundingService["flag"]>[0], message: string) {
    if (!this.curriculum.flag(flag)) throw new ServiceUnavailableException(message);
  }
  private log(action: string, id: string, actor: AuthenticatedUser, metadata: Prisma.InputJsonObject = {}) {
    void this.audit.record({ action: `library_document.${action}`, schoolId: actor.schoolId, userId: actor.id, resource: `PersonalResource:${id}`, metadata });
  }
}

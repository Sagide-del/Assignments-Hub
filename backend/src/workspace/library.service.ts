import { BadRequestException, ConflictException, ForbiddenException, HttpException, Injectable, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { PersonalResourcePublication, Prisma, Role } from "@prisma/client";
import { AuditService } from "../audit/audit.service";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { checkDocument, documentHash, DocumentWriterService, DOCUMENTS } from "../curriculum-registry/document-writer.service";
import { CurriculumGroundingService, levelCode } from "../curriculum-registry/grounding.service";
import { PrismaService } from "../prisma/prisma.service";
import { allowedAssignmentSubject } from "../student/assignment-subjects";
import { allowedSubject, subjectKey } from "../student/student-scope.policy";
import { StudentScopeService } from "../student/student-scope.service";
import { TeacherProductivityAccess } from "../teacher/productivity-access.service";
import { TeacherSubscriptionService } from "../teacher/subscription.service";
import { GenerateOwnDto, ListLibraryDto, PublishLibraryDto, ReviewLibraryDto, UpdateLibraryDto } from "./library.dto";
import { WorkspaceService } from "./workspace.service";

const WEEK = 7 * 86_400_000;
const SUMMARY = {
  id: true, type_code: true, title: true, level: true, subject: true, strand: true, difficulty: true, review_status: true, updated_at: true,
  type: { select: { label: true } },
} as const;

/** A cycle repeats: week 2 of 4 shows a document every fourth week, starting in the second week after publish_at. */
export function isLive(p: Pick<PersonalResourcePublication, "publish_at" | "expires_at" | "cycle_weeks" | "cycle_week">, now = new Date()) {
  if (p.publish_at > now || (p.expires_at && p.expires_at <= now)) return false;
  if (!p.cycle_weeks) return true;
  return (Math.floor((now.getTime() - p.publish_at.getTime()) / WEEK) % p.cycle_weeks) + 1 === p.cycle_week;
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
  ) {}

  async adminList(q: ListLibraryDto) {
    const where: Prisma.PersonalResourceWhereInput = {
      review_status: q.status ?? { not: null }, ...(q.level ? { level: q.level } : {}), ...(q.subject ? { subject: q.subject } : {}), ...(q.type ? { type_code: q.type } : {}),
    };
    const page = q.page ?? 1, pageSize = 25;
    const [total, items] = await Promise.all([
      this.db.personalResource.count({ where }),
      this.db.personalResource.findMany({ where, select: { ...SUMMARY, _count: { select: { publications: true } } }, orderBy: [{ updated_at: "desc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize }),
    ]);
    return { page, pageSize, total, items, publishing_enabled: this.curriculum.flag("CURRICULUM_PUBLISHING_ENABLED") };
  }

  async adminGet(id: string) {
    const row = await this.db.personalResource.findFirst({ where: { id, review_status: { not: null } }, include: { type: { select: { label: true, profiles: { select: { profile: true } } } }, publications: { orderBy: { id: "asc" } } } });
    if (!row) throw new NotFoundException("Document not found.");
    return { ...row, provenance: await this.curriculum.provenanceOf("document", id) };
  }

  /** A changed document needs review again, so it also stops being published. */
  async edit(id: string, dto: UpdateLibraryDto, actor: AuthenticatedUser) {
    const row = await this.adminGet(id);
    const clean = checkDocument(dto, row.type_code);
    try {
      await this.db.$transaction(async (tx) => {
        await this.claim(tx, id, dto.updated_at, { ...clean, content_hash: documentHash(clean.body), review_status: "DRAFT", reviewed_by: null, reviewed_at: null });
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

  async publish(id: string, dto: PublishLibraryDto, actor: AuthenticatedUser) {
    this.need("CURRICULUM_PUBLISHING_ENABLED", "Publishing curriculum documents is switched off.");
    const row = await this.adminGet(id);
    if (row.review_status !== "APPROVED") throw new BadRequestException("Approve this document before publishing it.");
    if (!row.type.profiles.some((p) => p.profile === dto.profile)) throw new BadRequestException("This content type is not for that audience.");
    if (dto.school_id && !["LS", "TS"].includes(dto.profile)) throw new BadRequestException("Only school accounts can be limited to a school.");
    if (dto.requires_subscription && dto.profile === "DT") throw new BadRequestException("Trainee accounts have no subscription.");
    if (!dto.cycle_weeks !== !dto.cycle_week || (dto.cycle_week ?? 0) > (dto.cycle_weeks ?? 0)) throw new BadRequestException("Choose a week within the publishing cycle.");
    const publish_at = dto.publish_at ? new Date(dto.publish_at) : new Date(), expires_at = dto.expires_at ? new Date(dto.expires_at) : null;
    if (expires_at && expires_at <= publish_at) throw new BadRequestException("The end date must be after the start date.");
    if (dto.school_id && !(await this.db.school.findUnique({ where: { id: dto.school_id }, select: { id: true } }))) throw new NotFoundException("School not found.");
    await this.curriculum.assertCurrent("document", id);
    const made = await this.db.$transaction(async (tx) => {
      // Holds the row, so an edit cannot slip an unreviewed text under this publication.
      const [locked] = await tx.$queryRaw<{ review_status: string }[]>`SELECT review_status FROM personal_resource WHERE id = ${id} FOR UPDATE`;
      if (locked?.review_status !== "APPROVED") throw new ConflictException("This document changed. Reload it and try again.");
      return tx.personalResourcePublication.create({
        data: { resource_id: id, profile: dto.profile, school_id: dto.school_id, requires_subscription: dto.requires_subscription ?? false, publish_at, expires_at, cycle_weeks: dto.cycle_weeks, cycle_week: dto.cycle_week, created_by: actor.id },
      });
    });
    this.log("published", id, actor, { publication: made.id, profile: dto.profile });
    return made;
  }

  async unpublish(id: string, publication: number, actor: AuthenticatedUser) {
    const { count } = await this.db.personalResourcePublication.deleteMany({ where: { id: publication, resource_id: id } });
    if (!count) throw new NotFoundException("Publication not found.");
    this.log("unpublished", id, actor, { publication });
    return { removed: true };
  }

  /** Published documents this account may open: its profile, school, grade, subjects and subscription all count. */
  async list(actor: AuthenticatedUser, id?: string) {
    const profile = await this.workspace.profile(actor);
    if (!profile || !this.curriculum.flag("CURRICULUM_PUBLISHING_ENABLED")) return [];
    const now = new Date();
    const live: Prisma.PersonalResourcePublicationWhereInput = {
      profile, publish_at: { lte: now },
      AND: [{ OR: [{ expires_at: null }, { expires_at: { gt: now } }] }, { OR: [{ school_id: null }, { school_id: actor.schoolId }] }],
    };
    const scope = actor.role === Role.STUDENT ? await this.students.getStudentScope(actor.id, actor.schoolId) : null;
    const rows = await this.db.personalResource.findMany({
      where: { ...(id ? { id } : {}), review_status: "APPROVED", ...(scope ? { level: `G${scope.grade}` } : {}), publications: { some: live } },
      select: { ...SUMMARY, publications: { where: live } }, orderBy: [{ subject: "asc" }, { title: "asc" }, { id: "asc" }], take: 1000,
    });
    let subscribed: boolean | undefined;
    const visible = [];
    for (const { publications, review_status: _, ...row } of rows) {
      if (scope && !allowedSubject(scope, row.subject!) && !allowedAssignmentSubject(scope, row.subject!)) continue;
      const open = publications.filter((p) => isLive(p, now));
      if (!open.length) continue;
      if (open.every((p) => p.requires_subscription) && !(subscribed ??= await this.subscribed(actor, profile))) continue;
      visible.push(row);
    }
    return visible;
  }

  async get(id: string, actor: AuthenticatedUser) {
    const [row] = await this.list(actor, id);
    if (!row) throw new NotFoundException("Document not found.");
    try {
      await this.curriculum.assertCurrent("document", id);
    } catch (e) {
      if (!(e instanceof HttpException)) throw e;
      throw new NotFoundException("This document is being reviewed.");
    }
    return { ...row, body: (await this.db.personalResource.findUniqueOrThrow({ where: { id }, select: { body: true } })).body };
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
    const grounding = await this.curriculum.require({ grade: dto.grade, subject: dto.subject, topic: dto.topic, resourceType: dto.type_code, profile, detail: dto.type_code === "SCHEMES_OF_WORK" ? "OUTLINE" : "FULL" });
    const doc = await this.writer.write(dto.type_code, grounding, { profile, difficulty: dto.difficulty ?? "MIXED" }, { userId: actor.id, schoolId: actor.schoolId });
    const row = await this.workspace.createPersonal({ type_code: dto.type_code, title: doc.title, body: doc.body }, actor);
    await this.curriculum.record("document", [row.id], grounding, actor.id, undefined, { result: doc.result });
    return row;
  }

  /** Whether this account can write a guided document now, and which types. */
  async writing(actor: AuthenticatedUser) {
    const enabled = this.curriculum.flag("CURRICULUM_CONTEXT_ENABLED") && this.curriculum.flag("CURRICULUM_GENERATION_ENABLED") && actor.role !== Role.STUDENT;
    return { types: enabled ? (await this.workspace.resourceTypes(actor)).filter((t) => DOCUMENTS[t.code]).map(({ code, label }) => ({ code, label })) : [] };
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

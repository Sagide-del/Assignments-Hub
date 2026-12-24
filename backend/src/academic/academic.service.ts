import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, Role } from "@prisma/client";
import { randomUUID } from "crypto";
import { AuditService } from "../audit/audit.service";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurriculumAlignmentService, CurriculumCoverageError } from "../curriculum-registry/alignment.service";
import { DESIGN_SNAPSHOT } from "../curriculum-registry/design-import.service";
import { effectiveDetails, openProblems, TEACHER_EDUCATION_LEVEL } from "../curriculum-registry/eligibility.service";
import { PrismaService } from "../prisma/prisma.service";
import { key, pathwayKey, subjectKey, trackKey } from "../student/student-scope.policy";
import { ADMIN_CONFIGURED, fits, LEVELS, mergeSubjects, subjectSources } from "./catalogue";

export interface OutlineOutcome { id: string; text: string; /** Why it cannot be used for generation yet; null when it can. */ blocked: string | null }
export interface OutlineSubStrand { strand: string; sub_strand: string; outcomes: OutlineOutcome[]; guidance: Record<string, string> }
export interface Outline {
  level: string; subject: string; version: string | null; versions: string[]; source: string | null;
  approved: number; awaiting: number; sub_strands: OutlineSubStrand[];
}
const HIDDEN = new Set(["strand", "subStrand", "outcome", "guidancePages", "assessmentScope", "notes"]);

/** The one place every screen gets levels, pathways, tracks, combinations, subjects and curriculum structure from. */
@Injectable()
export class AcademicService {
  constructor(private readonly db: PrismaService, private readonly alignment: CurriculumAlignmentService, private readonly audit: AuditService) {}

  async levels() {
    const pathways = await this.db.pathway.findMany({ orderBy: { order: "asc" }, select: { name: true, tracks: { where: { isPublished: true }, orderBy: { order: "asc" }, select: { id: true, name: true } } } });
    return { levels: LEVELS, pathways: pathways.map((p) => ({ pathway: p.name, tracks: p.tracks })) };
  }

  /** How many outcomes are held, and how many a reviewer has approved. */
  async totals() {
    const [outcomes, approved_outcomes] = await Promise.all([
      this.db.curriculumImportCandidate.count({ where: { fingerprint: DESIGN_SNAPSHOT } }),
      this.db.curriculumReview.count({ where: { fingerprint: DESIGN_SNAPSHOT, entity_type: "CANDIDATE", status: "APPROVED" } }),
    ]);
    return { outcomes, approved_outcomes };
  }

  async structure() {
    const [pathways, ...grades] = await Promise.all([
      this.db.pathway.findMany({ orderBy: { order: "asc" }, select: { name: true, tracks: { orderBy: { order: "asc" }, select: { id: true, name: true, isPublished: true } } } }),
      ...LEVELS.map(async (l) => { const s = await this.subjects(l.code); return { ...l, subjects: s.subjects.map((x) => x.subject), combinations: s.combinations.length }; }),
    ]);
    return { pathways, levels: grades };
  }

  async subjects(level: string) {
    const grade = Number(/^G(\d+)$/.exec(level)?.[1] ?? 0), senior = grade >= 10;
    const [{ listed, registry }, approved, pathways, combinations] = await Promise.all([
      subjectSources(this.db, level),
      this.alignment.subjects(),
      this.db.pathway.findMany({ select: { name: true } }),
      this.db.moE_Combination.findMany({ where: { is_verified: true, ...(senior ? {} : { id: "" }) }, orderBy: { code: "asc" }, select: { id: true, code: true, pathway: true, track: true, subjects: true, source_url: true } }),
    ]);
    // Sources spell a pathway differently; the platform's own name is the one shown.
    const name = (p: string) => pathways.find((x) => pathwayKey(x.name) === pathwayKey(p))?.name ?? p;
    const subjects = mergeSubjects(level, listed, registry, approved.filter((a) => a.level === level).map((a) => a.subject))
      .map((s) => ({ ...s, placements: s.placements.map((p) => ({ ...p, pathway: name(p.pathway) })) }));
    const offered = new Map(subjects.map((s) => [subjectKey(s.subject), s.subject]));
    return {
      level, senior, subjects,
      // Only the ministry's own combinations, and only those whose three subjects this grade offers.
      combinations: combinations.filter((c) => c.subjects.length === 3 && c.subjects.every((s) => offered.has(subjectKey(s))))
        .map((c) => ({ ...c, pathway: name(c.pathway), subjects: c.subjects.map((s) => offered.get(subjectKey(s))!) })),
    };
  }

  /** Refuses a subject that this level, pathway or track does not have. Returns the name the platform uses. */
  async check(sel: { level: string; subject: string; pathway?: string | null; track?: string | null }) {
    const { subjects, senior } = await this.subjects(sel.level), same = sel.level === TEACHER_EDUCATION_LEVEL ? key : subjectKey;
    if ((sel.pathway || sel.track) && !senior) throw new BadRequestException("Pathways and tracks are for Grades 10 to 12 only.");
    if (sel.track) {
      const { pathways } = await this.levels(), of = pathways.find((p) => pathwayKey(p.pathway) === pathwayKey(sel.pathway));
      if (!of?.tracks.some((t) => trackKey(t.name) === trackKey(sel.track))) throw new BadRequestException("This track does not belong to the chosen pathway.");
    }
    const found = subjects.find((s) => same(s.subject) === same(sel.subject));
    if (!found) throw new BadRequestException(`${sel.subject} is not offered at this level.`);
    if (!fits(found, sel.pathway, sel.track)) throw new BadRequestException(`${found.subject} does not belong to the chosen pathway and track.`);
    return found;
  }

  /** Strands, sub-strands and outcomes of one subject. Teachers and trainees see approved outcomes; a platform administrator also sees what is waiting, and why. */
  async outline(q: { level: string; subject: string; version?: string }, actor: Pick<AuthenticatedUser, "role">): Promise<Outline> {
    const { subject } = await this.check(q), same = q.level === TEACHER_EDUCATION_LEVEL ? key : subjectKey;
    const courses = await this.db.curriculumImportCourse.findMany({ where: { level: q.level, fingerprint: DESIGN_SNAPSHOT }, select: { id: true, subject_ref: { select: { label: true } } } });
    const course = courses.find((c) => same(c.subject_ref.label) === same(subject))?.id;
    const empty: Outline = { level: q.level, subject, version: null, versions: [], source: null, approved: 0, awaiting: 0, sub_strands: [] };
    if (actor.role === Role.PLATFORM_ADMIN) return course ? this.adminOutline(course, q, subject) : empty;
    const total = course ? await this.db.curriculumImportCandidate.count({ where: { fingerprint: DESIGN_SNAPSHOT, course } }) : 0;
    try {
      const c = await this.alignment.context({ audience: q.level === TEACHER_EDUCATION_LEVEL ? "TEACHER_EDUCATION" : "SCHOOL", level: q.level, subject, version: q.version });
      const rows = c.outcomes.map((o) => ({ strand: o.strand, sub_strand: o.subStrand, id: o.id, text: o.outcome, blocked: null, guidance: o.guidance as Record<string, string> }));
      return { level: q.level, subject: c.subject, version: c.version, versions: [c.version, ...c.otherVersions].filter((v): v is string => !!v), source: c.outcomes[0].source.title, approved: rows.length, awaiting: Math.max(0, total - rows.length), sub_strands: group(rows) };
    } catch (e) {
      if (e instanceof CurriculumCoverageError) return { ...empty, awaiting: total };
      throw e;
    }
  }

  private async adminOutline(course: string, q: { level: string; version?: string }, subject: string): Promise<Outline> {
    const rows = await this.db.$queryRaw<{ id: string; version: string; title: string | null; details: Record<string, string>; blocked: string | null }[]>`
      SELECT c.id, coalesce(er.details->>'version', e.version, er.details->>'year', 'UNSPECIFIED') AS version, coalesce(er.details->>'title', e.drive_title) AS title, ${effectiveDetails("cr")} AS details,
        CASE WHEN cr.status IN ('REJECTED', 'WITHDRAWN') THEN cr.status::text
          WHEN NOT coalesce(er.rights_confirmed, FALSE) THEN 'RIGHTS_NOT_RECORDED'
          WHEN cr.status = 'APPROVED' AND er.status = 'APPROVED' AND kr.status = 'APPROVED' THEN NULL
          WHEN cardinality(${openProblems}) > 0 AND coalesce(cr.status::text, 'PENDING') = 'PENDING' THEN 'NEEDS_CHECKING'
          WHEN cr.status = 'APPROVED' AND coalesce(er.status::text, 'PENDING') <> 'APPROVED' THEN 'SOURCE_NOT_APPROVED'
          WHEN cr.status = 'APPROVED' THEN 'SUBJECT_NOT_APPROVED' ELSE 'AWAITING_REVIEW' END AS blocked
      FROM curriculum_import_candidate c
      LEFT JOIN curriculum_import_sub_strand n ON n.fingerprint = c.fingerprint AND n.id = c.sub_strand
      JOIN curriculum_import_edition e ON e.fingerprint = c.fingerprint AND e.id = c.edition
      LEFT JOIN curriculum_review cr ON cr.fingerprint = c.fingerprint AND cr.candidate_id = c.id
      LEFT JOIN curriculum_review er ON er.fingerprint = c.fingerprint AND er.edition_id = c.edition
      LEFT JOIN curriculum_review kr ON kr.fingerprint = c.fingerprint AND kr.course_id = c.course
      WHERE c.fingerprint = ${DESIGN_SNAPSHOT} AND c.course = ${course} ORDER BY c.edition, c.page_no, c.ordinal, c.id`;
    const versions = [...new Set(rows.map((r) => r.version))], open = rows.find((r) => !r.blocked);
    const version = q.version ?? open?.version ?? versions[0] ?? null;
    if (q.version && !versions.includes(q.version)) throw new BadRequestException("This subject has no such curriculum edition.");
    const mine = rows.filter((r) => r.version === version);
    return {
      level: q.level, subject, version, versions, source: mine[0]?.title ?? null, approved: mine.filter((r) => !r.blocked).length, awaiting: mine.filter((r) => r.blocked).length,
      sub_strands: group(mine.map((r) => ({ strand: r.details.strand ?? "Not named in the source", sub_strand: r.details.subStrand ?? "Not named in the source", id: r.id, text: r.details.outcome ?? "", blocked: r.blocked, guidance: r.details }))),
    };
  }

  /** Tracks a platform administrator has recorded, where the official sources give only a pathway. */
  async placements(grade: number) {
    const [rows, { subjects }, { pathways }] = await Promise.all([
      this.db.curriculumTaxonomy.findMany({ where: { grade, source: ADMIN_CONFIGURED }, select: { id: true, subject: true, pathway: true, track: true }, orderBy: [{ subject: "asc" }, { track: "asc" }] }),
      this.subjects(`G${grade}`), this.levels(),
    ]);
    return { grade, configured: rows, pathways, subjects: subjects.filter((s) => s.kind === "ELECTIVE").map((s) => ({ subject: s.subject, placements: s.placements, needs_track: !s.placements.some((p) => p.track) })) };
  }

  async place(dto: { grade: number; subject: string; pathway: string; track: string }, actor: AuthenticatedUser) {
    const found = await this.check({ level: `G${dto.grade}`, subject: dto.subject });
    if (found.kind !== "ELECTIVE") throw new BadRequestException(`${found.subject} is taken by every learner, so it has no track.`);
    const { pathways } = await this.levels(), pathway = pathways.find((p) => pathwayKey(p.pathway) === pathwayKey(dto.pathway)), track = pathway?.tracks.find((t) => trackKey(t.name) === trackKey(dto.track));
    if (!pathway || !track) throw new BadRequestException("Choose a pathway and one of its tracks.");
    if (found.placements.some((p) => p.track && trackKey(p.track) === trackKey(track.name) && pathwayKey(p.pathway) === pathwayKey(pathway.pathway))) throw new ConflictException(`${found.subject} is already listed under ${track.name}.`);
    await this.db.curriculumTaxonomy.create({ data: { id: `admin-${randomUUID()}`, level: "Senior School", grade: dto.grade, pathway: pathway.pathway, track: track.name, subject: found.subject, topics: [], source: ADMIN_CONFIGURED, verified: false } });
    this.log("placed", { ...dto }, actor);
    return this.placements(dto.grade);
  }

  async unplace(id: string, actor: AuthenticatedUser) {
    const row = await this.db.curriculumTaxonomy.findFirst({ where: { id, source: ADMIN_CONFIGURED } });
    if (!row) throw new NotFoundException("Only a track that an administrator recorded can be removed here.");
    await this.db.curriculumTaxonomy.delete({ where: { id } });
    this.log("unplaced", { grade: row.grade, subject: row.subject, track: row.track }, actor);
    return this.placements(row.grade);
  }

  private log(action: string, metadata: Prisma.InputJsonObject, actor: AuthenticatedUser) {
    void this.audit.record({ action: `academic.subject_${action}`, schoolId: actor.schoolId, userId: actor.id, resource: "CurriculumTaxonomy", metadata });
  }
}

function group(rows: { strand: string; sub_strand: string; id: string; text: string; blocked: string | null; guidance: Record<string, string> }[]): OutlineSubStrand[] {
  const out = new Map<string, OutlineSubStrand>();
  for (const { strand, sub_strand, id, text, blocked, guidance } of rows) {
    const k = `${strand}|${sub_strand}`;
    const g = out.get(k) ?? out.set(k, { strand, sub_strand, outcomes: [], guidance: Object.fromEntries(Object.entries(guidance).filter(([f, v]) => v && !HIDDEN.has(f))) }).get(k)!;
    g.outcomes.push({ id, text, blocked });
  }
  return [...out.values()];
}

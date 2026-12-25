import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { randomUUID } from "crypto";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { PrismaService } from "../prisma/prisma.service";
import { subjectKey } from "../student/student-scope.policy";
import { CORE_GUIDANCE, Guidance, GUIDANCE_FIELDS, guidanceGaps, SCOPE_FIELD, unsuitable } from "./alignment.policy";
import { DOCUMENTS } from "./document-writer.service";
import { effectiveDetails, openProblems } from "./eligibility.service";
import { ReviewAction, ReviewDecisionDto, ReviewEntity, ReviewStatus, ReviewTargetDto, RightsHolder, RightsRecordDto, SubjectDecisionDto, SubjectScopeDto } from "./registry.dto";

/** Metadata an administrator may correct. Source rows themselves never change. */
export const CORRECTABLE: Record<ReviewEntity, readonly string[]> = {
  COURSE: ["label", "pathway", "track", "notes"],
  EDITION: ["title", "year", "version", "publication", "notes"],
  // Guidance is copied from the official design by a reviewer and approved together with its outcome.
  CANDIDATE: ["strand", "subStrand", "outcome", ...GUIDANCE_FIELDS, SCOPE_FIELD, "guidancePages", "notes"],
};
const FROM: Record<ReviewAction, readonly ReviewStatus[]> = {
  APPROVE: ["PENDING"],
  REJECT: ["PENDING"],
  CORRECT: ["PENDING", "APPROVED"],
  WITHDRAW: ["APPROVED"],
  REOPEN: ["REJECTED", "WITHDRAWN"],
  CONFIRM_RIGHTS: ["PENDING", "APPROVED"],
  WITHDRAW_RIGHTS: ["PENDING", "APPROVED", "REJECTED", "WITHDRAWN"],
};
const TO: Record<Exclude<ReviewAction, "CONFIRM_RIGHTS" | "WITHDRAW_RIGHTS">, ReviewStatus> = {
  APPROVE: "APPROVED",
  REJECT: "REJECTED",
  // A correction to approved material must be approved again.
  CORRECT: "PENDING",
  WITHDRAW: "WITHDRAWN",
  REOPEN: "PENDING",
};
const COLUMN = { COURSE: "course_id", EDITION: "edition_id", CANDIDATE: "candidate_id" } as const;
type Details = Record<string, string>;
const GUIDANCE_NAMES: Record<string, string> = { learningExperiences: "learning experiences", inquiryQuestions: "inquiry questions", coreCompetencies: "core competencies", pertinentIssues: "pertinent issues", assessmentGuidance: "assessment", assessmentRubric: "assessment" };
type Tx = Prisma.TransactionClient;

/** Whose permission a source needs. KICD's permission does not cover a copy typed by someone else. */
export const rightsHolder = (sourceState: string): RightsHolder =>
  sourceState === "TRANSCRIPTION" ? "TRANSCRIBER" : sourceState === "SUPPLIED" ? "OWNER" : "KICD";
const PUBLICATIONS = ["PUBLISHED", "DRAFT", "SUPERSEDED", "UNCONFIRMED"];

export const isBlockedSource = (state: string) => /block|unavailable|inaccessible/i.test(state);

@Injectable()
export class CurriculumReviewService {
  constructor(private readonly db: PrismaService) {}

  async history(target: ReviewTargetDto) {
    await this.source(this.db, target);
    const review = await this.db.curriculumReview.findFirst({
      where: { fingerprint: target.fingerprint, [COLUMN[target.type]]: target.id },
      include: { events: { orderBy: { id: "desc" }, take: 200 } },
    });
    return {
      status: review?.status ?? "PENDING",
      version: review?.version ?? 0,
      details: review?.details ?? {},
      reason: review?.reason ?? null,
      rightsConfirmed: review?.rights_confirmed ?? false,
      events: review?.events ?? [],
    };
  }

  async decide(dto: ReviewDecisionDto, actor: AuthenticatedUser) {
    const reason = dto.reason?.trim() || null;
    if (dto.action !== "CORRECT" && dto.corrections)
      throw new BadRequestException("Save corrections separately, then make the decision.");
    if (dto.rightsConfirmed !== undefined && !(dto.type === "EDITION" && dto.action === "APPROVE"))
      throw new BadRequestException("Usage rights are confirmed only when approving a source edition.");
    const about = dto.action === "CONFIRM_RIGHTS" || dto.action === "WITHDRAW_RIGHTS";
    if (about && dto.type !== "EDITION") throw new BadRequestException("Usage rights belong to a source edition.");
    if (dto.action !== "CONFIRM_RIGHTS" && (dto.rightsHolder || dto.rightsScope)) throw new BadRequestException("Record usage rights as a separate decision.");
    if (dto.action === "CONFIRM_RIGHTS" && (!dto.rightsHolder || !dto.rightsScope?.trim() || !reason))
      throw new BadRequestException("Give who granted the permission, what it covers and the evidence held.");
    if (["REJECT", "WITHDRAW", "REOPEN", "WITHDRAW_RIGHTS"].includes(dto.action) && !reason)
      throw new BadRequestException("Give a reason for this decision.");

    return this.db.$transaction(async (tx) => {
      // Supplements take this lock alone, so none can change an outcome while it is being approved.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtext('curriculum-designs'))`;
      const source = await this.source(tx, dto);
      const column = COLUMN[dto.type];
      // The unique key makes concurrent first reviews share one row, then lock it.
      await tx.curriculumReview.createMany({
        data: [{ id: randomUUID(), fingerprint: dto.fingerprint, entity_type: dto.type, [column]: dto.id }],
        skipDuplicates: true,
      });
      const found = await tx.curriculumReview.findFirstOrThrow({
        where: { fingerprint: dto.fingerprint, [column]: dto.id },
        select: { id: true },
      });
      await tx.$queryRaw`SELECT id FROM curriculum_review WHERE id = ${found.id} FOR UPDATE`;
      const review = await tx.curriculumReview.findUniqueOrThrow({ where: { id: found.id } });
      if (review.version !== dto.expectedVersion)
        throw new ConflictException("Another administrator changed this record. Reload it before deciding.");
      if (!FROM[dto.action].includes(review.status))
        throw new ConflictException(`A ${review.status.toLowerCase()} record cannot be changed this way.`);

      const before = review.details as Details;
      let details = before;
      if (dto.action === "CORRECT") details = this.correct(dto, before, source);
      if (dto.action === "APPROVE") await this.assertApprovable(tx, dto, details, source, reason, review.rights_confirmed);
      if (dto.action === "CONFIRM_RIGHTS") {
        if (dto.rightsHolder !== rightsHolder(source.source_state))
          throw new BadRequestException(`Permission for this copy must come from its ${rightsHolder(source.source_state) === "TRANSCRIBER" ? "transcriber" : rightsHolder(source.source_state) === "OWNER" ? "owner" : "publisher, KICD"}.`);
        details = { ...before, rightsHolder: dto.rightsHolder!, rightsScope: dto.rightsScope!.trim(), rightsEvidence: reason! };
      }
      if (dto.action === "WITHDRAW_RIGHTS") {
        const { rightsHolder: _holder, rightsScope: _scope, rightsEvidence: _evidence, ...rest } = before;
        details = rest;
      }

      // Recording rights is not an academic decision, so it leaves the status alone. Only losing them ends an approval.
      const status: ReviewStatus = dto.action === "CONFIRM_RIGHTS" ? review.status
        : dto.action === "WITHDRAW_RIGHTS" ? (review.status === "APPROVED" ? "WITHDRAWN" : review.status)
          : TO[dto.action];
      const rights = dto.type === "EDITION" && dto.action !== "WITHDRAW_RIGHTS" && (status === "APPROVED" || !!details.rightsHolder);
      const updated = await tx.curriculumReview.update({
        where: { id: review.id },
        data: {
          status, details, reason, rights_confirmed: rights, version: { increment: 1 },
          reviewed_by: actor.id, reviewed_at: new Date(),
        },
      });
      const changes = Object.fromEntries(
        [...new Set([...Object.keys(before), ...Object.keys(details)])]
          .filter((k) => before[k] !== details[k])
          .map((k) => [k, { from: before[k] ?? null, to: details[k] ?? null }]),
      );
      // Same transaction as the decision: no decision can exist without its record.
      await tx.curriculumReviewEvent.create({
        data: {
          review_id: review.id, action: dto.action, from_status: review.status, to_status: status, reason,
          changes: { ...changes, ...(rights !== review.rights_confirmed ? { rightsConfirmed: rights } : {}) },
          actor_id: actor.id, actor_name: actor.name,
        },
      });
      await tx.auditLog.create({
        data: {
          action: `curriculum.${dto.action.toLowerCase()}`, userId: actor.id,
          resource: `Curriculum${dto.type}:${dto.id}`, metadata: { fingerprint: dto.fingerprint, reason },
        },
      });
      return { status: updated.status, version: updated.version, details: updated.details };
    });
  }

  /** Records one permission on every accessible edition of that rights holder. Editions stay unapproved. Safe to repeat. */
  async recordRights(dto: RightsRecordDto, actor: AuthenticatedUser) {
    const all = await this.db.curriculumImportEdition.findMany({ where: { fingerprint: dto.fingerprint }, include: { review: true }, orderBy: { id: "asc" } });
    if (!all.length) throw new NotFoundException("Curriculum record not found.");
    const mine = all.filter((e) => rightsHolder(e.source_state) === dto.holder && !isBlockedSource(e.source_state));
    const waiting = mine.filter((e) => !(e.review?.details as Details | undefined)?.rightsHolder && ["PENDING", "APPROVED"].includes(e.review?.status ?? "PENDING"));
    for (const e of waiting)
      await this.decide({
        type: "EDITION", fingerprint: dto.fingerprint, id: e.id, action: "CONFIRM_RIGHTS", expectedVersion: e.review?.version ?? 0,
        reason: dto.evidence, rightsHolder: dto.holder, rightsScope: dto.scope,
      }, actor);
    return { recorded: waiting.length, already: mine.length - waiting.length, other_holders: all.length - mine.length };
  }

  /**
   * The same decision for every complete outcome of a grade, subject, strand or edition, once a person
   * has read them. Outcomes with an unsettled problem are left out, and each record decided still gets
   * its own history entry.
   */
  async decideSubject(dto: SubjectDecisionDto, actor: AuthenticatedUser) {
    const [from, to] = dto.action === "APPROVE" ? (["PENDING", "APPROVED"] as const) : (["APPROVED", "WITHDRAWN"] as const);
    this.assertScope(dto);
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtext('curriculum-designs'))`;
      if (dto.course) {
        const course = await this.source(tx, { type: "COURSE", fingerprint: dto.fingerprint, id: dto.course });
        const editions = course.ranges.map((r: { edition: string }) => r.edition) as string[];
        if (dto.action === "APPROVE" && !dto.sources) {
          if (!editions.length || !(await this.approved(tx, dto.fingerprint, "edition_id", editions)))
            throw new BadRequestException("Approve a source edition for this subject first.");
          if (!(await this.approved(tx, dto.fingerprint, "course_id", [dto.course])))
            throw new BadRequestException("Approve this subject first.");
        }
      }
      let found = await this.together(tx, dto);
      let ready = found.filter((f) => !f.excluded);
      const reason = dto.reason.trim(), decide = (type: ReviewEntity, ids: string[]) => this.settle(tx, type, dto, ids, from, to, reason, actor);
      const editions = [...new Set(ready.map((f) => f.edition))], courses = [...new Set(ready.map((f) => f.course))];
      const approved = { editions: 0, subjects: 0 };
      if (dto.action === "APPROVE" && ready.length) {
        if (dto.sources) {
          approved.editions = await decide("EDITION", editions.filter((id) => found.some((f) => f.edition === id && !f.edition_approved)));
          approved.subjects = await decide("COURSE", courses.filter((id) => found.some((f) => f.course === id && !f.course_approved)));
        }
        // Locked, then read again, so a withdrawal at the same moment cannot slip through.
        await this.approved(tx, dto.fingerprint, "edition_id", editions);
        await this.approved(tx, dto.fingerprint, "course_id", courses);
        found = await this.together(tx, { ...dto, sources: undefined });
        ready = found.filter((f) => !f.excluded);
        if (dto.sources) ready = ready.filter((f) => editions.includes(f.edition) && courses.includes(f.course));
      }
      if (ready.length !== dto.expected)
        throw new ConflictException(`This now covers ${ready.length} outcomes, not ${dto.expected}. Reload the list before deciding.`);
      const outcomes = await decide("CANDIDATE", ready.map((f) => f.id));
      await tx.auditLog.create({
        data: {
          action: `curriculum.${dto.action.toLowerCase()}`, userId: actor.id, resource: `CurriculumCOURSE:${dto.course ?? dto.level ?? dto.edition}`.slice(0, 190),
          metadata: { fingerprint: dto.fingerprint, reason: dto.reason, level: dto.level ?? null, edition: dto.edition ?? null, strand: dto.strand ?? null, outcomes, ...approved },
        },
      });
      return { status: to, outcomes, ...approved, left_out: dto.action === "APPROVE" ? this.tally(found) : {} };
    }, { timeout: 60_000 });
  }

  /** How many outcomes one decision would cover, how many wait in all, and why the rest are left out. */
  async subjectCount(q: SubjectScopeDto) {
    this.assertScope(q);
    const found = await this.together(this.db, q);
    const split = (key: "strand" | "edition") => {
      const n = new Map<string, { ready: number; waiting: number }>();
      for (const f of found) {
        const at = n.get(f[key] ?? "") ?? { ready: 0, waiting: 0 };
        n.set(f[key] ?? "", { ready: at.ready + (f.excluded ? 0 : 1), waiting: at.waiting + 1 });
      }
      return [...n].map(([name, count]) => ({ name, ...count })).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    };
    const one = !!q.course || !!q.edition;
    return {
      ready: found.filter((f) => !f.excluded).length, waiting: q.action === "APPROVE" ? found.length : 0, excluded: this.tally(found),
      strands: one ? split("strand") : [], editions: one ? split("edition") : [],
    };
  }

  private assertScope(q: SubjectScopeDto) {
    if (!q.level && !q.course && !q.edition) throw new BadRequestException("Choose a grade, a subject or a source edition.");
  }

  private tally(found: { excluded: string | null }[]) {
    const n: Record<string, number> = {};
    for (const f of found) if (f.excluded) n[f.excluded] = (n[f.excluded] ?? 0) + 1;
    return n;
  }

  private async settle(tx: Tx, type: ReviewEntity, { fingerprint, action }: SubjectScopeDto, ids: string[], from: ReviewStatus, to: ReviewStatus, reason: string, actor: AuthenticatedUser) {
    if (!ids.length) return 0;
    const column = COLUMN[type], where = { fingerprint, [column]: { in: ids }, status: from, ...(type === "EDITION" ? { rights_confirmed: true } : {}) };
    await tx.curriculumReview.createMany({ data: ids.map((id) => ({ id: randomUUID(), fingerprint, entity_type: type, [column]: id })), skipDuplicates: true });
    const reviews = await tx.curriculumReview.findMany({ where, select: { id: true } });
    const { count } = await tx.curriculumReview.updateMany({
      where, data: { status: to, reason, version: { increment: 1 }, reviewed_by: actor.id, reviewed_at: new Date() },
    });
    if (count !== ids.length || reviews.length !== count) throw new ConflictException("Another administrator changed one of these records. Reload the list before deciding.");
    await tx.curriculumReviewEvent.createMany({
      data: reviews.map((r) => ({ review_id: r.id, action, from_status: from, to_status: to, reason, changes: { together: count }, actor_id: actor.id, actor_name: actor.name })),
    });
    return count;
  }

  /** Each subject as one batch for a person to read and decide: what is ready, and why the rest is not. It decides nothing. */
  async batches(fingerprint: string, level?: string) {
    const found = await this.together(this.db, { fingerprint, level, action: "APPROVE", sources: "yes" });
    const courses = await this.db.curriculumImportCourse.findMany({ where: { fingerprint, ...(level ? { level } : {}) }, select: { id: true, level: true, subject_ref: { select: { label: true } } } });
    const by = new Map<string, typeof found>();
    for (const f of found) { const at = by.get(f.course); if (at) at.push(f); else by.set(f.course, [f]); }
    return courses.flatMap((c) => {
      const rows = by.get(c.id);
      if (!rows) return [];
      return [{ course: c.id, level: c.level, subject: c.subject_ref.label, ready: rows.filter((f) => !f.excluded).length, waiting: rows.length, excluded: this.tally(rows) }];
    }).sort((a, b) => b.ready - a.ready || a.course.localeCompare(b.course));
  }

  /** What a reviewer needs before deciding on one subject: its sources, what is printed for each outcome, what is missing, and what approval would open. */
  async brief(fingerprint: string, course: string) {
    const [subject, waiting, editions, rows, types] = await Promise.all([
      this.db.curriculumImportCourse.findUnique({ where: { fingerprint_id: { fingerprint, id: course } }, select: { level: true, subject_ref: { select: { label: true } } } }),
      this.together(this.db, { fingerprint, course, action: "APPROVE", sources: "yes" }),
      this.db.$queryRaw<{ id: string; title: string | null; version: string | null; publication: string | null; status: string; rights: boolean; outcomes: number }[]>`
        SELECT e.id, coalesce(er.details->>'title', e.drive_title) AS title, coalesce(er.details->>'version', e.version) AS version, coalesce(er.details->>'publication', e.publication) AS publication,
          coalesce(er.status::text, 'PENDING') AS status, coalesce(er.rights_confirmed, FALSE) AS rights, count(c.id)::int AS outcomes
        FROM curriculum_import_candidate c JOIN curriculum_import_edition e ON e.fingerprint = c.fingerprint AND e.id = c.edition
        LEFT JOIN curriculum_review er ON er.fingerprint = e.fingerprint AND er.edition_id = e.id
        WHERE c.fingerprint = ${fingerprint} AND c.course = ${course} GROUP BY 1, 2, 3, 4, 5, 6 ORDER BY outcomes DESC`,
      this.db.$queryRaw<{ id: string; status: string; sub_strand: string | null; has: string[] }[]>`
        SELECT c.id, coalesce(r.status::text, 'PENDING') AS status, c.sub_strand, ARRAY(SELECT k FROM jsonb_each_text(${effectiveDetails("r")}) AS g(k, v) WHERE v <> '') AS has
        FROM curriculum_import_candidate c LEFT JOIN curriculum_import_sub_strand n ON n.fingerprint = c.fingerprint AND n.id = c.sub_strand
        LEFT JOIN curriculum_review r ON r.fingerprint = c.fingerprint AND r.candidate_id = c.id
        WHERE c.fingerprint = ${fingerprint} AND c.course = ${course}`,
      this.db.curriculumResourceType.findMany({ where: { code: { in: [...Object.keys(DOCUMENTS), "PRACTICE_QUESTIONS", "ASSIGNMENTS"] } }, select: { code: true, label: true, curriculum_scope: true }, orderBy: { sort_order: "asc" } }),
    ]);
    if (!subject) throw new NotFoundException("Subject not found.");
    const { level } = subject, ready = new Set(waiting.filter((f) => !f.excluded).map((f) => f.id)), opened = rows.filter((r) => ready.has(r.id) || r.status === "APPROVED");
    const guidance = (r: { has: string[] }) => Object.fromEntries(r.has.map((k) => [k, "x"])) as Guidance;
    const strands = new Set(opened.map((r) => r.sub_strand));
    return {
      course, level, subject: subject.subject_ref.label, sources: editions,
      outcomes: rows.length, sub_strands: new Set(rows.flatMap((r) => r.sub_strand ?? [])).size, approved: rows.filter((r) => r.status === "APPROVED").length,
      ready: ready.size, excluded: this.tally(waiting),
      assessment: rows.filter((r) => r.has.includes("assessmentRubric") || r.has.includes("assessmentGuidance")).length,
      /** Printed details, and how many of the outcomes lack each. */
      missing: CORE_GUIDANCE.map((field) => ({ field, outcomes: rows.filter((r) => !r.has.includes(field)).length })).filter((m) => m.outcomes),
      /** Content types this approval would open, and for how many sub-strands. */
      opens: types.filter((t) => !unsuitable(t.code, level) && (t.curriculum_scope === "TEACHER_EDUCATION") === (level === "DTE") && (t.curriculum_scope !== "TEACHING_PRACTICE" || /^(PP\d|G[1-6])$/.test(level)))
        .map(({ code: type, label }) => ({ type, label, sub_strands: new Set(opened.filter((r) => !guidanceGaps(type, guidance(r)).required.length).map((r) => r.sub_strand)).size, of: strands.size })),
    };
  }

  /** Everything a person needs to judge each outcome that can be decided now, in source order: what the design says, where, and what to look out for. */
  async sheet(fingerprint: string, course: string) {
    const waiting = await this.together(this.db, { fingerprint, course, action: "APPROVE", sources: "yes" });
    // Those with a reading problem are shown too: a person settles it from the source and decides them one by one.
    const ids = waiting.filter((f) => !f.excluded || f.excluded === "NEEDS_CHECKING").map((f) => f.id);
    const rows = await this.db.$queryRaw<{ id: string; edition: string; page_no: number; preview_url: string; status: ReviewStatus; version: number; details: Details; reason: string | null; number: string | null; first_page: number | null; last_page: number | null; full: Details; problems: string[]; title: string | null; edition_version: string | null; publication: string | null; evidence: string | null; read: Details }[]>`
      SELECT c.id, c.edition, c.page_no, d.preview_url, coalesce(r.status::text, 'PENDING') AS status, coalesce(r.version, 0) AS version, coalesce(r.details, '{}') AS details, r.reason,
        n.number, n.first_page, n.last_page, ${effectiveDetails("r")} AS full, ${effectiveDetails("x")} AS read, ${openProblems} AS problems, coalesce(er.details->>'title', e.drive_title) AS title,
        coalesce(er.details->>'version', e.version) AS edition_version, coalesce(er.details->>'publication', e.publication) AS publication, er.details->>'rightsEvidence' AS evidence
      FROM curriculum_import_candidate c JOIN curriculum_import_sub_strand n ON n.fingerprint = c.fingerprint AND n.id = c.sub_strand
      JOIN curriculum_import_edition e ON e.fingerprint = c.fingerprint AND e.id = c.edition JOIN curriculum_import_document d ON d.fingerprint = e.fingerprint AND d.id = e.document
      LEFT JOIN curriculum_review r ON r.fingerprint = c.fingerprint AND r.candidate_id = c.id
      LEFT JOIN curriculum_review x ON FALSE
      LEFT JOIN curriculum_review er ON er.fingerprint = c.fingerprint AND er.edition_id = c.edition
      WHERE c.fingerprint = ${fingerprint} AND c.course = ${course} AND (c.id = ANY(${ids}) OR r.status IS NOT NULL AND r.status <> 'PENDING')
      ORDER BY c.edition, c.page_no, c.ordinal, c.id`;
    return rows.map(({ full, read, ...r }) => {
      const { strand, subStrand, outcome, ...guidance } = read;
      const warnings = [
        ...r.problems.map((p) => `Check against the source before approving. Two readings differ: ${p.replace(/\bstaged "/, 'one has "').replace(/\bpreview "/, 'the other has "')}`),
        ...CORE_GUIDANCE.filter((k) => !full[k]).map((k) => `The design has no text for ${GUIDANCE_NAMES[k] ?? k}.`),
        ...(r.publication === "PUBLISHED" ? [] : [r.publication === "DRAFT" ? "The source is a KICD draft." : "KICD does not say on this document whether it is final or a draft."]),
        ...(!r.first_page ? ["The page is not recorded."] : []),
        ...(/no permission document|not been supplied|no written/i.test(r.evidence ?? "") ? ["Permission rests on a statement. No written evidence is held yet."] : []),
      ];
      return {
        fingerprint, id: r.id, status: r.status, version: r.version, details: r.details, reason: r.reason, page_no: r.page_no, preview_url: r.preview_url,
        source: { title: r.title, version: r.edition_version, publication: r.publication, first_page: r.first_page, last_page: r.last_page }, full, warnings,
        extracted: { number: r.number, strand, subStrand, outcome, guidance, firstPage: r.first_page, lastPage: r.last_page, problems: r.problems },
      };
    });
  }

  /** Every waiting outcome in the scope, with the first reason it cannot be decided together, or null when it can. */
  private together(db: Tx | PrismaService, q: SubjectScopeDto) {
    const also = q.sources === "yes", held = q.held === "yes", from = q.action === "APPROVE" ? "PENDING" : "APPROVED";
    return db.$queryRaw<{ id: string; course: string; edition: string; strand: string | null; excluded: string | null; edition_approved: boolean; course_approved: boolean }[]>`
      SELECT c.id, c.course, c.edition, v.d->>'strand' AS strand, coalesce(er.status = 'APPROVED', FALSE) AS edition_approved, coalesce(kr.status = 'APPROVED', FALSE) AS course_approved,
        CASE WHEN ${q.action} = 'WITHDRAW' THEN NULL
          WHEN NOT coalesce(er.rights_confirmed, FALSE) THEN 'RIGHTS_NOT_RECORDED'
          -- An older edition counts only for a subject that has nothing newer, so two versions of a subject are never mixed.
          WHEN ${held} AND coalesce(er.details->>'publication', e.publication, '') = 'SUPERSEDED' AND EXISTS (
            SELECT 1 FROM curriculum_import_course k2 JOIN curriculum_import_candidate c2 ON c2.fingerprint = k2.fingerprint AND c2.course = k2.id
              JOIN curriculum_import_edition e2 ON e2.fingerprint = c2.fingerprint AND e2.id = c2.edition
              LEFT JOIN curriculum_review er2 ON er2.fingerprint = e2.fingerprint AND er2.edition_id = e2.id
            WHERE k2.fingerprint = k.fingerprint AND k2.level = k.level AND k2.subject = k.subject AND coalesce(er2.details->>'publication', e2.publication, '') <> 'SUPERSEDED') THEN 'SOURCE_NOT_APPROVED'
          WHEN ${also} AND NOT ${held} AND er.status = 'PENDING' AND coalesce(er.details->>'publication', e.publication, '') = 'DRAFT' THEN 'DRAFT_SOURCE'
          WHEN er.status <> 'APPROVED' AND NOT (${also} AND er.status = 'PENDING' AND e.source_state !~* 'block|unavailable|inaccessible' AND e.preview_hash IS NOT NULL
            AND (e.pages IS NOT NULL OR e.version IS NOT NULL) AND (${held} OR coalesce(er.details->>'publication', e.publication, '') <> 'SUPERSEDED')) THEN 'SOURCE_NOT_APPROVED'
          WHEN coalesce(kr.status::text, 'PENDING') <> 'APPROVED' AND NOT (${also} AND coalesce(kr.status::text, 'PENDING') = 'PENDING') THEN 'SUBJECT_NOT_APPROVED'
          WHEN n.id IS NULL THEN 'INCOMPLETE'
          WHEN NOT ${held} AND cardinality(p.open) > 0 THEN 'NEEDS_CHECKING'
          WHEN coalesce(v.d->>'strand', '') = '' OR coalesce(v.d->>'subStrand', '') = '' OR length(coalesce(v.d->>'outcome', '')) < 8 THEN 'INCOMPLETE'
          WHEN NOT ${held} AND EXISTS (SELECT 1 FROM curriculum_supplement x WHERE x.fingerprint = n.fingerprint AND x.sub_strand = n.id AND x.note ~* 'read once') THEN 'READ_ONCE'
          WHEN NOT ${held} AND coalesce(v.d->>'assessmentRubric', v.d->>'assessmentGuidance', '') = '' THEN 'NO_ASSESSMENT' END AS excluded
      FROM curriculum_import_candidate c
      JOIN curriculum_import_course k ON k.fingerprint = c.fingerprint AND k.id = c.course
      JOIN curriculum_import_edition e ON e.fingerprint = c.fingerprint AND e.id = c.edition
      LEFT JOIN curriculum_import_sub_strand n ON n.fingerprint = c.fingerprint AND n.id = c.sub_strand
      LEFT JOIN curriculum_review r ON r.fingerprint = c.fingerprint AND r.candidate_id = c.id
      LEFT JOIN curriculum_review er ON er.fingerprint = c.fingerprint AND er.edition_id = c.edition
      LEFT JOIN curriculum_review kr ON kr.fingerprint = c.fingerprint AND kr.course_id = c.course
      LEFT JOIN LATERAL (SELECT ${openProblems} AS open) p ON n.id IS NOT NULL
      CROSS JOIN LATERAL (SELECT ${effectiveDetails("r")} AS d) v
      WHERE c.fingerprint = ${q.fingerprint} AND coalesce(r.status::text, 'PENDING') = ${from}
        AND ${q.course ? Prisma.sql`c.course = ${q.course}` : Prisma.sql`TRUE`}
        AND ${q.level ? Prisma.sql`k.level = ${q.level}` : Prisma.sql`TRUE`}
        AND ${q.edition ? Prisma.sql`c.edition = ${q.edition}` : Prisma.sql`TRUE`}
        AND ${q.strand ? Prisma.sql`v.d->>'strand' = ${q.strand}` : Prisma.sql`TRUE`}`;
  }

  private async source(db: Tx | PrismaService, { type, fingerprint, id }: ReviewTargetDto): Promise<any> {
    const where = { fingerprint_id: { fingerprint, id } };
    const row =
      type === "COURSE"
        ? await db.curriculumImportCourse.findUnique({ where, include: { subject_ref: true, ranges: true } })
        : type === "EDITION"
          ? await db.curriculumImportEdition.findUnique({ where })
          : await db.curriculumImportCandidate.findUnique({ where, include: { sub_strand_ref: { include: { supplements: { orderBy: { id: "asc" } } } } } });
    if (!row) throw new NotFoundException("Curriculum record not found.");
    return row;
  }

  private correct(dto: ReviewDecisionDto, before: Details, source: any): Details {
    const entries = Object.entries(dto.corrections ?? {});
    if (!entries.length) throw new BadRequestException("Provide at least one correction.");
    const next = { ...before };
    for (const [field, value] of entries) {
      if (!CORRECTABLE[dto.type].includes(field))
        throw new BadRequestException(`"${field}" cannot be corrected on this record.`);
      if (typeof value !== "string" || value.length > 20000)
        throw new BadRequestException(`"${field}" must be text of at most 20000 characters.`);
      const text = value.trim();
      if (field === "publication" && text && !PUBLICATIONS.includes(text)) throw new BadRequestException(`"publication" must be one of ${PUBLICATIONS.join(", ")}.`);
      if (text) next[field] = text;
      else delete next[field];
    }
    // Renaming one mathematics subject into the other would move its content.
    if (dto.type === "COURSE" && next.label) {
      const from = subjectKey(source.subject_ref.label), to = subjectKey(next.label);
      const maths = ["mathematics", "essentialmathematics"];
      if (from !== to && (maths.includes(from) || maths.includes(to)))
        throw new BadRequestException("Core and Essential Mathematics are different subjects and cannot be renamed into each other.");
    }
    return next;
  }

  private async approved(tx: Tx, fingerprint: string, column: "course_id" | "edition_id", ids: string[]) {
    // Locked so a concurrent withdrawal cannot slip between this check and commit.
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM curriculum_review
      WHERE fingerprint = ${fingerprint} AND status = 'APPROVED'
        AND ${Prisma.raw(`"${column}"`)} IN (${Prisma.join(ids)}) FOR SHARE`;
    return rows.length > 0;
  }

  private async assertApprovable(tx: Tx, dto: ReviewDecisionDto, details: Details, source: any, reason: string | null, rightsRecorded = false) {
    if (dto.type === "EDITION") {
      if (isBlockedSource(source.source_state))
        throw new BadRequestException("This source is blocked. Resolve access to the document first.");
      // A transcription may not number its pages; its checksum still identifies it exactly.
      if (!source.preview_hash || (!source.pages && !source.version))
        throw new BadRequestException("This edition has no verified page count or fingerprint.");
      if ((dto.rightsConfirmed !== true && !rightsRecorded) || !reason)
        throw new BadRequestException("Confirm usage rights and record the basis for them.");
      return;
    }
    if (dto.type === "COURSE") {
      const editions = source.ranges.map((r: { edition: string }) => r.edition);
      if (!editions.length || !(await this.approved(tx, dto.fingerprint, "edition_id", editions)))
        throw new BadRequestException("Approve a source edition for this subject first.");
      return;
    }
    if (!(await this.approved(tx, dto.fingerprint, "edition_id", [source.edition])))
      throw new BadRequestException("Approve this candidate's source edition first.");
    if (!(await this.approved(tx, dto.fingerprint, "course_id", [source.course])))
      throw new BadRequestException("Approve this candidate's subject first.");
    const read = source.sub_strand_ref;
    if (read) details = { ...read.guidance, strand: read.strand, subStrand: read.name, outcome: source.action_hint, guidancePages: "read from the source", ...Object.assign({}, ...read.supplements.map((x: { fields: Details }) => x.fields)), ...details };
    if (!details.strand || !details.subStrand || (details.outcome ?? "").length < 8)
      throw new BadRequestException("An extracted cue is not an outcome. Complete the strand, sub-strand and learning outcome first.");
    if (GUIDANCE_FIELDS.some((f) => details[f]) && !details.guidancePages)
      throw new BadRequestException("Give the source pages the guidance was copied from.");
  }
}

import { BadRequestException, ForbiddenException, Injectable, UnprocessableEntityException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { allowedAssignmentSubject } from "../student/assignment-subjects";
import { StudentScope, subjectKey } from "../student/student-scope.policy";
import {
  CoverageCode, CurriculumProvenance, effectiveAlignment, GENERATION_CONTRACT, Guidance, guidanceGaps, GUIDANCE_FIELDS, SCOPE_FIELD, unsuitable,
  isAmbiguousMathematics, isOfficiallyVerified, LinkAlignment, OutcomeReference, overallAlignment, resolveVersion,
} from "./alignment.policy";
import { CAPABILITIES } from "./capabilities";
import { ApprovedOutcome, CurriculumEligibilityService, TEACHER_EDUCATION_LEVEL } from "./eligibility.service";
import { ContextQueryDto, LINK_TARGETS, LinkTarget, ReadinessDto } from "./registry.dto";

const PROBLEMS: Record<CoverageCode, string> = {
  SUBJECT_NOT_IN_REGISTRY: "The curriculum registry has no such subject at this level.",
  NO_APPROVED_OUTCOMES: "No learning outcome has been approved for this subject yet.",
  MATHEMATICS_NOT_SPECIFIED: "Say whether this is Core or Essential Mathematics.",
  VERSION_NOT_FOUND: "No approved outcome belongs to that curriculum version.",
  VERSION_AMBIGUOUS: "Approved outcomes come from more than one curriculum version. Choose one.",
  OUTCOME_NOT_AVAILABLE: "A requested outcome is not approved for this subject and version.",
  MISSING_GUIDANCE: "The approved outcome lacks guidance this content type needs.",
  RESOURCE_TYPE_NOT_AVAILABLE: "This content type does not suit that audience or workspace.",
};
/** A clear refusal. Callers show it; nothing fills the gap with invented curriculum content. */
export class CurriculumCoverageError extends UnprocessableEntityException {
  constructor(readonly code: CoverageCode, readonly missing: string[] = []) {
    super({ statusCode: 422, error: "Curriculum not ready", code, message: PROBLEMS[code], missing });
  }
}

export interface ContextOutcome extends OutcomeReference {
  strand: string; subStrand: string; outcome: string; guidance: Guidance; missingGuidance: string[];
  source: { edition: string; title: string | null; url: string; page: number | null; guidancePages: string | null; publication: string | null };
}
export interface CurriculumContext {
  audience: "SCHOOL" | "TEACHER_EDUCATION"; level: string; subject: string; pathway: string | null; track: string | null;
  version: string; otherVersions: string[]; outcomes: ContextOutcome[];
}

/**
 * The one place that connects application content to the curriculum. It reads the
 * registry through CurriculumEligibilityService, so only approved material is ever
 * returned. It decides nothing about who may open a lab, assignment or course.
 */
@Injectable()
export class CurriculumAlignmentService {
  constructor(private readonly db: PrismaService, private readonly eligibility: CurriculumEligibilityService) {}

  /** Approved outcomes and guidance for one subject in one curriculum version, or a CurriculumCoverageError. */
  async context(q: ContextQueryDto): Promise<CurriculumContext> {
    if (q.audience === "SCHOOL" && isAmbiguousMathematics(q.level, q.subject)) throw new CurriculumCoverageError("MATHEMATICS_NOT_SPECIFIED");
    const found = await this.eligibility.approved(q);
    if (!found.length) throw new CurriculumCoverageError(await this.listed(q) ? "NO_APPROVED_OUTCOMES" : "SUBJECT_NOT_IN_REGISTRY");
    // Snapshots are never mixed: the newest import with approved outcomes wins.
    const latest = found.reduce((a, b) => (b.imported_at > a.imported_at ? b : a)).fingerprint;
    const rows = found.filter((r) => r.fingerprint === latest);
    const label = (r: ApprovedOutcome) => r.edition_details.version ?? r.edition_details.year ?? null;
    const { version, others, problem } = resolveVersion(rows.map(label), q.version);
    if (problem || !version) throw new CurriculumCoverageError(problem ?? "VERSION_AMBIGUOUS", others);
    const chosen = rows.filter((r) => (label(r) ?? "UNSPECIFIED") === version);
    const [first] = chosen;
    return {
      audience: q.audience, level: q.level, subject: first.subject, pathway: first.course_details.pathway ?? null,
      track: first.course_details.track ?? null, version, otherVersions: others,
      outcomes: chosen.map((r) => {
        const guidance: Guidance = Object.fromEntries([...GUIDANCE_FIELDS, SCOPE_FIELD].filter((f) => r.details[f]).map((f) => [f, r.details[f]]));
        return {
          fingerprint: r.fingerprint, id: r.id, version: r.version, strand: r.strand, subStrand: r.subStrand, outcome: r.outcome,
          guidance, missingGuidance: GUIDANCE_FIELDS.filter((f) => !guidance[f]),
          source: { edition: r.edition, title: r.edition_details.title ?? r.edition_title, url: r.preview_url, page: r.page, guidancePages: r.details.guidancePages ?? null, publication: r.edition_details.publication ?? null },
        };
      }),
    };
  }

  subjects() { return this.eligibility.subjects(); }
  courses(levels: string[]) { return this.eligibility.courses(levels); }
  outcomeTexts(refs: { fingerprint: string; id: string; version: number }[]) { return this.eligibility.texts(refs); }

  /** The same context for one learner, who must be enrolled in the subject. */
  async forLearner(scope: StudentScope, subject: string, version?: string) {
    if (!allowedAssignmentSubject(scope, subject)) throw new ForbiddenException("This subject is outside your curriculum.");
    return this.context({ audience: "SCHOOL", level: `G${scope.grade}`, subject, version });
  }

  private async listed({ audience, level, subject }: ContextQueryDto) {
    if ((audience === "TEACHER_EDUCATION") !== (level === TEACHER_EDUCATION_LEVEL)) return false;
    const rows = await this.db.curriculumImportCourse.findMany({ where: { level }, select: { subject_ref: { select: { label: true } } } });
    return rows.some((r) => subjectKey(r.subject_ref.label) === subjectKey(subject));
  }

  /** Are these references still usable for this subject? Checks identity, approval, course and version of each. */
  async validateReferences(q: ContextQueryDto, references: OutcomeReference[]) {
    const approved = new Map((await this.eligibility.approved(q)).map((r) => [`${r.fingerprint}:${r.id}`, r.version]));
    const invalid = references.flatMap((ref): (OutcomeReference & { reason: "NOT_APPROVED_FOR_SUBJECT" | "OUTCOME_CHANGED" })[] => {
      const version = approved.get(`${ref.fingerprint}:${ref.id}`);
      if (version === undefined) return [{ ...ref, reason: "NOT_APPROVED_FOR_SUBJECT" }];
      return version === ref.version ? [] : [{ ...ref, reason: "OUTCOME_CHANGED" }];
    });
    return { valid: references.length > 0 && !invalid.length, invalid };
  }

  /** How each existing resource stands. Content without a link is UNMAPPED, which never affects who can open it. */
  async alignmentOf(target: LinkTarget, ids: (string | number)[]) {
    const column = target === "capability" ? target : `${target}_id`;
    const links = ids.length ? await this.links({ [column]: { in: ids } }) : [];
    return ids.map((id) => {
      const mine = links.filter((l) => l.target === target && l.target_id === String(id));
      const alignment = overallAlignment(mine.map((l) => l.alignment));
      return { target, id: String(id), alignment, officially_verified: isOfficiallyVerified(alignment), links: mine };
    });
  }

  /** Links with their alignment as it stands now, not as it was when recorded. */
  private async links(where: object) {
    const rows = await this.db.curriculumFeatureLink.findMany({ where, include: { review: { select: { fingerprint: true, candidate_id: true } } }, orderBy: { id: "asc" } });
    const current = await this.eligibility.currentVersions(rows.map((r) => r.review_id));
    return rows.map((r) => {
      const target = LINK_TARGETS.find((t) => (r as any)[t === "capability" ? t : `${t}_id`] != null)!;
      return {
        id: r.id, target, target_id: String((r as any)[target === "capability" ? target : `${target}_id`]),
        fingerprint: r.review.fingerprint, outcome_id: r.review.candidate_id!,
        alignment: effectiveAlignment(r as { alignment: LinkAlignment; outcome_version: number | null }, current.get(r.review_id) ?? null),
        note: r.note,
      };
    });
  }

  /** What is still missing for a subject: outcomes nothing teaches yet, and outcomes without guidance. */
  async gaps(q: ContextQueryDto) {
    const context = await this.context(q);
    const links = await this.links({ review: { fingerprint: context.outcomes[0].fingerprint, candidate_id: { in: context.outcomes.map((o) => o.id) } } });
    const outcomes = context.outcomes.map((o) => {
      const mine = links.filter((l) => l.outcome_id === o.id);
      return {
        id: o.id, strand: o.strand, subStrand: o.subStrand, outcome: o.outcome, missingGuidance: o.missingGuidance,
        aligned: mine.filter((l) => l.alignment === "VERIFIED_ALIGNED").length,
        partial: mine.filter((l) => l.alignment === "PARTIALLY_ALIGNED").length,
        enrichment: mine.filter((l) => l.alignment === "ENRICHMENT").length,
        to_review: mine.filter((l) => l.alignment === "REQUIRES_REVIEW").length,
      };
    });
    return {
      level: context.level, subject: context.subject, version: context.version, outcomes: outcomes.length,
      covered: outcomes.filter((o) => o.aligned).length, partly_covered: outcomes.filter((o) => !o.aligned && o.partial).length,
      uncovered: outcomes.filter((o) => !o.aligned && !o.partial).length, items: outcomes,
    };
  }

  /**
   * Existing platform content that might teach an outcome, by grade, subject and shared words.
   * Suggestions only: a person must link and judge each one.
   */
  async suggestions(q: ContextQueryDto, outcomeId: string) {
    const context = await this.context(q);
    const outcome = context.outcomes.find((o) => o.id === outcomeId);
    if (!outcome) throw new CurriculumCoverageError("OUTCOME_NOT_AVAILABLE", [outcomeId]);
    const grade = Number(q.level.replace(/\D/g, "")), take = 500;
    const [labs, modules, questions] = await Promise.all([
      this.db.lab.findMany({ where: { grade: `Grade ${grade}` }, select: { id: true, title: true, subject: true }, take }),
      this.db.masterModule.findMany({ where: { grade }, select: { id: true, topic: true, subject: true }, take }),
      this.db.questionBank.findMany({ where: { grade: `Grade ${grade}`, isGlobal: true }, select: { id: true, topic: true, subject: true }, distinct: ["topic", "subject"], take }),
    ]);
    const words = (text: string) => new Set(text.toLowerCase().match(/\p{L}{4,}/gu) ?? []);
    const wanted = words(`${outcome.strand} ${outcome.subStrand} ${outcome.outcome}`);
    const linked = new Set((await this.links({ review: { fingerprint: outcome.fingerprint, candidate_id: outcomeId } })).map((l) => `${l.target}:${l.target_id}`));
    return [
      ...labs.map((r) => ({ target: "lab", id: String(r.id), title: r.title, subject: r.subject })),
      ...modules.map((r) => ({ target: "module", id: r.id, title: r.topic, subject: r.subject })),
      ...questions.map((r) => ({ target: "question", id: String(r.id), title: r.topic, subject: r.subject })),
      ...CAPABILITIES.filter((c) => c.subjects?.length).flatMap((c) => c.subjects!.map((subject) => ({ target: "capability", id: c.key, title: `${c.label}. ${c.does}`, subject }))),
    ]
      .filter((r) => subjectKey(r.subject) === subjectKey(q.subject) && !linked.has(`${r.target}:${r.id}`))
      .map((r) => ({ ...r, shared_words: [...words(r.title)].filter((w) => wanted.has(w)) }))
      .sort((a, b) => b.shared_words.length - a.shared_words.length || a.target.localeCompare(b.target) || a.id.localeCompare(b.id))
      .slice(0, 50);
  }

  /**
   * The grounding a generation pipeline must obtain before it writes anything. It throws a
   * CurriculumCoverageError when approved information is missing, and calls no AI provider.
   */
  async generationContext(q: ReadinessDto, generationVersion = "manual") {
    const type = await this.db.curriculumResourceType.findFirst({
      where: { code: q.resourceType, status: "ACTIVE", profiles: { some: { profile: q.profile } } },
    });
    // Teaching-practice material is about teaching a school outcome, so only TEACHER_EDUCATION types use that curriculum.
    if (!type || (type.curriculum_scope === "TEACHER_EDUCATION") !== (q.audience === "TEACHER_EDUCATION"))
      throw new CurriculumCoverageError("RESOURCE_TYPE_NOT_AVAILABLE", [q.resourceType]);
    const instead = unsuitable(q.resourceType, q.level);
    if (instead) throw new CurriculumCoverageError("RESOURCE_TYPE_NOT_AVAILABLE", [q.resourceType, instead]);
    const context = await this.context(q);
    const absent = q.outcomes.filter((id) => !context.outcomes.some((o) => o.id === id));
    if (absent.length) throw new CurriculumCoverageError("OUTCOME_NOT_AVAILABLE", absent);
    const outcomes = context.outcomes.filter((o) => q.outcomes.includes(o.id));
    const gaps = outcomes.map((o) => ({ id: o.id, ...guidanceGaps(q.resourceType, o.guidance) }));
    const missing = gaps.flatMap((g) => g.required.map((f) => `${g.id}: ${f}`));
    if (missing.length) throw new CurriculumCoverageError("MISSING_GUIDANCE", missing);
    const sources = new Map(outcomes.map((o) => [o.source.edition, { edition: o.source.edition, title: o.source.title, url: o.source.url, pages: "" }]));
    for (const s of sources.values())
      s.pages = [...new Set(outcomes.filter((o) => o.source.edition === s.edition).flatMap((o) => [...(o.source.page ? [String(o.source.page)] : []), ...(o.source.guidancePages ? [o.source.guidancePages] : [])]))].join(", ");
    const provenance: CurriculumProvenance = {
      contract: GENERATION_CONTRACT, audience: context.audience, level: context.level, subject: context.subject,
      pathway: context.pathway, track: context.track, curriculum_version: context.version,
      outcomes: outcomes.map(({ fingerprint, id, version, strand, subStrand }) => ({ fingerprint, id, version, strand, sub_strand: subStrand })),
      sources: [...sources.values()], resource_type: q.resourceType, intended_profile: q.profile, generation_version: generationVersion,
      academic_review_status: "DRAFT", publication_status: "UNPUBLISHED",
    };
    return { context: { ...context, outcomes }, provenance, warnings: gaps.flatMap((g) => g.advised.map((f) => `${g.id}: ${f}`)), generation_enabled: type.generation_enabled };
  }

  /** Publication needs a person's approval and outcomes that are still approved and unchanged. */
  async assertPublishable(p: CurriculumProvenance) {
    if (p.academic_review_status !== "APPROVED") throw new BadRequestException("This resource has not passed academic review.");
    const { valid, invalid } = await this.validateReferences({ audience: p.audience, level: p.level, subject: p.subject }, p.outcomes);
    if (!valid) throw new CurriculumCoverageError("OUTCOME_NOT_AVAILABLE", invalid.map((i) => i.id));
  }
}

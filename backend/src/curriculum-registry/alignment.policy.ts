import { gradeNumber, mathematicsForm, subjectKey } from "../student/student-scope.policy";

/** What an official design prints beside its outcomes, shared by every outcome of a sub-strand. */
export const GUIDANCE_FIELDS = [
  "keyContent", "learningExperiences", "inquiryQuestions", "coreCompetencies", "values", "pertinentIssues",
  "assessmentGuidance", "assessmentRubric", "suggestedResources", "lessonAllocation", "crossCurricular", "supportActivities",
  "practicalActivities", "communityService", "inclusiveGuidance",
] as const;
/** Printed for nearly every sub-strand. A subject counts as complete when all its approved outcomes have these. */
export const CORE_GUIDANCE = ["learningExperiences", "inquiryQuestions", "coreCompetencies", "values", "pertinentIssues"] as const;
/** What the assessment text covers when the design prints it once for a whole strand or subject. Says more about the text; never missing on its own. */
export const SCOPE_FIELD = "assessmentScope";
export type GuidanceField = (typeof GUIDANCE_FIELDS)[number];
export type Guidance = Partial<Record<GuidanceField | typeof SCOPE_FIELD, string>>;

export const ALIGNMENTS = ["VERIFIED_ALIGNED", "PARTIALLY_ALIGNED", "ENRICHMENT", "REQUIRES_REVIEW"] as const;
export type LinkAlignment = (typeof ALIGNMENTS)[number];
export type Alignment = LinkAlignment | "UNMAPPED";

/** A stored judgement holds only while the outcome it was made about is still approved and unchanged. */
export function effectiveAlignment(link: { alignment: LinkAlignment; outcome_version: number | null }, outcomeVersion: number | null): LinkAlignment {
  return outcomeVersion !== null && link.outcome_version === outcomeVersion ? link.alignment : "REQUIRES_REVIEW";
}
/** One label for a resource with several links: the strongest current one. No links means UNMAPPED. */
export const overallAlignment = (links: LinkAlignment[]): Alignment =>
  ALIGNMENTS.find((a) => links.includes(a)) ?? "UNMAPPED";
/** Only this label may be shown as official curriculum content. */
export const isOfficiallyVerified = (a: Alignment) => a === "VERIFIED_ALIGNED";

export const levelGrade = (level: string) => gradeNumber(/^G(\d{1,2})$/.exec(level)?.[1]);
/** Senior "Mathematics" could be either subject, so it is never matched to one of them. */
export const isAmbiguousMathematics = (level: string, subject: string) =>
  (levelGrade(level) ?? 0) >= 10 && mathematicsForm(subject) === "UNSPECIFIED";

/** Why existing content cannot be called aligned to this course, or null when nothing contradicts it. */
export function contentConflict(content: { grade?: unknown; subject?: unknown }, level: string, subject: string): string | null {
  const grade = levelGrade(level);
  if (content.grade != null && gradeNumber(content.grade) !== grade) return "The content is for another grade.";
  if (content.subject != null) {
    if (isAmbiguousMathematics(level, String(content.subject))) return "The content does not say whether it is Core or Essential Mathematics.";
    if (subjectKey(content.subject) !== subjectKey(subject)) return "The content is for another subject.";
  }
  return null;
}

export const COVERAGE_CODES = [
  "SUBJECT_NOT_IN_REGISTRY", "NO_APPROVED_OUTCOMES", "MATHEMATICS_NOT_SPECIFIED", "VERSION_NOT_FOUND", "VERSION_AMBIGUOUS",
  "OUTCOME_NOT_AVAILABLE", "MISSING_GUIDANCE", "RESOURCE_TYPE_NOT_AVAILABLE",
] as const;
export type CoverageCode = (typeof COVERAGE_CODES)[number];

const UNSPECIFIED = "UNSPECIFIED";
/** Uses what the reviewer recorded on the edition. A version is never guessed from a file name. */
export function resolveVersion(labels: (string | null)[], requested?: string): { version: string | null; others: string[]; problem: CoverageCode | null } {
  const known = [...new Set(labels.map((l) => l ?? UNSPECIFIED))].sort();
  const pick = (version: string) => ({ version, others: known.filter((k) => k !== version), problem: null });
  if (requested) return known.includes(requested) ? pick(requested) : { version: null, others: known, problem: "VERSION_NOT_FOUND" };
  if (known.length === 1) return pick(known[0]);
  const year = (l: string) => Number(/\b(20\d\d)\b/.exec(l)?.[1] ?? 0);
  const newest = [...known].sort((a, b) => year(b) - year(a));
  if (known.length > 1 && known.every(year) && year(newest[0]) > year(newest[1])) return pick(newest[0]);
  return { version: null, others: known, problem: "VERSION_AMBIGUOUS" };
}

/** Guidance a content type cannot honestly be written without. Everything else missing is only a warning. */
const NEEDS: Record<string, readonly GuidanceField[]> = {
  SCHEMES_OF_WORK: ["learningExperiences", "inquiryQuestions"],
  LESSON_PLANS: ["learningExperiences", "inquiryQuestions"],
  SAMPLE_LESSON_PLANS: ["learningExperiences", "inquiryQuestions"],
  EXAMINATIONS: ["assessmentGuidance"],
  MARKING_GUIDES: ["assessmentGuidance"],
  ASSESSMENT_RUBRICS: ["assessmentGuidance"],
  MOCK_EXAMINATIONS: ["assessmentGuidance"],
};

const WRITTEN_EXAMINATION = ["EXAMINATIONS", "MARKING_GUIDES"];
/** What replaces a type that does not suit a level, or null when it suits. Pre-primary children are observed, not examined. */
export const unsuitable = (type: string, level: string): string | null =>
  /^PP[12]$/.test(level) && WRITTEN_EXAMINATION.includes(type)
    ? "Pre-primary learning is assessed by observation. Use an assessment rubric or a practical activity instead."
    : null;

export function guidanceGaps(type: string, guidance: Guidance) {
  // Designs state how to assess either as methods or as a rubric.
  const absent = GUIDANCE_FIELDS.filter((f) => !guidance[f] && !(f === "assessmentGuidance" && guidance.assessmentRubric));
  const required = NEEDS[type] ?? [];
  return { required: absent.filter((f) => required.includes(f)), advised: absent.filter((f) => !required.includes(f)) };
}

/** Raise this whenever the shape or the meaning of a generated record changes. */
export const GENERATION_CONTRACT = 1;
export interface OutcomeReference { fingerprint: string; id: string; version: number }
/** What every generated academic resource must keep beside its content. */
export interface CurriculumProvenance {
  contract: number;
  audience: "SCHOOL" | "TEACHER_EDUCATION";
  level: string;
  subject: string;
  pathway: string | null;
  track: string | null;
  curriculum_version: string;
  outcomes: (OutcomeReference & { strand: string; sub_strand: string })[];
  sources: { edition: string; title: string | null; url: string; pages: string }[];
  resource_type: string;
  intended_profile: "LS" | "LI" | "TS" | "TI" | "DT";
  generation_version: string;
  academic_review_status: "DRAFT" | "APPROVED" | "REJECTED";
  publication_status: "UNPUBLISHED" | "PUBLISHED";
  /** Where it was meant to appear when it was written. */
  destination?: { component: string; lab: string | null; tool: string | null };
  /** The AI request that wrote it. `resources` shared that request and its cost. */
  generation?: { model: string; input_tokens: number; output_tokens: number; cost_usd: number; resources: number };
}

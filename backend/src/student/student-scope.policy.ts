import { curatedSkillAlignment } from "./curated-skill-alignment";
export const key = (v: unknown) =>
  typeof v === "string"
    ? v
        .trim()
        .toLowerCase()
        .replace(/&/g, "and")
        .replace(/[^a-z0-9]/g, "")
    : "";
export function gradeNumber(v: unknown): number | null {
  if (typeof v === "number")
    return Number.isInteger(v) && v >= 1 && v <= 12 ? v : null;
  const m =
    typeof v === "string" && v.trim().match(/^(?:grade\s*)?(1[0-2]|[1-9])$/i);
  return m ? Number(m[1]) : null;
}
export function pathwayKey(v: unknown) {
  const k = key(v);
  return (
    (
      {
        stem: "stem",
        socialsciences: "socialsciences",
        artsandsports: "artsandsportsscience",
        artsandsportsscience: "artsandsportsscience",
      } as Record<string, string>
    )[k] ?? k
  );
}
export function trackKey(v: unknown) {
  const k = key(v);
  if (
    [
      "technical",
      "technicalstudies",
      "technicalandengineering",
      "technicalengineering",
    ].includes(k)
  )
    return "technicalandengineering";
  if (k === "finearts") return "visualarts";
  if (k === "sports") return "sportsscience";
  if (k === "businessstudies") return "humanities";
  if (k === "purescience" || k === "puresciences") return "puresciences";
  if (k.startsWith("appliedsciences")) return "appliedsciences";
  if (
    [
      "cts",
      "careerandtechnologystudiescts",
      "careerandtechnologystudies",
    ].includes(k)
  )
    return "cts";
  return k;
}
export function subjectKey(v: unknown) {
  const k = key(v);
  return (
    (
      {
        music: "musicanddance",
        math: "mathematics",
        mathematic: "mathematics",
        cre: "christianreligiouseducation",
        ire: "islamicreligiouseducation",
        hre: "hindureligiouseducation",
        pe: "physicaleducation",
        maths: "mathematics",
        coremathematics: "mathematics",
        coremath: "mathematics",
        coremaths: "mathematics",
        essentialmath: "essentialmathematics",
        essentialmaths: "essentialmathematics",
        computerscience: "computerstudies",
        historyandgovernment: "historyandcitizenship",
        pretechnicalstudies: "pretechnical",
        pretechnicalandprecareereducation: "pretechnical",
        pretechnicaleducation: "pretechnical",
        agricultureandnutrition: "agriculture",
        creativeartsandsports: "creativearts",
        csl: "communityservicelearning",
        sportsandphysicaleducation: "physicaleducation",
        // The ministry's combinations, KICD's designs and earlier platform lists spell these differently.
        aviationtechnology: "aviation",
        buildingandconstruction: "buildingconstruction",
        fineart: "finearts",
        indigenouslanguage: "indigenouslanguages",
        mandarinchinese: "mandarin",
        mandarinechinese: "mandarin",
        marineandfisheries: "marineandfisheriestechnology",
      } as Record<string, string>
    )[k] ?? k
  );
}
/** Marks and progress: a learner has one mathematics record, whichever label it carries. */
export function markSubjectKey(v: unknown) {
  const k = subjectKey(v);
  return k === "essentialmathematics" ? "mathematics" : k;
}
export type MathematicsSelection =
  | "CORE_MATHEMATICS"
  | "ESSENTIAL_MATHEMATICS"
  | "PENDING_SELECTION";
/** Which label a mathematics subject carries. Plain "Mathematics" is ambiguous in senior records and stays so. */
export function mathematicsForm(v: unknown): "CORE" | "ESSENTIAL" | "UNSPECIFIED" | null {
  const s = subjectKey(v);
  if (s === "essentialmathematics") return "ESSENTIAL";
  if (s !== "mathematics") return null;
  return key(v).startsWith("core") ? "CORE" : "UNSPECIFIED";
}
/**
 * Senior learners take one mathematics subject, recorded per learner and never
 * inferred from pathway. Until one is recorded they keep everything they could
 * already open, in both forms. Records that do not say which form they are stay
 * visible to everyone. Primary and junior are unaffected.
 */
export function mathematicsAllowed(scope: StudentScope, subject: unknown) {
  if (scope.grade < 10 || !scope.mathematics || ["ANY", "PENDING_SELECTION"].includes(scope.mathematics)) return true;
  const form = mathematicsForm(subject);
  if (form === "ESSENTIAL") return scope.mathematics === "ESSENTIAL_MATHEMATICS";
  return form !== "CORE" || scope.mathematics !== "ESSENTIAL_MATHEMATICS";
}
/** Matches subjects as this learner sees them: the two forms are separate only once one is recorded. */
export const scopeSubjectKey = (scope: StudentScope) =>
  scope.mathematics === "CORE_MATHEMATICS" || scope.mathematics === "ESSENTIAL_MATHEMATICS" ? subjectKey : markSubjectKey;
/** For work a learner already owns: a later mathematics choice never hides it. */
export const historyScope = (scope: StudentScope): StudentScope =>
  scope.grade >= 10 ? { ...scope, mathematics: "ANY" } : scope;
export interface StudentScope {
  student_id: number;
  school_id: number;
  grade: number;
  pathway: string | null;
  track: string | null;
  stream: string | null;
  className: string | null;
  subjects: string[];
  assignment_subjects?: string[];
  elective_subjects?: string[];
  /** Senior grades only. */
  mathematics?: MathematicsSelection | "ANY";
}
export const SHARED_SUBJECTS = [
  "Mathematics",
  "English",
  "Kiswahili",
  "Community Service Learning",
  "Physical Education",
];
export function allowedSubject(scope: StudentScope, subject: unknown) {
  const s = subjectKey(subject);
  if (mathematicsForm(subject))
    return (
      scope.subjects.some((x) => !!mathematicsForm(x)) &&
      mathematicsAllowed(scope, subject)
    );
  return (
    !!s &&
    (scope.subjects.some((x) => subjectKey(x) === s) ||
      (s === "technicalstudies" &&
        scope.grade >= 10 &&
        pathwayKey(scope.pathway) === "stem" &&
        trackKey(scope.track) === "technicalandengineering"))
  );
}
export function dimensionsMatch(scope: StudentScope, content: any) {
  if (gradeNumber(content.grade) !== scope.grade) return false;
  if (scope.grade <= 9) return true;
  return (
    (!content.pathway ||
      (!!scope.pathway &&
        pathwayKey(content.pathway) === pathwayKey(scope.pathway))) &&
    (!content.track ||
      (!!scope.track && trackKey(content.track) === trackKey(scope.track)))
  );
}
export function contentMatches(scope: StudentScope, content: any) {
  return (
    !!content &&
    dimensionsMatch(scope, content) &&
    allowedSubject(scope, content.subject)
  );
}
// Legacy Lab.pathway sometimes contains a track label rather than a pathway.
export function labContent(lab: any) {
  const label = lab.pathway;
  return {
    ...lab,
    pathway:
      !label ||
      ["stem", "socialsciences", "artsandsportsscience"].includes(
        pathwayKey(label),
      )
        ? label
        : null,
    track:
      lab.track ??
      (label &&
      !["stem", "socialsciences", "artsandsportsscience"].includes(
        pathwayKey(label),
      )
        ? label
        : null),
  };
}
// Legacy platform courses use an explicit registry; other courses require
// curriculum metadata. There is no fuzzy title/description classification.
export function skillContent(course: any, scope: StudentScope) {
  const curated =
    course.provider?.verified &&
    course.provider.name === "Assignment Hub Learning Studio"
      ? curatedSkillAlignment(course.title, scope.grade)
      : null;
  const c = course.courseStructure;
  const meta =
    c && !Array.isArray(c) && typeof c === "object" ? (c.curriculum ?? c) : {};
  if (
    curated &&
    !Object.keys(meta).length &&
    !course.fullDescription?.includes("Audience:")
  )
    return curated;
  const audience =
    typeof course.fullDescription === "string"
      ? course.fullDescription.match(
          /Audience:\s*Grade\s*(\d+)\s*[-–]\s*(\d+)(?:;\s*([^\n.;]+)\s+pathway)?/i,
        )
      : null;
  const grades = Array.isArray(meta.grades)
    ? meta.grades.map(gradeNumber)
    : audience
      ? Array.from(
          {
            length: Math.max(
              0,
              Math.min(12, Number(audience[2])) - Number(audience[1]) + 1,
            ),
          },
          (_, i) => i + Number(audience[1]),
        )
      : [gradeNumber(meta.grade)];
  return {
    grade: grades.includes(scope.grade) ? scope.grade : null,
    subject: meta.subject ?? curated?.subject,
    pathway: meta.pathway ?? audience?.[3] ?? curated?.pathway ?? null,
    track: meta.track ?? curated?.track ?? null,
  };
}

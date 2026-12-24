import { Prisma } from "@prisma/client";
import { DESIGN_SNAPSHOT } from "../curriculum-registry/design-import.service";
import { TEACHING_GRADES, teachingLevel } from "../common/utils/teaching-grade";
import { CORE_ASSIGNMENT_SUBJECTS } from "../student/assignment-subjects";
import { gradeNumber, key, mathematicsForm, pathwayKey, subjectKey, trackKey } from "../student/student-scope.policy";

export const LEVELS = [
  ...["PP1", "PP2"].map((code) => ({ code, label: code, stage: "Pre-primary" })),
  ...Array.from({ length: 12 }, (_, i) => ({ code: `G${i + 1}`, label: `Grade ${i + 1}`, stage: i < 3 ? "Lower primary" : i < 6 ? "Upper primary" : i < 9 ? "Junior school" : "Senior school" })),
  { code: "DTE", label: "Diploma in Teacher Education", stage: "Teacher education" },
];
export const ADMIN_CONFIGURED = "ADMIN_CONFIGURED";
/** What the curriculum registry writes in place of a pathway for subjects every senior learner takes or may take. */
const EVERYONE: Record<string, SubjectKind> = { coresubject: "COMPULSORY", offeredtoalllearners: "SHARED" };

export type SubjectKind = "COMPULSORY" | "SHARED" | "ELECTIVE" | "LEARNING_AREA";
export interface Placement { pathway: string; track: string | null }
export interface CatalogueSubject { subject: string; kind: SubjectKind; placements: Placement[]; ready: boolean; awaiting: boolean; /** In the KICD curriculum, not only in the platform's earlier list. */ official: boolean }
export interface CatalogueSource { subject: string; pathway: string | null; track: string | null }
type Db = Pick<Prisma.TransactionClient, "curriculumTaxonomy" | "curriculumImportCourse">;

/**
 * One subject list for a level, from the platform's own list and the curriculum registry.
 * A subject both know has its KICD name; earlier names stay valid because subjects are always compared by key.
 * Nothing here depends on approval: choosing a subject and approving its outcomes are separate decisions.
 */
export function mergeSubjects(level: string, listed: CatalogueSource[], registry: CatalogueSource[], ready: string[] = []): CatalogueSubject[] {
  const grade = gradeNumber(/^G(\d+)$/.exec(level)?.[1]), senior = (grade ?? 0) >= 10;
  const same = level === "DTE" ? key : subjectKey, core = new Set([...CORE_ASSIGNMENT_SUBJECTS, "Essential Mathematics"].map(subjectKey));
  const known = new Set(registry.map((r) => same(r.subject))), open = new Set(ready.map(same)), out = new Map<string, CatalogueSubject>();
  for (const row of [...registry, ...listed]) {
    const form = level === "DTE" ? null : mathematicsForm(row.subject);
    if (form === "ESSENTIAL" && !senior) continue;
    const id = same(row.subject), every = EVERYONE[key(row.pathway)];
    const item = out.get(id) ?? out.set(id, {
      subject: form && form !== "ESSENTIAL" ? (senior ? "Core Mathematics" : "Mathematics") : row.subject,
      kind: !senior ? "LEARNING_AREA" : core.has(id) ? "COMPULSORY" : id === "physicaleducation" ? "SHARED" : "ELECTIVE",
      placements: [], ready: open.has(id), awaiting: known.has(id) && !open.has(id), official: known.has(id),
    }).get(id)!;
    if (every && item.kind === "ELECTIVE") item.kind = every;
    if (!senior || !row.pathway || every) continue;
    const at = item.placements.find((p) => pathwayKey(p.pathway) === pathwayKey(row.pathway) && (!row.track || !p.track || trackKey(p.track) === trackKey(row.track)));
    if (!at) item.placements.push({ pathway: row.pathway, track: row.track });
    else if (!at.track) at.track = row.track;
  }
  const order: SubjectKind[] = ["COMPULSORY", "LEARNING_AREA", "SHARED", "ELECTIVE"];
  return [...out.values()].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || Number(b.official) - Number(a.official) || a.subject.localeCompare(b.subject));
}

export async function subjectSources(db: Db, level: string) {
  const grade = gradeNumber(/^G(\d+)$/.exec(level)?.[1]);
  const [listed, courses] = await Promise.all([
    grade ? db.curriculumTaxonomy.findMany({ where: { grade }, select: { subject: true, pathway: true, track: true }, orderBy: { id: "asc" } }) : [],
    db.curriculumImportCourse.findMany({ where: { level, fingerprint: DESIGN_SNAPSHOT }, select: { pathway: true, track: true, subject_ref: { select: { label: true } } }, orderBy: { id: "asc" } }),
  ]);
  return { listed, registry: courses.map((c) => ({ subject: c.subject_ref.label, pathway: c.pathway, track: c.track })) };
}

/** Subjects a senior learner may choose as electives, whichever list they come from. */
export async function electiveSources(db: Db, grade: number): Promise<CatalogueSource[]> {
  const { listed, registry } = await subjectSources(db, `G${grade}`);
  return [...registry.filter((r) => !EVERYONE[key(r.pathway)]), ...listed];
}
/** Does this subject belong with the chosen pathway and track? A subject whose track nobody has recorded fits its whole pathway. */
export function fits(s: CatalogueSubject, pathway?: string | null, track?: string | null) {
  if (s.kind !== "ELECTIVE" || !pathway) return true;
  return s.placements.some((p) => pathwayKey(p.pathway) === pathwayKey(pathway) && (!track || !p.track || trackKey(p.track) === trackKey(track)));
}

/** Every grade and subject a teacher may say they teach. */
export async function teachingCatalogue(db: Db): Promise<{ grade: number; subject: string }[]> {
  const grades = await Promise.all(TEACHING_GRADES.map(async (grade) => {
    const level = teachingLevel(grade), { listed, registry } = await subjectSources(db, level);
    return mergeSubjects(level, listed, registry).map((s) => ({ grade, subject: s.subject }));
  }));
  return grades.flat();
}
/** The catalogue's names for these choices, or null when one is not in it. */
export function named(catalogue: { grade: number; subject: string }[], chosen: { grade: number; subject: string }[]) {
  const found = chosen.map((c) => catalogue.find((x) => x.grade === c.grade && sameSubject(x.subject, c.subject)));
  if (found.some((f) => !f)) return null;
  return [...new Map((found as { grade: number; subject: string }[]).map((f) => [`${f.grade}:${f.subject}`, { ...f }])).values()];
}
const sameSubject = (a: string, b: string) => subjectKey(a) === subjectKey(b);

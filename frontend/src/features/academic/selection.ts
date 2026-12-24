import type { CatalogueSubject, LevelSubjects, Outline } from "../../api/academic.api";
import { teachingGrade, teachingLevel } from "../../../../backend/src/common/utils/teaching-grade";
import { pathwayKey, subjectKey, trackKey } from "../../../../backend/src/student/student-scope.policy";

export interface Selection { level: string; pathway: string; track: string; combination: string; subject: string; version: string; strand: string; subStrand: string; outcomes: string[] }
export const EMPTY: Selection = { level: "", pathway: "", track: "", combination: "", subject: "", version: "", strand: "", subStrand: "", outcomes: [] };
const ORDER = ["level", "pathway", "track", "combination", "subject", "version", "strand", "subStrand", "outcomes"] as const;

/** Changing one choice clears every choice that depended on it, so an old one can never be sent with a new parent. */
export function choose<K extends keyof Selection>(value: Selection, field: K, next: Selection[K]): Selection {
  const after = ORDER.slice(ORDER.indexOf(field) + 1);
  return { ...value, ...Object.fromEntries(after.map((f) => [f, EMPTY[f]])), [field]: next };
}
/** The part of a selection that a teacher's class already decides. */
export const classSelection = (c?: { subject: string; stream: { grade: string } }): Selection =>
  c ? { ...EMPTY, level: teachingLevel(teachingGrade(c.stream.grade)), subject: c.subject } : EMPTY;
export const sameSubject = (level: string, a: string, b: string) => (level === "DTE" ? a === b : subjectKey(a) === subjectKey(b));

/** A subject every learner takes always fits. One whose track nobody has recorded fits its whole pathway. */
export function fits(s: CatalogueSubject, pathway: string, track: string) {
  if (s.kind !== "ELECTIVE" || !pathway) return true;
  return s.placements.some((p) => pathwayKey(p.pathway) === pathwayKey(pathway) && (!track || !p.track || trackKey(p.track) === trackKey(track)));
}
export function offered(data: LevelSubjects | undefined, v: Pick<Selection, "level" | "pathway" | "track" | "combination">) {
  const combination = data?.combinations?.find((c) => c.id === v.combination);
  return (data?.subjects ?? []).filter((s) => fits(s, v.pathway, v.track) && (!combination || s.kind !== "ELECTIVE" || combination.subjects.some((c) => sameSubject(v.level, c, s.subject))));
}
/** The ministry groups some combinations under a track this platform names differently; those are offered for the whole pathway. */
export function combinationsFor(data: LevelSubjects | undefined, pathway: string, track: string, tracks: string[]) {
  return (data?.combinations ?? []).filter((c) => pathwayKey(c.pathway) === pathwayKey(pathway) && (!track || trackKey(c.track) === trackKey(track) || !tracks.some((t) => trackKey(t) === trackKey(c.track))));
}
export function chosenOutcomes(o: Outline | undefined, v: Pick<Selection, "strand" | "subStrand" | "outcomes">) {
  const rows = (o?.sub_strands ?? []).filter((s) => (!v.strand || s.strand === v.strand) && (!v.subStrand || s.sub_strand === v.subStrand));
  return rows.flatMap((s) => s.outcomes.map((x) => ({ ...x, strand: s.strand, sub_strand: s.sub_strand }))).filter((x) => !v.outcomes.length || v.outcomes.includes(x.id));
}

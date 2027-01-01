import items from "./data/onet-interest-items.json";
import careers from "./data/guide-careers.json";
import { normalized } from "./matcher.engine";
import type { KjseaResultEntryDto } from "./matcher.dto";

// Interest matching follows the published O*NET method: the six interest scores
// are correlated with each occupation's six scores, and .729 / .608 are the
// published cut-offs (one-tailed p < .05 and p < .10).
// https://www.onetcenter.org/reports/Mini-IP_Linking.html
export const TYPES = ["R", "I", "A", "S", "E", "C"] as const;
export type InterestType = (typeof TYPES)[number];
export const TYPE_INFO: Record<InterestType, { name: string; plain: string; meaning: string }> = {
  R: { name: "Realistic", plain: "Practical", meaning: "You like working with your hands, tools, machines, plants or animals." },
  I: { name: "Investigative", plain: "Investigating", meaning: "You like solving problems and testing ideas." },
  A: { name: "Artistic", plain: "Creative", meaning: "You like making things up: art, music, writing, film or design." },
  S: { name: "Social", plain: "Helping", meaning: "You like teaching, caring for and working with people." },
  E: { name: "Enterprising", plain: "Leading", meaning: "You like leading, selling, persuading and starting projects." },
  C: { name: "Conventional", plain: "Organising", meaning: "You like order, records, numbers and clear steps." },
};
export const INTEREST_ITEMS = items as { type: InterestType; text: string }[];
export type Career = { id: string; name: string; onet_title: string; route: string; subjects: string[]; riasec: number[] };
export const CAREERS = careers as Career[];
// Our own rule, not an O*NET one: a profile this flat does not point anywhere yet.
export const FLAT_RANGE = 6;

export type Interests = { answered: number; total: number; complete: boolean; scores: Record<InterestType, number>; order: InterestType[]; clear: boolean };
export function scoreInterests(answers: unknown): Interests {
  const list = INTEREST_ITEMS.map((_, i) => {
    const value = Array.isArray(answers) ? answers[i] : undefined;
    return Number.isInteger(value) && value >= 0 && value <= 4 ? (value as number) : null;
  });
  const scores = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  list.forEach((value, i) => { scores[INTEREST_ITEMS[i].type] += value ?? 0; });
  const answered = list.filter((value) => value !== null).length;
  const complete = answered === INTEREST_ITEMS.length;
  const values = Object.values(scores);
  return {
    answered, total: INTEREST_ITEMS.length, complete, scores,
    order: [...TYPES].sort((a, b) => scores[b] - scores[a] || TYPES.indexOf(a) - TYPES.indexOf(b)),
    clear: complete && Math.max(...values) - Math.min(...values) >= FLAT_RANGE,
  };
}
export function correlation(a: number[], b: number[]): number | null {
  const mean = (v: number[]) => v.reduce((n, x) => n + x, 0) / v.length;
  const ma = mean(a), mb = mean(b);
  let ab = 0, aa = 0, bb = 0;
  a.forEach((x, i) => { ab += (x - ma) * (b[i] - mb); aa += (x - ma) ** 2; bb += (b[i] - mb) ** 2; });
  return aa && bb ? ab / Math.sqrt(aa * bb) : null;
}
export type Fit = "BEST" | "GREAT" | "GOOD" | "LOW" | null;
export const fitBand = (r: number | null): Fit => r === null ? null : r >= 0.729 ? "BEST" : r >= 0.608 ? "GREAT" : r >= 0 ? "GOOD" : "LOW";

export const displaySubject = (subject: string) => subject.replace("Mandarine", "Mandarin");
/** Careers a combination leads towards: it holds at least two of the career's linked subjects, or its only one. */
export const careersOpened = (subjects: string[]) => CAREERS.filter((c) => c.subjects.filter((s) => subjects.includes(s)).length >= Math.min(2, c.subjects.length));
const careersTouched = (subjects: string[]) => CAREERS.filter((c) => c.subjects.some((s) => subjects.includes(s)));

// Junior learning area each senior subject builds on. Null: most learners meet it for the first time.
const JUNIOR: Record<string, string | null> = {
  "Core Mathematics": "Mathematics", Biology: "Integrated Science", Chemistry: "Integrated Science", Physics: "Integrated Science", "General Science": "Integrated Science",
  Agriculture: "Agriculture and Nutrition", "Home Science": "Agriculture and Nutrition", "Marine & Fisheries": "Agriculture and Nutrition",
  "Computer Studies": "Pre-Technical Studies", Aviation: "Pre-Technical Studies", "Building & Construction": "Pre-Technical Studies", Electricity: "Pre-Technical Studies", "Metal Work": "Pre-Technical Studies", "Wood Work": "Pre-Technical Studies", "Power Mechanics": "Pre-Technical Studies", "Business Studies": "Pre-Technical Studies",
  Geography: "Social Studies", "History & Citizenship": "Social Studies",
  "Christian Religious Education": "Religious Education", "Islamic Religious Education": "Religious Education", "Hindu Religious Education": "Religious Education",
  "Literature in English": "English", "Fasihi ya Kiswahili": "Kiswahili",
  "Fine Arts": "Creative Arts and Sports", "Music & Dance": "Creative Arts and Sports", "Theatre & Film": "Creative Arts and Sports", "Media Technology": "Creative Arts and Sports", "Sports & Recreation": "Creative Arts and Sports",
  French: null, German: null, Arabic: null, "Mandarin Chinese": null, "Indigenous Language": null, "Kenya Sign Language": null,
};
export const juniorArea = (subject: string) => JUNIOR[displaySubject(subject)] ?? null;
export const mappedSubjects = () => Object.keys(JUNIOR);

// KNEC's published eight points; a percentage is placed on the same scale.
const POINTS: Record<string, number> = { EE1: 8, EE2: 7, ME1: 6, ME2: 5, AE1: 4, AE2: 3, BE1: 2, BE2: 1, EE: 7.5, ME: 5.5, AE: 3.5, BE: 1.5 };
export function resultPoints(entry?: Pick<KjseaResultEntryDto, "percentage" | "performance_level">) {
  if (!entry) return null;
  if (entry.performance_level) return POINTS[entry.performance_level] ?? null;
  const p = entry.percentage;
  return typeof p !== "number" ? null : p >= 90 ? 8 : p >= 75 ? 7 : p >= 58 ? 6 : p >= 41 ? 5 : p >= 31 ? 4 : p >= 21 ? 3 : p >= 11 ? 2 : 1;
}
const ALIASES: Record<string, string[]> = {
  "Creative Arts and Sports": ["creativearts", "creativeartssports"], "Pre-Technical Studies": ["pretechnical"], "Agriculture and Nutrition": ["agriculturenutrition", "agriculture"],
  Mathematics: ["maths", "math"], "Religious Education": ["cre", "ire", "hre", "christianreligiouseducation", "islamicreligiouseducation", "hindureligiouseducation"],
};
export function foundation(subjects: string[], results: KjseaResultEntryDto[]) {
  const parts = subjects.map((subject) => {
    const area = juniorArea(subject), names = area ? [normalized(area), ...(ALIASES[area] ?? [])] : [];
    const entry = results.find((r) => names.includes(normalized(r.subject)) || normalized(r.subject) === normalized(displaySubject(subject)));
    return { subject: displaySubject(subject), area, level: entry?.performance_level ?? (typeof entry?.percentage === "number" ? `${entry.percentage}%` : null), points: resultPoints(entry) };
  });
  const known = [...new Map(parts.filter((p) => p.points !== null).map((p) => [p.area ?? p.subject, p.points!])).values()];
  const points = known.length ? known.reduce((n, p) => n + p, 0) / known.length : null;
  return { parts, points, band: points === null ? null : points >= 7 ? "EXCEEDING" : points >= 5 ? "MEETING" : points >= 3 ? "APPROACHING" : "BELOW" };
}

export type CombinationRow = { id: string; code: string; pathway: string; track: string; subjects: string[]; verified_at?: Date | null };
export function buildGuide(rows: CombinationRow[], results: KjseaResultEntryDto[], answers: unknown, careerIds: string[]) {
  const interests = scoreInterests(answers), vector = TYPES.map((t) => interests.scores[t]);
  const careerRows = CAREERS.map((career) => {
    const r = interests.clear ? correlation(vector, career.riasec) : null;
    return { id: career.id, name: career.name, route: career.route, subjects: career.subjects, fit: fitBand(r), r };
  }).sort((a, b) => (b.r ?? -2) - (a.r ?? -2) || a.name.localeCompare(b.name));
  const goals = CAREERS.filter((career) => careerIds.includes(career.id));
  const closeness = new Map(careerRows.map((c) => [c.id, c.r]));
  const combinations = rows.map((row) => {
    const subjects = row.subjects.map(displaySubject), base = foundation(subjects, results);
    // A set that leads to no listed career is judged on every career that shares a subject, not on its luckiest three.
    const opened = careersOpened(subjects), leads = (opened.length ? opened : careersTouched(subjects))
      .sort((a, b) => Number(careerIds.includes(b.id)) - Number(careerIds.includes(a.id)) || (closeness.get(b.id) ?? 0) - (closeness.get(a.id) ?? 0));
    const top = leads.map((c) => closeness.get(c.id)).filter((x): x is number => typeof x === "number").sort((a, b) => b - a).slice(0, opened.length ? 3 : undefined);
    const doors = opened.filter((c) => (closeness.get(c.id) ?? -1) >= 0.608).length;
    const r = top.length ? top.reduce((n, x) => n + x, 0) / top.length : null;
    const linked = goals.map((g) => ({ name: g.name, hits: g.subjects.filter((s) => subjects.includes(s)).length, of: Math.min(3, g.subjects.length) }));
    const goal = linked.length ? linked.reduce((n, g) => n + Math.min(1, g.hits / g.of), 0) / linked.length : null;
    // Equal weight to each part the learner has filled in, plus a little for sets that keep more matching
    // careers open. This only sorts the list; it is never shown as a score.
    const signals = [r === null ? null : Math.max(0, r), base.points === null ? null : base.points / 8, goal].filter((x): x is number => x !== null);
    return {
      code: row.code, pathway: row.pathway, track: row.track, subjects, r, fit: fitBand(r), foundation: base, goals: linked, opens: opened.length ? leads.slice(0, 6).map((c) => c.name) : [],
      portal_copy: Boolean(row.verified_at), sort: signals.length ? signals.reduce((n, x) => n + x, 0) / signals.length + Math.min(doors, 5) * 0.03 : 0,
    };
  }).sort((a, b) => b.sort - a.sort || a.code.localeCompare(b.code));
  const any = interests.clear || results.length > 0 || goals.length > 0;
  // Three different starting points, not three versions of one answer. We do not guess a learner's faith, so
  // religious subjects are suggested only when a chosen career links to them. They stay in the full list.
  const suggested: typeof combinations = [];
  if (any) for (const c of combinations) {
    const faith = c.subjects.find((x) => x.endsWith("Religious Education"));
    if (faith && !goals.some((g) => g.subjects.includes(faith))) continue;
    if (suggested.every((s) => s.subjects.filter((x) => c.subjects.includes(x)).length < 2)) suggested.push(c);
    if (suggested.length === 3) break;
  }
  const pathways = [...new Set(rows.map((r) => r.pathway))].map((name) => {
    const own = combinations.filter((c) => c.pathway === name), best = own.reduce<number | null>((n, c) => c.r !== null && (n === null || c.r > n) ? c.r : n, null);
    return { name, combinations: own.length, tracks: [...new Set(own.map((c) => c.track))], fit: fitBand(best), best: own[0]?.sort ?? 0 };
  }).sort((a, b) => b.best - a.best);
  return { interests, careers: careerRows, combinations, suggested: suggested.map((c) => c.code), pathways };
}
/** What the learner's screen needs. Learners often use mobile data, so working values stay on the server. */
export function guideView<T extends ReturnType<typeof buildGuide>>(guide: T) {
  return {
    ...guide,
    careers: guide.careers.map(({ id, name, route, subjects, fit }) => ({ id, name, route, subjects, fit })),
    combinations: guide.combinations.map((c) => ({ code: c.code, pathway: c.pathway, track: c.track, subjects: c.subjects, fit: c.fit, opens: c.opens, band: c.foundation.band,
      built_on: [...new Set(c.foundation.parts.filter((p) => p.level).map((p) => `${p.area ?? p.subject} ${p.level}`))], new_subjects: c.foundation.parts.filter((p) => !p.area && !p.level).map((p) => p.subject) })),
  };
}

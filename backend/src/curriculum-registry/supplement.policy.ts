import { GUIDANCE_FIELDS, SCOPE_FIELD } from "./alignment.policy";
import { bare, likeness, outcomeKey, pairs, readCsv } from "./design-pack";

/**
 * The supplementary import format: one line per field, UTF-8 CSV.
 * Headings and outcome lists correct what was misread; every other field adds guidance.
 */
export const SUPPLEMENT_COLUMNS = ["level", "subject", "version", "number", "sub_strand", "record", "field", "text", "source", "url", "pages", "origin", "replace", "settles", "note"] as const;
const REQUIRED = ["level", "subject", "field", "text", "source", "pages", "origin"] as const;
export const HEADINGS = ["strand", "subStrand"] as const;
/** The complete list as the source prints it, one outcome per line. */
export const OUTCOMES = "outcomes";
/** Everyday names for the stored fields. */
const NAMES: Record<string, string> = {
  core_competencies: "coreCompetencies", values: "values", pertinent_issues: "pertinentIssues", learning_experiences: "learningExperiences",
  inquiry_questions: "inquiryQuestions", assessment_rubric: "assessmentRubric", assessment_methods: "assessmentGuidance", assessment_scope: SCOPE_FIELD,
  learning_resources: "suggestedResources", cross_curricular: "crossCurricular", lesson_allocation: "lessonAllocation",
  practical_activities: "practicalActivities", community_service: "communityService", support_activities: "supportActivities",
  inclusive_guidance: "inclusiveGuidance", key_content: "keyContent", strand: "strand", sub_strand_title: "subStrand", outcomes: OUTCOMES,
};
export const SUPPLEMENT_FIELDS = Object.keys(NAMES);

export interface SupplementEntry {
  line: number; level: string; subject: string; version: string | null; number: string | null; title: string; record: string | null;
  fields: Record<string, { text: string; replace: boolean }>; outcomes: string[] | null;
  source: string; url: string | null; pages: string; origin: "KICD" | "ORGANISATION"; settles: string[]; note: string | null;
}

/** Lines about the same sub-strand and source become one entry. A faulty line is reported and left out. */
export function supplementEntries(csv: string): { entries: SupplementEntry[]; faults: string[] } {
  const entries = new Map<string, SupplementEntry>(), faults: string[] = [];
  readCsv(csv).forEach((raw, i) => {
    const line = i + 2, r = Object.fromEntries(SUPPLEMENT_COLUMNS.map((c) => [c, (raw[c] ?? "").trim()])) as Record<(typeof SUPPLEMENT_COLUMNS)[number], string>;
    const fault = (text: string) => void faults.push(`Line ${line}: ${text}`);
    const absent = REQUIRED.filter((c) => !r[c]);
    if (absent.length) return fault(`${absent.join(", ")} missing.`);
    if (!/^(PP[12]|G([1-9]|1[0-2])|DTE)$/.test(r.level)) return fault(`unknown level "${r.level}".`);
    const field = NAMES[r.field] ?? ([...GUIDANCE_FIELDS, ...HEADINGS] as string[]).find((f) => f === r.field);
    if (!field) return fault(`unknown field "${r.field}".`);
    if (!r.record && !r.number && !r.sub_strand) return fault("name the sub-strand by number, title or record.");
    if (r.text.length > 20_000) return fault("the text is longer than 20,000 characters.");
    if (r.url && !/^https:\/\//.test(r.url)) return fault("the address must start with https://.");
    if (r.origin !== "KICD" && r.origin !== "ORGANISATION") return fault(`origin "${r.origin}" has no recorded permission. Only KICD's own documents and this organisation's material can be added.`);
    const key = JSON.stringify([r.level, r.subject, r.version, r.number, r.sub_strand, r.record, r.source, r.url, r.pages, r.origin]);
    const e = entries.get(key) ?? {
      line, level: r.level, subject: r.subject, version: r.version || null, number: r.number || null, title: r.sub_strand, record: r.record || null,
      fields: {}, outcomes: null, source: r.source, url: r.url || null, pages: r.pages, origin: r.origin, settles: [], note: null,
    } satisfies SupplementEntry;
    if (field === OUTCOMES) {
      const list = r.text.split(/\r?\n/).map((x) => x.replace(/^\s*(?:\(?[a-z]\)|[•●▪-])\s+/i, "").trim()).filter(Boolean);
      if (e.outcomes) return fault("the outcomes are listed twice.");
      if (list.some((x) => x.length < 8 || x.length > 500)) return fault("an outcome is too short or too long.");
      if (new Set(list.map(outcomeKey)).size !== list.length) return fault("the list repeats an outcome.");
      e.outcomes = list;
    } else {
      if (e.fields[field]) return fault(`${r.field} is given twice.`);
      e.fields[field] = { text: r.text, replace: /^(yes|true|1)$/i.test(r.replace) };
    }
    if (r.settles) e.settles = [...new Set([...e.settles, ...r.settles.split(/[|\n]/).map((x) => x.trim()).filter(Boolean)])];
    if (r.note) e.note = r.note;
    entries.set(key, e);
  });
  return { entries: [...entries.values()], faults };
}

export interface KnownSubStrand { id: string; edition: string; number: string | null; name: string }
export const bareNumber = (n: string | null) => (n ?? "").replace(/\.0$|\.$/g, "");
const overlap = (a: string, b: string) => { const x = bare(a), y = bare(b); return x && y ? (x.includes(y) || y.includes(x) ? 1 : likeness({ t: x, p: pairs(x) }, { t: y, p: pairs(y) })) : 0; };
/** The same sub-strand in two copies: the titles agree, and so do the numbers where both copies print one. */
export const sameSubStrand = (a: Pick<KnownSubStrand, "number" | "name">, b: Pick<KnownSubStrand, "number" | "name">) =>
  a.number && b.number ? bareNumber(a.number) === bareNumber(b.number) && overlap(a.name, b.name) >= 0.5 : overlap(a.name, b.name) >= 0.7;
/** Never guesses: the number and the title must agree, and exactly one sub-strand may fit. */
export function findSubStrand<T extends KnownSubStrand>(all: T[], e: Pick<SupplementEntry, "record" | "number" | "title">): T | "NOT_FOUND" | "AMBIGUOUS" | "TITLE_DIFFERS" {
  if (e.record) return all.find((s) => s.id === e.record) ?? "NOT_FOUND";
  const numbered = e.number ? all.filter((s) => bareNumber(s.number) === bareNumber(e.number)) : all;
  const titled = e.title ? numbered.filter((s) => overlap(s.name, e.title) >= 0.7) : numbered;
  if (titled.length === 1) return titled[0];
  if (titled.length > 1) return "AMBIGUOUS";
  return e.number && numbered.length ? "TITLE_DIFFERS" : "NOT_FOUND";
}

export interface OutcomeChanges { kept: number; reworded: { id: string; from: string; to: string }[]; added: string[]; surplus: { id: string; text: string }[] }
/** Compares a printed list with the imported one, so that an outcome already present is never added again. */
export function compareOutcomes(current: { id: string; text: string }[], printed: string[]): OutcomeChanges {
  const left = new Map(current.map((c) => [c.id, c.text])), added: string[] = [], reworded: OutcomeChanges["reworded"] = [];
  let kept = 0;
  const waiting = printed.filter((p) => {
    const same = [...left].find(([, t]) => outcomeKey(t) === outcomeKey(p));
    if (!same) return true;
    left.delete(same[0]); kept++;
    return false;
  });
  const scored = waiting.flatMap((p) => [...left].map(([id, text]) => {
    const a = outcomeKey(p), b = outcomeKey(text), part = a.length > 12 && b.length > 12 && (a.includes(b) || b.includes(a));
    return { p, id, text, score: Math.max(likeness({ t: a, p: pairs(a) }, { t: b, p: pairs(b) }), part ? 0.6 : 0) };
  })).filter((x) => x.score >= 0.55).sort((a, b) => b.score - a.score);
  const settled = new Set<string>();
  for (const s of scored) if (!settled.has(s.p) && left.has(s.id)) { settled.add(s.p); left.delete(s.id); reworded.push({ id: s.id, from: s.text, to: s.p }); }
  for (const p of waiting) if (!settled.has(p)) added.push(p);
  return { kept, reworded, added, surplus: [...left].map(([id, text]) => ({ id, text })) };
}

/** Which reading problems an entry settles. A heading is settled only by a heading, a list only by the full list. */
export const settledProblems = (problems: string[], e: Pick<SupplementEntry, "fields" | "outcomes">) =>
  problems.filter((p) => (/heading|no number|does not belong/i.test(p) && !/second list/i.test(p) ? !!e.fields.strand && !!e.fields.subStrand : !!e.outcomes));

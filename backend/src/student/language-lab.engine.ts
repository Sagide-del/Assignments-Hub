import { subjectKey } from "./student-scope.policy";

/**
 * The Language Lab activity engine. Pure rules, no database: what an activity may contain, what a
 * learner is shown before finishing, and how answers are marked. Closed answers are marked exactly.
 * Writing is checked at once for what a rule can see: length, the words asked for, and sentences.
 * Nothing a learner writes leaves this server. Speaking and signing are checked by the learner,
 * because nothing here listens to or watches a performance.
 */
export const SKILLS = ["READING", "VOCABULARY", "GRAMMAR", "WRITING", "LISTENING", "SPEAKING", "SIGNING", "LITERATURE"] as const;
export type Skill = (typeof SKILLS)[number];

/** Language subjects by key. The curriculum decides which of them a grade has; this only names their language. */
export const LANGUAGE_SUBJECTS: Record<string, { tag: string | null; name: string | null; everyone?: boolean }> = {
  english: { tag: "en-GB", name: "English", everyone: true },
  kiswahili: { tag: "sw-KE", name: "Kiswahili", everyone: true },
  literatureinenglish: { tag: "en-GB", name: "English" },
  fasihiyakiswahili: { tag: "sw-KE", name: "Kiswahili" },
  french: { tag: "fr-FR", name: "French" },
  german: { tag: "de-DE", name: "German" },
  arabic: { tag: "ar", name: "Arabic" },
  mandarin: { tag: "zh-CN", name: "Mandarin" },
  // Each activity names its own language, for example Dholuo.
  indigenouslanguages: { tag: null, name: null },
  kenyansignlanguage: { tag: null, name: "Kenyan Sign Language" },
};
export const isLanguageSubject = (subject: unknown) => typeof subject === "string" && Object.prototype.hasOwnProperty.call(LANGUAGE_SUBJECTS, subjectKey(subject));

interface Base { id: string; prompt: string; hint?: string }
export type Item =
  | (Base & { type: "CHOICE"; options: string[]; answer: number; explanation: string })
  | (Base & { type: "GAP"; accepted: string[]; explanation: string })
  | (Base & { type: "ORDER"; parts: string[]; also?: string[][]; explanation: string })
  | (Base & { type: "MATCH"; pairs: [string, string][]; explanation: string })
  | (Base & { type: "WRITE"; words?: number; lines?: number; include?: string[]; model?: string; checklist: string[] })
  | (Base & { type: "SPEAK" | "SIGN"; checklist: string[] });
export interface Body {
  /** For subjects that cover several languages. */
  languageName?: string; languageTag?: string;
  instructions: string;
  passage?: { title?: string; text: string; source?: string };
  /** Read aloud by the learner's own device when it has a voice for the language; always readable as text. */
  listening?: { text: string };
  /** For signing: a video with a written description. */
  video?: { url: string; description: string };
  items: Item[];
  next: string;
}
export type Answers = Record<string, unknown>;
const CLOSED = ["CHOICE", "GAP", "ORDER", "MATCH"];
/** Has one right answer. */
export const isClosed = (item: { type: string }) => CLOSED.includes(item.type);

const text = (v: unknown, max: number, min = 1): v is string => typeof v === "string" && v.trim().length >= min && v.length <= max;
const texts = (v: unknown, min: number, max: number, length = 300): v is string[] => Array.isArray(v) && v.length >= min && v.length <= max && v.every((x) => text(x, length));
const only = (o: object, allowed: string[]) => Object.keys(o).filter((k) => !allowed.includes(k));

/** Everything wrong with an activity, in words its writer can act on. An empty list means it can be saved. */
export function problems(grade: number, subject: string, skill: string, body: unknown): string[] {
  const out: string[] = [], b = body as Body, add = (bad: boolean, why: string) => { if (bad) out.push(why); };
  if (!b || typeof b !== "object" || Array.isArray(b)) return ["The activity has no content."];
  const extra = only(b, ["languageName", "languageTag", "instructions", "passage", "listening", "video", "items", "next"]);
  add(extra.length > 0, `Unknown part: ${extra.join(", ")}.`);
  // Shorter for younger learners.
  const [passage, items] = grade <= 3 ? [600, 6] : grade <= 6 ? [2500, 10] : [8000, 20];
  add(!isLanguageSubject(subject), "This is not a language subject.");
  add(!SKILLS.includes(skill as Skill), "Choose a skill.");
  add(!text(b.instructions, 600, 5), "Write clear instructions.");
  add(!text(b.next, 400, 5), "Write the next step.");
  const known = LANGUAGE_SUBJECTS[subjectKey(subject)];
  add(!!known && !known.name && !text(b.languageName, 60), "Name the language, for example Dholuo.");
  add(b.languageName !== undefined && !text(b.languageName, 60), "The language name is not valid.");
  add(b.languageTag !== undefined && !/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(String(b.languageTag)), "The language code is not valid.");
  if (b.passage) {
    add(!text(b.passage.text, passage), `The passage must have 1 to ${passage} characters for this grade.`);
    add(b.passage.title !== undefined && !text(b.passage.title, 160), "The passage title is not valid.");
    add(b.passage.source !== undefined && !text(b.passage.source, 300), "The passage source is not valid.");
  }
  if (b.listening) add(!text(b.listening.text, passage), "Write the words to listen to.");
  if (b.video) {
    add(!/^https:\/\/[^\s"'<>]{4,500}$/.test(String(b.video.url)), "The video needs a secure (https) address.");
    add(!text(b.video.description, 1500, 10), "Describe the video in words.");
  }
  add(skill === "LISTENING" && !b.listening, "A listening activity needs words to listen to.");
  add(skill === "SIGNING" && !b.video, "A signing activity needs a video of the signs.");
  add(skill === "READING" && !b.passage, "A reading activity needs a passage.");
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > items) return [...out, `Give 1 to ${items} questions for this grade.`];
  const ids = new Set<string>();
  b.items.forEach((q, i) => {
    const at = (why: string) => `Question ${i + 1}: ${why}`, bad = (x: boolean, why: string) => add(x, at(why));
    if (!q || typeof q !== "object") return out.push(at("it is empty."));
    bad(!/^[a-z0-9-]{1,40}$/.test(String(q.id)) || ids.has(q.id), "its id is missing or repeated."); ids.add(q.id);
    bad(!text(q.prompt, 1000), "write the question.");
    bad(q.hint !== undefined && !text(q.hint, 400), "the hint is not valid.");
    if (isClosed(q)) bad(!text((q as { explanation?: string }).explanation, 800, 5), "explain the answer.");
    if (q.type === "CHOICE") {
      if (!texts(q.options, 2, 6)) return out.push(at("give 2 to 6 choices."));
      // Capitals count here: a punctuation question may differ in nothing else.
      bad(new Set(q.options.map((o) => o.normalize("NFC").trim().replace(/\s+/g, " "))).size !== q.options.length, "two choices are the same.");
      bad(!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length, "mark the correct choice.");
    } else if (q.type === "GAP") bad(!texts(q.accepted, 1, 12, 200), "give the accepted answers.");
    else if (q.type === "ORDER") {
      if (!texts(q.parts, 3, 16, 120)) return out.push(at("give 3 to 16 parts in the correct order."));
      bad(new Set(q.parts.map(plain)).size < 2, "the parts must differ.");
      bad(q.also !== undefined && (!Array.isArray(q.also) || q.also.length > 6 || q.also.some((o) => !texts(o, 3, 16, 120) || [...o].sort().join("\n") !== [...q.parts].sort().join("\n"))), "other correct orders must use the same parts.");
    } else if (q.type === "MATCH") {
      if (!Array.isArray(q.pairs) || q.pairs.length < 2 || q.pairs.length > 8 || q.pairs.some((p) => !texts(p, 2, 2, 200))) return out.push(at("give 2 to 8 pairs."));
      bad([0, 1].some((side) => new Set(q.pairs.map((p) => plain(p[side]))).size !== q.pairs.length), "each side of the pairs must be different.");
    } else if (q.type === "WRITE") {
      bad(grade <= 3, "Grades 1 to 3 write on paper, so typed writing is not used.");
      bad(!texts(q.checklist, 1, 8), "give a checklist.");
      bad(q.words !== undefined && (!Number.isInteger(q.words) || q.words < 1 || q.words > 600), "the number of words is not valid.");
      bad(q.lines !== undefined && (!Number.isInteger(q.lines) || q.lines < 1 || q.lines > 30), "the number of lines is not valid.");
      bad(q.include !== undefined && !texts(q.include, 1, 8, 60), "the words to use are not valid.");
      bad(q.model !== undefined && !text(q.model, 4000), "the example answer is not valid.");
      if (q.model && !out.length) { const m = checkWriting(q, q.model, subject); bad(!m.correct, `the example answer does not pass its own checks: ${m.explanation}`); }
    } else if (q.type === "SPEAK" || q.type === "SIGN") bad(!texts(q.checklist, 1, 8), "give a checklist.");
    else out.push(at("its type is not known."));
  });
  return out;
}

const plain = (s: string) => s.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase();
/** Same answer apart from capitals, spacing, a closing full stop, apostrophe shape and Arabic vowel marks. */
export const same = (s: string) => plain(s).replace(/[’‘ʼ`]/g, "'").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[.!?。！？؟]+$/u, "").trim();
const unaccented = (s: string) => same(s).normalize("NFD").replace(/\p{M}/gu, "").replace(/ß/g, "ss");

/** A fixed, mixed order for each question, never the correct one. */
export function mixed<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + i;
    const j = (h >>> 0) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  while (out.length > 1 && new Set(out.map(String)).size > 1 && out.every((x, i) => String(x) === String(items[i]))) out.push(out.shift()!);
  return out;
}

/** What a learner receives: no answer, accepted answer, order, pair or explanation. */
export function forLearner(body: Body) {
  return {
    languageName: body.languageName, languageTag: body.languageTag, instructions: body.instructions, passage: body.passage, listening: body.listening, video: body.video,
    items: body.items.map((q) => {
      const base = { id: q.id, type: q.type, prompt: q.prompt, hint: q.hint };
      if (q.type === "CHOICE") return { ...base, options: q.options };
      if (q.type === "ORDER") return { ...base, parts: mixed(q.parts, q.id + q.prompt) };
      if (q.type === "MATCH") return { ...base, left: q.pairs.map((p) => p[0]), right: mixed(q.pairs.map((p) => p[1]), q.id + q.prompt) };
      if (q.type === "WRITE") return { ...base, words: q.words, lines: q.lines, include: q.include, checklist: q.checklist };
      if (q.type === "SPEAK" || q.type === "SIGN") return { ...base, checklist: q.checklist };
      return base;
    }),
  };
}

/** Keeps only answers that fit this activity's questions, within size limits. */
export function cleanAnswers(body: Body, raw: unknown): Answers {
  const given = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Answers) : {}, out: Answers = {};
  const checks = (v: unknown, n: number) => (Array.isArray(v) ? v.filter((x) => Number.isInteger(x) && x >= 0 && x < n) : []);
  for (const q of body.items) {
    if (!Object.prototype.hasOwnProperty.call(given, q.id)) continue;
    const v = given[q.id] as any;
    if (q.type === "CHOICE") { if (Number.isInteger(v) && v >= 0 && v < q.options.length) out[q.id] = v; }
    else if (q.type === "GAP") { if (typeof v === "string") out[q.id] = v.slice(0, 200); }
    else if (q.type === "ORDER") { if (Array.isArray(v) && v.length <= q.parts.length && v.every((x) => q.parts.includes(x))) out[q.id] = v; }
    else if (q.type === "MATCH") { if (Array.isArray(v) && v.length === q.pairs.length && v.every((x) => x === null || q.pairs.some((p) => p[1] === x))) out[q.id] = v; }
    else if (v && typeof v === "object") out[q.id] = { ...(q.type === "WRITE" ? { text: typeof v.text === "string" ? v.text.slice(0, 6000) : "" } : { done: v.done === true }), checks: [...new Set(checks(v.checks, q.checklist.length))] };
  }
  return out;
}
/** Numbers of the questions still to answer. */
export function unanswered(body: Body, answers: Answers): number[] {
  return body.items.flatMap((q, i) => {
    const v = answers[q.id] as any;
    const done = q.type === "CHOICE" ? v !== undefined : q.type === "GAP" ? !!v?.trim() : q.type === "ORDER" ? v?.length === q.parts.length
      : q.type === "MATCH" ? !!v && v.every((x: unknown) => x !== null) : q.type === "WRITE" ? !!v?.text?.trim() : v?.done === true;
    return done ? [] : [i + 1];
  });
}

export interface ItemResult { correct: boolean; points: number; max: number; answer: string; explanation: string; note?: string }
/** Words, or characters where a language is written without spaces. */
export const writtenLength = (s: string) => (s.match(/\p{Script=Han}/gu)?.length ?? 0) + (s.replace(/\p{Script=Han}/gu, " ").match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’-]*/gu)?.length ?? 0);
/** One point for each thing asked for that is there. It says what was looked at, and never claims to judge meaning or grammar. */
export function checkWriting(q: Extract<Item, { type: "WRITE" }>, written: string, subject = ""): ItemResult {
  const least = q.words ? Math.max(1, Math.round(q.words * 0.6)) : 3, long = writtenLength(written), unit = subjectKey(subject) === "mandarin" || /\p{Script=Han}/u.test(q.model ?? written) ? "characters" : "words";
  const plainText = same(written), has = (w: string) => { const at = same(w); return at.length > 0 && (/\p{Script=Han}|\p{Script=Arabic}/u.test(at) ? plainText.includes(at) : new RegExp(`(?<![\\p{L}\\p{N}])${at.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "u").test(plainText)); };
  const lines = written.trim(), latin = /^["'“‘«(¿¡\s]*\p{Script=Latin}/u.test(lines);
  const checks: [boolean, string, string][] = [
    [long >= least, `long enough (${long} ${unit})`, `write at least ${least} ${unit}; you have ${long}`],
    ...(q.include ?? []).map((w): [boolean, string, string] => [has(w), `uses “${w}”`, `use “${w}”`]),
    [/[.!?。！？؟…]["'”’»)]*$/u.test(lines) && (!latin || /^["'“‘«(¿¡\s]*\p{Lu}/u.test(lines)), "starts and ends like a sentence", latin ? "start with a capital letter and end with a full stop" : "end your last sentence with a full stop"],
  ];
  const ok = checks.filter((c) => c[0]), left = checks.filter((c) => !c[0]);
  return result(ok.length, checks.length, q.model ?? "", [ok.length ? `Good: ${ok.map((c) => c[1]).join("; ")}.` : "", left.length ? `To improve: ${left.map((c) => c[2]).join("; ")}.` : "", q.model ? "Compare your meaning and grammar with the example." : "Read it again to check your meaning and grammar."].filter(Boolean).join(" "));
}
/** Marks everything a rule can mark. Speaking and signing are left out of the score. */
export function mark(body: Body, answers: Answers) {
  const items: Record<string, ItemResult> = {};
  for (const q of body.items) {
    const v = answers[q.id] as any;
    if (q.type === "CHOICE") items[q.id] = result(v === q.answer ? 1 : 0, 1, q.options[q.answer], q.explanation);
    if (q.type === "GAP") {
      const given = typeof v === "string" ? v : "", ok = q.accepted.some((a) => same(a) === same(given));
      const near = !ok && !!given.trim() && q.accepted.some((a) => unaccented(a) === unaccented(given));
      items[q.id] = { ...result(ok ? 1 : 0, 1, q.accepted[0], q.explanation), ...(near ? { note: "Almost: check the accents or special letters." } : {}) };
    }
    if (q.type === "ORDER") {
      const ok = [q.parts, ...(q.also ?? [])].some((o) => Array.isArray(v) && v.length === o.length && o.every((x, i) => same(x) === same(v[i])));
      items[q.id] = result(ok ? 1 : 0, 1, q.parts.join(" "), q.explanation);
    }
    if (q.type === "MATCH") items[q.id] = result(q.pairs.filter((p, i) => Array.isArray(v) && v[i] === p[1]).length, q.pairs.length, q.pairs.map((p) => p.join(" – ")).join("; "), q.explanation);
    if (q.type === "WRITE") items[q.id] = checkWriting(q, typeof v?.text === "string" ? v.text : "");
  }
  const all = Object.values(items), sum = (k: "points" | "max") => all.reduce((n, r) => n + r[k], 0);
  return { items, score: sum("points"), max: sum("max") };
}
const result = (points: number, max: number, answer: string, explanation: string): ItemResult => ({ correct: points === max, points, max, answer, explanation });

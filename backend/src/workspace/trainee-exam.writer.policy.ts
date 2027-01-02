import { Answer, ExamQuestion, LEVELS, fits, mix, readQuestion, share } from "./trainee-exam.policy";

/** Rules for examination questions written by AI. No database and no network. */
export const EXAM_JOB = "TRAINEE_EXAM_QUESTIONS";
/** US dollars a calendar month. The AI router refuses any request that could go over it. TRAINEE_EXAM_MONTHLY_USD changes it; 0 stops the writer. */
export const examLimit = () => {
  const raw = process.env.TRAINEE_EXAM_MONTHLY_USD?.trim(), n = Number(raw);
  return raw && Number.isFinite(n) && n >= 0 ? n : 5;
};
export const examBudget = (now = new Date()) => `trainee-exam:${now.toISOString().slice(0, 7)}`;
export const EXAM_WRITER_TOKENS = 6000, EXAM_SOLVER_TOKENS = 1200;
/** A topic has enough when it has this many questions the computer can mark. */
export const ENOUGH = 4;
/** A full paper has 24 marked questions, so a subject is published with at least that many. */
export const FULL_PAPER = 24;

/** "2.4 Learners with autism. (2 hours )" is shown as "Learners with autism". */
export const tidyTopic = (name: string) => {
  const s = name.replace(/^[\d.\s]+/, "").replace(/\(?\s*\d+\s*(?:hours?|hrs?|lessons?)\s*\)?[\s.]*$/i, "").replace(/\s*-\s+/g, ": ").replace(/\s+/g, " ").replace(/[\s.:,(]+$/, "").trim();
  return (s.charAt(0).toUpperCase() + s.slice(1)).slice(0, 200) || name.trim().slice(0, 200);
};
export const topicKey = (name: string) => tidyTopic(name).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** "Inclusive Education" gives IE. Codes only need to differ within one subject. */
export const codePrefix = (subject: string) => {
  const words = subject.toUpperCase().replace(/[^A-Z\s]/g, " ").split(/\s+/).filter((w) => w && !["AND", "OF", "THE", "IN", "FOR", "TO"].includes(w));
  return (words.length > 1 ? words.map((w) => w[0]).join("") : (words[0] ?? "")).slice(0, 4).padEnd(2, "X");
};

export function examWriterPrompt(subject: string, topic: string, curriculum: string, taken: string[], wrong?: string) {
  return `Write original practice examination questions for a Kenyan Diploma in Teacher Education trainee. Subject: ${JSON.stringify(subject)}. Topic: ${JSON.stringify(topic)}. Test only the learning outcomes given at the end.
The purpose is to test whether the trainee can think and act as a teacher, not only recall words. Write 7 questions:
1 REMEMBER, 1 UNDERSTAND, 2 APPLY, 1 ANALYZE, 1 EVALUATE, and 1 CREATE which is the only WRITTEN one.
APPLY, ANALYZE, EVALUATE and CREATE each need a "case": 2 to 4 sentences about a real situation in a Kenyan classroom or college, with the details needed to decide. Each case is different. All people are invented.
Return only JSON {"questions":[...]}. Every question has "level", "kind", "text", "why" (one or two sentences: the idea to remember) and, where needed, "case". Kinds:
{"kind":"ONE","options":[{"text":"...","right":true,"note":"why it is right"},{"text":"...","right":false,"note":"why it is wrong"}]} with 4 options and exactly one right
{"kind":"MANY","options":[...]} with 5 options and 2 or 3 right
{"kind":"MATCH","pairs":[["left","its match"],...]} with 3 or 4 pairs, each side different
{"kind":"ORDER","steps":["first","second",...]} with 4 or 5 steps that have only one sensible order
{"kind":"WRITTEN","points":["4 to 6 points that a strong answer covers"]}
Use ONE for at least four questions, and MANY, MATCH or ORDER for one or two.
Rules: one clear right answer that an experienced teacher educator would defend. Wrong options are mistakes trainees really make, believable, and about as long as the right one; the right one is never the longest by much. Never use "all of the above" or "none of the above". A question never gives away the answer to another. Use clear, simple English and respectful words about learners and disability. Use only facts you are sure of: leave out any law, date, figure or author you are not certain about. Never say it is from, or approved by, KNEC or KICD.
${taken.length ? `Already asked, so ask something different: ${JSON.stringify(taken.slice(0, 30).map((t) => t.slice(0, 160)))}.\n` : ""}${wrong ? `Your last attempt was refused: ${wrong} Put that right.\n` : ""}${curriculum}`;
}

const UNSAFE = /https?:|www\.|javascript:|\b(?:all|none) of the above\b/i, CLAIM = /\b(?:approved|endorsed|certified|set)\s+by\s+(?:the\s+)?(?:KICD|KNEC)\b|\b(?:KNEC|KICD)\s+(?:paper|exam)/i;
const same = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** The usable questions of an AI answer, and why the others are not. One bad question never loses the good ones. */
export function fromExamWriter(value: unknown, strand: string, topic: string, taken: string[]): { questions: ExamQuestion[]; problems: string[] } {
  const rows = (value as { questions?: unknown } | null)?.questions, questions: ExamQuestion[] = [], problems: string[] = [], used = new Set(taken.map(same));
  for (const [i, raw] of (Array.isArray(rows) ? rows.slice(0, 12) : []).entries()) {
    const r = (raw ?? {}) as Record<string, unknown>, q = readQuestion({ ...r, code: `NEW-${i + 1}`, strand, topic, case: r.case || undefined });
    const no = (why: string) => problems.push(`Question ${i + 1}: ${why}`);
    if (typeof q === "string") { no(q); continue; }
    const all = JSON.stringify(q);
    if (UNSAFE.test(all) || CLAIM.test(all)) { no("It has a link, \"all of the above\" or an official claim."); continue; }
    if (LEVELS.indexOf(q.level) >= 2 && !q.case && q.kind !== "MATCH" && q.kind !== "ORDER") { no("This thinking level needs a case."); continue; }
    if (q.kind === "ONE") {
      const right = q.options[q.key[0]].length, longest = Math.max(...q.options.filter((_, n) => n !== q.key[0]).map((o) => o.length));
      if (right > 40 && right > longest * 1.5) { no("The right choice is much longer than the others."); continue; }
    }
    // A case may share a short question, such as "What is the best action?", with another case.
    const name = same(`${q.case ?? ""} ${q.text}`);
    if (used.has(name)) { no("It has been asked before."); continue; }
    used.add(name); questions.push(q);
  }
  if (!questions.length && !problems.length) problems.push("There were no questions.");
  return { questions, problems };
}
export const textOf = (q: ExamQuestion) => `${q.case ? `${q.case} ` : ""}${q.text}`;
export const marked = (list: ExamQuestion[]) => list.filter((q) => q.kind !== "WRITTEN");

const letter = (i: number) => String.fromCharCode(65 + i);
/** Shuffled, so neither the checker nor a trainee can use the place of the right answer. */
export const shuffledAll = (list: ExamQuestion[], random: () => number) => list.map((q) => mix(q, random));
/** The questions without their answers, for a second request that must reach the same answers by itself. */
export function examSolverPrompt(subject: string, list: ExamQuestion[]) {
  return `You are checking practice questions for Kenyan teacher trainees in ${subject}. Answer every question yourself, carefully, as an experienced teacher educator. If a question is unclear, factually wrong, or another choice could be defended just as well, answer it with null.
Return only JSON {"answers":{"<id>": ["A"]}}. ONE: one letter. MANY: every right letter, and "choose" says how many. ORDER: all the letters in the right order. MATCH: one letter for each "left", in the order of "left".
${JSON.stringify(marked(list).map((q) => ({ id: q.code, kind: q.kind, case: q.case, text: q.text, left: q.left, ...(q.kind === "MANY" ? { choose: q.key.length } : {}), choices: Object.fromEntries(q.options.map((o, i) => [letter(i), o])) })))}`;
}
/** Keeps what the second request answered in full agreement. Written cases have no single answer, so they stay. */
export function agreedQuestions(list: ExamQuestion[], value: unknown): ExamQuestion[] {
  const given = ((value as { answers?: Record<string, unknown> } | null)?.answers ?? {}) as Record<string, unknown>;
  return list.filter((q) => {
    if (q.kind === "WRITTEN") return true;
    const raw = given[q.code], letters = typeof raw === "string" ? [raw] : Array.isArray(raw) ? raw : [];
    const a: Answer = { value: letters.map((x) => (typeof x === "string" && /^[A-Z]$/i.test(x.trim()) ? x.trim().toUpperCase().charCodeAt(0) - 65 : -1)) };
    return a.value!.length > 0 && fits(q, a) && share(q, a) === 1;
  });
}

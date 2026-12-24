import { DOCUMENTS } from "./document-writer.service";

/**
 * Checks that need no AI. PROBLEM is certain, such as a sum that is wrong. CHECK asks the reviewer to look.
 * Passing them proves nothing about teaching quality: a person still reads and approves every resource.
 */
export type QualityArea =
  | "CURRICULUM" | "ANSWER" | "MATHEMATICS" | "MARKS" | "DUPLICATE" | "AMBIGUOUS" | "DIFFICULTY" | "COMPETENCY" | "KENYAN_CONTEXT" | "LANGUAGE" | "AGE" | "CONTENT";
export interface Finding { area: QualityArea; severity: "PROBLEM" | "CHECK"; message: string }
export interface Trace { level: string; subject: string; outcomes: { id: string; strand: string; sub_strand: string; text: string | null }[] }
export interface QuestionRow {
  questionText: string; questionType: string; options?: unknown; correctAnswer?: string | null; explanation?: string | null; points: number;
  bloomLevel?: string | null; diagramUrl?: string | null; contentHtml?: string | null;
}
const problem = (area: QualityArea, message: string): Finding => ({ area, severity: "PROBLEM", message });
const check = (area: QualityArea, message: string): Finding => ({ area, severity: "CHECK", message });

/* ---- Arithmetic. Only plain sums are judged; anything with letters, powers or units inside is left to the reviewer. ---- */
const NUMBER = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?`;
const tidy = (s: string) => s.replace(/[−–]/g, "-").replace(/\\times|\*/g, "×").replace(/\\div/g, "÷").replace(/([\d)])\s*[xX]\s*(?=[\d(])/g, "$1 × ");
/** The value of a plain sum, or null when it is not one. */
export function evaluate(expression: string): number | null {
  const s = tidy(expression).trim();
  if (!s || new RegExp(`[^\\d.,+\\-×÷/()\\s]`).test(s)) return null;
  const parts = s.match(new RegExp(`${NUMBER}|[+\\-×÷/()]`, "g")) ?? [];
  if (parts.join("") !== s.replace(/\s+/g, "")) return null;
  let i = 0;
  const digits = (t?: string) => !!t && /^\d/.test(t), value = (t: string) => Number(t.replace(/,/g, ""));
  const atom = (): number => {
    if (parts[i] === "-") { i++; return -atom(); }
    if (parts[i] === "(") { i++; const v = sum(); if (parts[i++] !== ")") throw 0; return v; }
    if (!digits(parts[i])) throw 0;
    const whole = value(parts[i++]);
    // 2 1/3 is a mixed number.
    if (digits(parts[i]) && parts[i + 1] === "/" && digits(parts[i + 2])) { const v = whole + value(parts[i]) / value(parts[i + 2]); i += 3; return v; }
    if (digits(parts[i])) throw 0;
    // A written fraction holds together: 3/4 ÷ 1/8 is not 3/4 ÷ 1 ÷ 8.
    if (parts[i] === "/" && digits(parts[i + 1])) { const v = whole / value(parts[i + 1]); i += 2; return v; }
    return whole;
  };
  const product = (): number => { let v = atom(); while (["×", "÷", "/"].includes(parts[i])) { const o = parts[i++], r = atom(); v = o === "×" ? v * r : v / r; } return v; };
  const sum = (): number => { let v = product(); while (["+", "-"].includes(parts[i])) { const o = parts[i++], r = product(); v = o === "+" ? v + r : v - r; } return v; };
  try { const v = sum(); return i === parts.length && Number.isFinite(v) ? v : null; } catch { return null; }
}
/** Written to fewer decimal places counts as equal, as in 10 ÷ 3 = 3.33. */
function equal(a: number, b: number, written: string) {
  const places = /\.(\d+)\s*$/.exec(written.trim())?.[1].length ?? 0;
  return Math.abs(a - b) <= (places ? 0.5001 * 10 ** -places : 1e-9 * Math.max(1, Math.abs(a)));
}
/** Every plain "sum = result" in a text whose two sides differ. */
export function wrongSums(text: string): string[] {
  const wrong: string[] = [], side = String.raw`[\d.,+\-×÷/()\s]*\d[\d.,+\-×÷/()\s]*`;
  for (const line of tidy(text).split(/\n/).map((l) => l.replace(/^\s*\d+[.)]\s+/, ""))) for (const m of line.matchAll(new RegExp(`(${side})=(?=(${side}))`, "g"))) {
    const before = line.slice(0, m.index).trimEnd(), after = line.slice(m.index! + m[0].length + m[2].length);
    const left = m[1].trim().replace(/^[.,)]+\s*/, ""), right = m[2].trim().replace(/\s*\([^)]*$/, "").replace(/[.,(]+$/, "").trim();
    // Part of something longer: an unknown, a power, a function, a unit or a remainder.
    if (/^[+\-×÷/]/.test(left) || !/[+\-×÷/]/.test(left) || /(?:^|[^a-z])(?:[a-z]|sin|cos|tan|log)$|[²³^√%]$/i.test(before)) continue;
    if (/^\s*(?:rem|r\b|[²³^√%×÷+/]|[a-z](?![a-z]))/i.test(after) || /[+\-×÷/]$/.test(right)) continue;
    const a = evaluate(left), b = evaluate(right);
    if (a !== null && b !== null && !equal(a, b, right)) wrong.push(`${left} = ${right}`);
  }
  return [...new Set(wrong)];
}
/** What a question asks to be worked out, when it is one plain sum and nothing else. */
function asked(question: string): number | null {
  const m = /^(?:work out|calculate|evaluate|find|what is|solve|simplify)(?: the value of)?:?\s*([^?=]*?)\s*(?:=\s*_*\s*)?[?.]?$/i.exec(tidy(question).trim());
  return m && /[+\-×÷/]/.test(m[1]) ? evaluate(m[1]) : null;
}

/* ---- Words ---- */
const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];
const plain = (s: string) => words(s).join(" ");
const COMMON = new Set("a an and are as at be by can do for from has have how if in into is it its of on or that the their them they this to use using was what when where which who why with your you learner learners should able given different identify explain state describe".split(" "));
const stems = (s: string) => new Set(words(s).filter((w) => w.length > 2 && !COMMON.has(w)).map((w) => w.replace(/(?:ing|ies|es|ed|s)$/, "")));
/** Average words in a sentence that suit each stage. A reading guide chosen for these checks, not an official limit. */
const sentenceLimit = (level: string) => (/^PP/.test(level) ? 12 : level === "DTE" ? 32 : (([n]) => (n <= 3 ? 14 : n <= 6 ? 20 : n <= 9 ? 25 : 30))([Number(level.slice(1))]));
const FOREIGN = /\$\s?\d|£|€|\bdollars?\b|\bmiles?\b|\binch(?:es)?\b|\bfahrenheit\b|\bzip codes?\b|\bthanksgiving\b/i;
const AMERICAN = /\b(?:colors?|centers?|(?:centi|kilo|milli)?meters?|liters?|favorite|neighbors?|labor|behavior|math)\b/gi;
const UNSUITABLE = /\b(?:beer|wine|whisky|cigarettes?|gambl\w+|betting|casino|murder\w*|suicide|guns?)\b/i;

/** Checks shared by questions and documents. `reader` is false for text that only an adult reads. */
function wording(text: string, level: string, reader: boolean): Finding[] {
  const found: Finding[] = [];
  const twice = /\b(\p{L}{2,})\s+\1\b/iu.exec(text)?.[1];
  if (twice && !/^(?:that|had|bye|very)$/i.test(twice)) found.push(check("LANGUAGE", `"${twice}" is written twice in a row.`));
  if (/lorem ipsum|\bTODO\b|\[(?:insert|add|your)\b/i.test(text)) found.push(problem("CONTENT", "Part of the text was left unfinished."));
  const american = [...new Set((text.match(AMERICAN) ?? []).map((w) => w.toLowerCase()))];
  if (american.length) found.push(check("LANGUAGE", `Use British spelling: ${american.join(", ")}.`));
  const foreign = FOREIGN.exec(text)?.[0];
  if (foreign) found.push(check("KENYAN_CONTEXT", `"${foreign.trim()}" is not used in Kenya. Prefer shillings, metric units and local examples.`));
  if (reader && UNSUITABLE.test(text)) found.push(check("AGE", `Make sure "${UNSUITABLE.exec(text)![0]}" suits this age.`));
  if (reader) {
    const sentences = text.replace(/[#*_|>]/g, " ").split(/[.?!:;]\s|\n/).map((s) => words(s).length).filter((n) => n > 2), limit = sentenceLimit(level);
    const average = sentences.reduce((n, x) => n + x, 0) / Math.max(1, sentences.length);
    if (average > limit) found.push(check("AGE", `Sentences average ${Math.round(average)} words. About ${limit} suits this level.`));
  }
  for (const s of wrongSums(text).slice(0, 3)) found.push(problem("MATHEMATICS", `This is not correct: ${s}`));
  return found;
}
const marksIn = (s: string) => [...s.matchAll(/[([]\s*(\d{1,3})\s*(?:marks?|mks?)\s*[)\]]/gi)].reduce((n, m) => n + Number(m[1]), 0);
const serves = (text: string, t: Trace) => { const said = stems(text); return t.outcomes.some((o) => [...stems(`${o.text ?? ""} ${o.sub_strand} ${o.strand}`)].some((w) => said.has(w))); };

export function checkQuestion(q: QuestionRow, trace?: Trace | null): Finding[] {
  const found: Finding[] = [], level = trace?.level ?? "G12", answer = (q.correctAnswer ?? "").trim(), all = `${q.questionText}\n${q.explanation ?? ""}`;
  if (!trace?.outcomes.length) found.push(problem("CURRICULUM", "It names no learning outcome."));
  else {
    if (trace.outcomes.some((o) => !o.text)) found.push(problem("CURRICULUM", "A learning outcome behind it was withdrawn or changed."));
    if (trace.outcomes.length > 1) found.push(check("CURRICULUM", "It does not say which one outcome it assesses."));
    if (!serves(all, trace)) found.push(check("COMPETENCY", "It shares no word with its learning outcome. Make sure it assesses it."));
  }
  if (!answer) found.push(problem("ANSWER", "It has no answer."));
  if (!q.explanation?.trim()) found.push(problem("ANSWER", "It has no explanation or marking guide."));
  if (!Number.isInteger(q.points) || q.points < 1) found.push(problem("MARKS", "Marks must be a whole number of at least 1."));
  else if (q.points > 20) found.push(check("MARKS", `${q.points} marks is a lot for one question.`));
  const stated = marksIn(q.questionText), guide = marksIn(q.explanation ?? "");
  if (stated && stated !== q.points) found.push(problem("MARKS", `The question says ${stated} marks, but it is worth ${q.points}.`));
  if (guide && guide !== q.points) found.push(problem("MARKS", `The marking guide adds up to ${guide} marks, but the question is worth ${q.points}.`));
  const value = asked(q.questionText), given = evaluate(answer);
  if (value !== null && given !== null && !equal(value, given, answer)) found.push(problem("MATHEMATICS", `The answer ${answer} is wrong for this sum.`));
  if (q.questionType === "MULTIPLE_CHOICE") {
    const options = Array.isArray(q.options) ? q.options.map((o) => String(o).trim()) : [];
    if (options.length < 3) found.push(problem("ANSWER", "It needs at least three options."));
    if (options.filter((o) => o === answer).length !== 1) found.push(problem("ANSWER", "Exactly one option must match the answer."));
    if (new Set(options.map(plain)).size !== options.length && new Set(options.map((o) => o.toLowerCase())).size !== options.length) found.push(problem("AMBIGUOUS", "Two options are the same."));
    const values = options.map(evaluate);
    if (values.some((v, i) => v !== null && values.some((w, j) => j > i && w !== null && Math.abs(v - w) < 1e-9 && options[i] !== options[j]))) found.push(check("AMBIGUOUS", "Two options have the same value, so there may be two right answers."));
    if (options.some((o) => /^(?:all|none|both) of the above\b/i.test(o))) found.push(check("AMBIGUOUS", '"All of the above" and "None of the above" make a question unclear.'));
    if (/\b(?:not|except)\b/.test(q.questionText)) found.push(check("AMBIGUOUS", "The question is negative. Write NOT or EXCEPT in capitals, or ask it the other way."));
    const longest = Math.max(0, ...options.filter((o) => o !== answer).map((o) => o.length));
    if (answer.length > 25 && answer.length > 2 * longest) found.push(check("AMBIGUOUS", "The right answer is much longer than the others and gives itself away."));
  }
  if (/(?:diagram|figure|graph|table|picture|map) (?:below|above|shown|provided)/i.test(q.questionText) && !q.diagramUrl && !q.contentHtml) found.push(problem("AMBIGUOUS", "It refers to a picture or table that is missing."));
  return [...found, ...wording(all, level, true)];
}

/** Findings about a set as a whole: repeats, and how its questions are spread. */
export function checkSet(rows: (QuestionRow & { id: number; trace?: Trace | null })[], wanted: { id: string; text: string }[] = []) {
  const repeats = new Map<number, Finding>(), set: Finding[] = [], seen = new Map<string, number>();
  const parts = rows.map((r) => { const w = words(r.questionText); return { id: r.id, text: new Set(w.filter((x) => !/^\d/.test(x))), numbers: w.filter((x) => /^\d/.test(x)).join(" ") }; });
  rows.forEach((r, i) => {
    const same = seen.get(plain(r.questionText));
    if (same !== undefined) return void repeats.set(r.id, problem("DUPLICATE", `It repeats question ${same}.`));
    seen.set(plain(r.questionText), r.id);
    const a = parts[i];
    // The same words with other numbers is fair practice, so numbers must match too.
    const near = parts.slice(0, i).find((b) => b.numbers === a.numbers && a.text.size > 4 && [...a.text].filter((w) => b.text.has(w)).length / new Set([...a.text, ...b.text]).size >= 0.8);
    if (near) repeats.set(r.id, check("DUPLICATE", `It is very close to question ${near.id}.`));
  });
  const choices = rows.filter((r) => r.questionType === "MULTIPLE_CHOICE" && Array.isArray(r.options));
  const spread = (names: string[], share: number) => { const n = new Map<string, number>(); names.forEach((x) => n.set(x, (n.get(x) ?? 0) + 1)); const [top] = [...n].sort((a, b) => b[1] - a[1]); return names.length >= 10 && top && top[1] / names.length > share ? top : null; };
  const place = spread(choices.map((r) => "ABCDEF"[(r.options as unknown[]).findIndex((o) => String(o).trim() === r.correctAnswer?.trim())] ?? "?"), 0.5);
  if (place) set.push(check("AMBIGUOUS", `${place[1]} of ${choices.length} right answers are option ${place[0]}. Mix their places.`));
  const thinking = spread(rows.map((r) => r.bloomLevel ?? "").filter(Boolean), 0.7);
  if (thinking) set.push(check("DIFFICULTY", `${thinking[1]} questions ask for the same kind of thinking (${thinking[0].toLowerCase()}). Mix easier and harder ones.`));
  const asked = new Set(rows.flatMap((r) => r.trace?.outcomes.map((o) => o.id) ?? [])), unasked = wanted.filter((w) => !asked.has(w.id));
  if (unasked.length) set.push(check("CURRICULUM", `${unasked.length} of ${wanted.length} learning outcomes have no question.`));
  return { set, repeats };
}

/** Checks for a written document. */
export function checkWritten(d: { type_code: string; body: string; level: string | null }, trace?: Trace | null): Finding[] {
  const found: Finding[] = [], level = d.level ?? "G12", spec = DOCUMENTS[d.type_code];
  if (!trace?.outcomes.length) found.push(problem("CURRICULUM", "It names no learning outcome."));
  else {
    if (trace.outcomes.some((o) => !o.text)) found.push(problem("CURRICULUM", "A learning outcome behind it was withdrawn or changed."));
    const body = stems(d.body), missed = trace.outcomes.filter((o) => o.text && ![...stems(o.text)].some((w) => body.has(w)));
    if (missed.length) found.push(check("COMPETENCY", `${missed.length} of ${trace.outcomes.length} learning outcomes share no word with this text.`));
  }
  const sections = new Map<string, string>();
  let name = "";
  for (const line of d.body.split("\n")) { const h = /^#{1,4}\s+(.*?)\s*$/.exec(line)?.[1]; if (h) sections.set((name = h.toLowerCase()), ""); else sections.set(name, `${sections.get(name) ?? ""}\n${line}`); }
  for (const h of spec?.headings ?? []) if ((sections.get(h.toLowerCase()) ?? "").trim().length < 15) found.push(problem("CONTENT", `"${h}" is empty.`));
  const questions = marksIn(sections.get("questions") ?? ""), scheme = marksIn(sections.get("marking scheme") ?? ""), total = Number(/\btotal\b[^\n\d]{0,20}(\d{1,3})\s*marks/i.exec(d.body)?.[1] ?? 0);
  if (questions && scheme && questions !== scheme) found.push(problem("MARKS", `Questions add up to ${questions} marks, but the marking scheme to ${scheme}.`));
  if (total && questions && total !== questions) found.push(problem("MARKS", `The total says ${total} marks, but questions add up to ${questions}.`));
  if (questions && sections.has("marking scheme") && !scheme) found.push(check("MARKS", "The marking scheme does not say how many marks each answer earns."));
  // Learners read notes, revision, worksheets and activities themselves; before Grade 4 an adult reads to them.
  const reader = ["LEARNER_NOTES", "REVISION_LOOPS", "WORKSHEETS", "PRACTICAL_ACTIVITY", "LABORATORY_ACTIVITY"].includes(d.type_code) && !/^(?:PP\d|G[1-3])$/.test(level);
  return [...found, ...wording(d.body, level, reader)];
}

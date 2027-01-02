/** Trainee examinations: what a question is, how a paper is balanced, and what the answers show. No question content lives here. */
export const LEVELS = ["REMEMBER", "UNDERSTAND", "APPLY", "ANALYZE", "EVALUATE", "CREATE"] as const;
export type Level = (typeof LEVELS)[number];
export const KINDS = ["ONE", "MANY", "ORDER", "MATCH", "WRITTEN"] as const;
export type Kind = (typeof KINDS)[number];
export const SURE = ["GUESS", "FAIRLY", "CERTAIN"] as const;
export type Sure = (typeof SURE)[number];

/** A question as it is stored. `key` is private until the paper is finished. */
export interface ExamQuestion {
  code: string; strand: string; topic: string; level: Level; kind: Kind;
  case?: string; text: string;
  /** Choices, the steps to put in order, or the right-hand side of a match. */
  options: string[];
  left?: string[];
  /** Right choices; the right order; or, for each left item, its match. */
  key: number[];
  notes?: string[];
  why: string;
  /** What a strong written answer covers. */
  points?: string[];
}
export interface Answer { value?: number[]; text?: string; sure?: Sure; flag?: boolean }
export type Answers = Record<string, Answer>;

const clean = (v: unknown, max: number, min = 1) => typeof v === "string" && v.trim().length >= min && v.length <= max && !/[<>]/.test(v);
/** Turns one entry of an import file into a stored question, or says plainly what is wrong with it. */
export function readQuestion(raw: unknown): ExamQuestion | string {
  const q = (raw ?? {}) as Record<string, unknown>;
  if (typeof q.code !== "string" || !/^[A-Z]{2,6}-[0-9]{1,5}$/.test(q.code)) return "The code is missing or not like IE-12.";
  if (!clean(q.strand, 200) || !clean(q.topic, 200)) return "The strand or topic is missing.";
  if (!LEVELS.includes(q.level as Level)) return "The thinking level is not known.";
  if (!KINDS.includes(q.kind as Kind)) return "The kind of question is not known.";
  if (!clean(q.text, 1200, 8)) return "The question is missing, too long or has HTML in it.";
  if (q.case !== undefined && !clean(q.case, 2000, 20)) return "The case is too short, too long or has HTML in it.";
  if (!clean(q.why, 1500, 15)) return "The explanation is missing or too short.";
  const base = { code: q.code, strand: (q.strand as string).trim(), topic: (q.topic as string).trim(), level: q.level as Level, kind: q.kind as Kind, text: (q.text as string).trim(), why: (q.why as string).trim(), ...(q.case ? { case: (q.case as string).trim() } : {}) };
  const texts = (v: unknown, from: number, to: number): string[] | null => {
    if (!Array.isArray(v) || v.length < from || v.length > to || !v.every((x) => clean(x, 500))) return null;
    const all = v.map((x: string) => x.trim());
    return new Set(all.map((x) => x.toLowerCase())).size === all.length ? all : null;
  };
  if (base.kind === "ONE" || base.kind === "MANY") {
    const rows = Array.isArray(q.options) ? (q.options as { text?: unknown; right?: unknown; note?: unknown }[]) : [];
    const options = texts(rows.map((o) => o?.text), 3, 7);
    if (!options) return "It needs 3 to 7 different choices.";
    if (!rows.every((o) => clean(o.note, 600, 5))) return "Every choice needs a note that says why it is right or wrong.";
    const key = rows.flatMap((o, i) => (o.right === true ? [i] : []));
    if (base.kind === "ONE" ? key.length !== 1 : key.length < 2 || key.length === rows.length) return base.kind === "ONE" ? "It needs exactly one right choice." : "It needs at least two right choices and one wrong one.";
    return { ...base, options, key, notes: rows.map((o) => (o.note as string).trim()) };
  }
  if (base.kind === "ORDER") {
    const options = texts(q.steps, 3, 7);
    return options ? { ...base, options, key: options.map((_, i) => i) } : "It needs 3 to 7 different steps in the right order.";
  }
  if (base.kind === "MATCH") {
    const pairs = Array.isArray(q.pairs) && q.pairs.every((p) => Array.isArray(p) && p.length === 2) ? (q.pairs as unknown[][]) : [];
    const left = texts(pairs.map((p) => p[0]), 3, 7), options = texts(pairs.map((p) => p[1]), 3, 7);
    return left && options ? { ...base, left, options, key: left.map((_, i) => i) } : "It needs 3 to 7 pairs, with no side repeated.";
  }
  const points = texts(q.points, 3, 8);
  return points ? { ...base, options: [], key: [], points } : "It needs 3 to 8 points that a strong answer covers.";
}

const PLAN: Record<"FULL" | "FOCUS", Partial<Record<Level, number>>> = {
  // Most of the paper asks trainees to use what they know, not only recall it.
  FULL: { REMEMBER: 3, UNDERSTAND: 4, APPLY: 7, ANALYZE: 6, EVALUATE: 4 },
  FOCUS: { REMEMBER: 1, UNDERSTAND: 2, APPLY: 3, ANALYZE: 2, EVALUATE: 2 },
};
export type PaperKind = keyof typeof PLAN;
export const PAPER_SIZE = (kind: PaperKind) => Object.values(PLAN[kind]).reduce((a, b) => a + b, 0);

export function shuffled<T>(list: readonly T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
/** Changes the order of choices, steps and matches, and moves the private key with them. */
export function mix(q: ExamQuestion, random: () => number): ExamQuestion {
  if (q.kind === "WRITTEN") return q;
  let order = shuffled(q.options.map((_, i) => i), random);
  // Steps must never arrive already in the right order.
  if (q.kind === "ORDER" && order.every((v, i) => v === i)) order = [...order.slice(1), order[0]];
  const at = (i: number) => order.indexOf(i), options = order.map((i) => q.options[i]);
  return { ...q, options, key: q.kind === "MATCH" || q.kind === "ORDER" ? q.key.map(at) : q.key.map(at).sort((a, b) => a - b), ...(q.notes ? { notes: order.map((i) => q.notes![i]) } : {}) };
}
/** Chooses a balanced paper: every topic in turn, the planned mix of thinking levels, and questions not seen before first. */
export function buildPaper(pool: ExamQuestion[], seen: Map<string, number>, kind: PaperKind, random: () => number): ExamQuestion[] {
  const plan = PLAN[kind], chosen: ExamQuestion[] = [], topics = new Map<string, number>(), levels = new Map<Level, number>();
  const left = pool.filter((q) => q.kind !== "WRITTEN").map((q) => ({ q, luck: random() }));
  while (chosen.length < PAPER_SIZE(kind) && left.length) {
    const cost = ({ q, luck }: (typeof left)[number]) => (seen.get(q.code) ?? 0) * 3 + (topics.get(q.topic) ?? 0) * 2 + Math.max(0, (levels.get(q.level) ?? 0) + 1 - (plan[q.level] ?? 0)) * 3 + luck;
    let best = 0;
    for (let i = 1; i < left.length; i++) if (cost(left[i]) < cost(left[best])) best = i;
    const [{ q }] = left.splice(best, 1);
    chosen.push(q); topics.set(q.topic, (topics.get(q.topic) ?? 0) + 1); levels.set(q.level, (levels.get(q.level) ?? 0) + 1);
  }
  const written = kind === "FULL" ? shuffled(pool.filter((q) => q.kind === "WRITTEN"), random).sort((a, b) => (seen.get(a.code) ?? 0) - (seen.get(b.code) ?? 0)).slice(0, 1) : [];
  return [...shuffled(chosen, random), ...written].map((q) => mix(q, random));
}
export const minutesFor = (paper: ExamQuestion[], extra: boolean) =>
  Math.ceil((paper.reduce((n, q) => n + (q.kind === "WRITTEN" ? 12 : 1.5), 0) * (extra ? 1.5 : 1)) / 5) * 5;

/** True when the answer has a shape this question can have. */
export function fits(q: ExamQuestion, a: Answer): boolean {
  if (a.text !== undefined && (q.kind !== "WRITTEN" || a.text.length > 6000)) return false;
  const v = a.value;
  if (v === undefined) return true;
  if (q.kind === "WRITTEN" || !v.every((n) => Number.isInteger(n) && n >= -1 && n < q.options.length)) return false;
  if (q.kind === "MATCH") return v.length === q.left!.length;
  if (v.includes(-1) || new Set(v).size !== v.length) return false;
  return q.kind === "ORDER" ? v.length === q.options.length : q.kind === "ONE" ? v.length <= 1 : v.length <= q.options.length;
}
export const answered = (q: ExamQuestion, a?: Answer) => (q.kind === "WRITTEN" ? !!a?.text?.trim() : !!a?.value?.length && a.value.some((n) => n >= 0));
/** The share of the question that is right, from 0 to 1. */
export function share(q: ExamQuestion, a?: Answer): number {
  if (q.kind === "WRITTEN" || !answered(q, a)) return 0;
  const v = a!.value!;
  if (q.kind === "ONE") return v[0] === q.key[0] ? 1 : 0;
  if (q.kind === "MANY") return Math.max(0, v.reduce((n, x) => n + (q.key.includes(x) ? 1 : -1), 0) / q.key.length);
  return q.key.filter((k, i) => v[i] === k).length / q.key.length;
}

export type Verdict = "KNOWN" | "LUCKY" | "MISTAKEN" | "PART" | "GAP" | "BLANK";
/** Certain and wrong is a mistaken idea; right by guessing is not yet knowledge. */
export function verdict(q: ExamQuestion, a?: Answer): Verdict {
  if (!answered(q, a)) return "BLANK";
  const s = share(q, a);
  if (s === 1) return a!.sure === "GUESS" ? "LUCKY" : "KNOWN";
  if (a!.sure === "CERTAIN" && s < 0.5) return "MISTAKEN";
  return s > 0 ? "PART" : "GAP";
}
export interface Mark { code: string; strand: string; topic: string; level: Level; share: number; verdict: Verdict; sure?: Sure }
export const marks = (paper: ExamQuestion[], answers: Answers): Mark[] =>
  paper.filter((q) => q.kind !== "WRITTEN").map((q) => ({ code: q.code, strand: q.strand, topic: q.topic, level: q.level, share: share(q, answers[q.code]), verdict: verdict(q, answers[q.code]), sure: answers[q.code]?.sure }));

export type State = "SECURE" | "GROWING" | "WEAK" | "UNKNOWN";
export interface Band { answers: number; percent: number; state: State }
/** A lucky guess earns its mark but does not count towards mastery, and too few answers show nothing. */
export function band(list: Mark[], least = 2): Band {
  const firm = list.reduce((n, m) => n + (m.verdict === "LUCKY" ? 0 : m.share), 0), percent = list.length ? Math.round((firm / list.length) * 100) : 0;
  return { answers: list.length, percent, state: list.length < least ? "UNKNOWN" : percent >= 80 ? "SECURE" : percent >= 50 ? "GROWING" : "WEAK" };
}
export const KNOWING: readonly Level[] = ["REMEMBER", "UNDERSTAND"];
export function mastery(list: Mark[]) {
  const topics = [...new Map(list.map((m) => [m.topic, m.strand])).entries()].map(([topic, strand]) => {
    const own = list.filter((m) => m.topic === topic);
    return { topic, strand, all: band(own, 3), knowing: band(own.filter((m) => KNOWING.includes(m.level))), using: band(own.filter((m) => !KNOWING.includes(m.level))) };
  });
  return { topics, levels: LEVELS.filter((l) => list.some((m) => m.level === l)).map((level) => ({ level, ...band(list.filter((m) => m.level === level)) })) };
}
export interface Advice { title: string; detail: string; topics: string[] }
/** What to do next, most useful first. Every line is drawn from this trainee's own answers. */
export function advise(list: Mark[]): Advice[] {
  const out: Advice[] = [], names = (v: Verdict) => [...new Set(list.filter((m) => m.verdict === v).map((m) => m.topic))];
  const wrong = names("MISTAKEN"), m = mastery(list), rest = m.topics.filter((t) => t.all.percent < 50 && !wrong.includes(t.topic) && list.some((x) => x.topic === t.topic && x.share < 0.5)).map((t) => t.topic);
  if (wrong.length) out.push({ title: "Put these ideas right first", detail: "You were certain, but the answer was wrong. Read the explanation, then practise the topic again.", topics: wrong });
  if (rest.length) out.push({ title: "Study these topics again", detail: "You got fewer than half of the marks here.", topics: rest });
  const know = band(list.filter((x) => KNOWING.includes(x.level))), use = band(list.filter((x) => !KNOWING.includes(x.level)));
  // The pattern across the whole paper. The topics are already listed above.
  if (know.answers >= 3 && use.answers >= 3 && know.percent - use.percent >= 20) out.push({ title: "Work through more classroom cases", detail: `You scored ${know.percent}% on knowing and ${use.percent}% on using it with learners. You know more than you can apply yet.`, topics: [] });
  if (know.answers >= 3 && use.answers >= 3 && use.percent - know.percent >= 20) out.push({ title: "Learn the key facts and terms", detail: `You scored ${use.percent}% on using ideas and ${know.percent}% on knowing them. Your judgement is ahead of your facts.`, topics: [] });
  const lucky = names("LUCKY").filter((t) => !wrong.includes(t) && !rest.includes(t));
  if (lucky.length) out.push({ title: "Check what you guessed", detail: "You were right, but you said you were guessing.", topics: lucky });
  return out;
}
/** How often the trainee was right at each level of confidence. */
export const confidence = (list: Mark[]) => SURE.map((sure) => { const own = list.filter((m) => m.sure === sure && m.verdict !== "BLANK"); return { sure, answers: own.length, right: own.filter((m) => m.share === 1).length }; });

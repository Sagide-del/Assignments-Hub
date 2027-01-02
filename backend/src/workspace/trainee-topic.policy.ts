/** Rules for the five-stage topics of the trainee workspace. No database and no network. */
export const SPECIALITIES = {
  PRE_PRIMARY: ["Child Development and Psychology", "Microteaching", "Educational Resources", "Art and Craft", "Music", "Physical Education", "Curriculum Studies", "Education Assessment", "Inclusive Education"],
  PRIMARY: ["Microteaching", "Education Assessment", "Curriculum Studies", "Child Development and Psychology", "Mathematics", "English", "Kiswahili", "Science and Technology", "Social Studies", "Inclusive Education"],
  SNE: ["Inclusive Education", "Kenyan Sign Language", "Child Development and Psychology", "Educational Resources", "Education Assessment", "Curriculum Studies", "Microteaching"],
  TVET: ["Microteaching", "Education Assessment", "Educational Resources", "ICT Integration in Education", "Curriculum Studies", "Leadership and Management", "Research Skills", "Inclusive Education"],
} as const satisfies Record<string, readonly string[]>;
export type Speciality = keyof typeof SPECIALITIES;
export const isSpeciality = (v: unknown): v is Speciality => typeof v === "string" && Object.keys(SPECIALITIES).includes(v);
export const subjectName = (s: string) => s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z]+/g, " ").trim();
/** The subjects that come first for a speciality. Every other diploma subject stays available. */
export const focusOf = (s: Speciality, offered: readonly string[]) => SPECIALITIES[s].flatMap((f) => offered.find((o) => subjectName(o) === subjectName(f)) ?? []);

export const SPOTS = ["BOARD", "TEACHER", "LEARNER", "NEIGHBOUR", "DESK", "WINDOW", "DOOR", "MATERIALS", "FLOOR"] as const;
/** What a choice does: the learner still meets the same objective, meets an easier one, or the barrier stays. */
export const EFFECTS = ["KEEPS", "LOWERS", "BLOCKS"] as const;
export const STAGES = ["UNDERSTAND", "SEE", "APPLY", "PREPARE", "MASTER"] as const;
export type Stage = (typeof STAGES)[number];

export interface Card { title: string; idea: string; steps: string[]; example: string; mixup: string }
export interface Choice { text: string; effect: (typeof EFFECTS)[number]; why: string }
export interface Case { title: string; situation: string; objective: string; choices: Choice[] }
export interface Part { name: string; hint: string; signs: string[] }
export interface ClinicTask { question: string; marks: number; parts: Part[]; model: string; errors: string[] }
export interface Topic {
  aim: string; cards: Card[]; compare: { title: string; columns: string[]; rows: string[][] };
  scene: { caption: string; spots: { at: (typeof SPOTS)[number]; action: string; why: string }[] };
  map: { barrier: string; signs: string[]; approaches: string[] }[];
  cases: Case[]; clinic: ClinicTask[]; sheet: { question: string; hint: string; solution: string[] }[]; recall: { question: string; answer: string; card: number }[];
  specialist?: boolean;
}

const UNSAFE = /https?:|www\.|javascript:|<[a-z/]/i, CLAIM = /\b(?:approved|endorsed|certified|set)\s+by\s+(?:the\s+)?(?:KICD|KNEC)\b|\b(?:KNEC|KICD)\s+(?:paper|exam)/i;
class Bad extends Error {}
/** A fixed order that does not follow how the choices were written, where the right ones often come first. */
const mixed = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
/** Reads a topic written by a person or by AI. Anything that does not fit gives a sentence saying what is wrong. */
export function readTopic(raw: unknown): Topic | string {
  const str = (v: unknown, what: string, max: number, min = 3) => { const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : ""; if (s.length < min || s.length > max) throw new Bad(`${what} needs ${min} to ${max} characters.`); return s; };
  const list = <T>(v: unknown, what: string, min: number, max: number, read: (x: any, i: number) => T) => { if (!Array.isArray(v) || v.length < min || v.length > max) throw new Bad(`${what} needs ${min} to ${max} items.`); return v.map((x, i) => read(x ?? {}, i)); };
  const one = <T extends string>(v: unknown, of: readonly T[], what: string) => { if (!of.includes(v as T)) throw new Bad(`${what} is not known.`); return v as T; };
  try {
    const r = (raw ?? {}) as any;
    if (UNSAFE.test(JSON.stringify(r)) || CLAIM.test(JSON.stringify(r))) throw new Bad("It has a link, code or an official claim.");
    const cards = list(r.cards, "cards", 3, 6, (c) => ({ title: str(c.title, "A card title", 90), idea: str(c.idea, "A card idea", 500, 20), steps: list(c.steps, "Card steps", 2, 6, (s) => str(s, "A step", 320)), example: str(c.example, "A card example", 700, 20), mixup: str(c.mixup, "A card mix-up", 400, 10) }));
    const columns = list(r.compare?.columns, "compare columns", 2, 4, (c) => str(c, "A column", 60));
    const topic: Topic = {
      aim: str(r.aim, "aim", 240, 15), cards,
      compare: { title: str(r.compare?.title, "compare title", 120), columns, rows: list(r.compare?.rows, "compare rows", 2, 7, (row) => list(row, "A compare row", columns.length, columns.length, (c) => str(c, "A compare cell", 260, 1))) },
      scene: { caption: str(r.scene?.caption, "scene caption", 260, 10), spots: list(r.scene?.spots, "scene spots", 3, 7, (s) => ({ at: one(s.at, SPOTS, "A scene spot"), action: str(s.action, "A scene action", 260), why: str(s.why, "A scene reason", 320) })) },
      map: list(r.map, "map", 2, 5, (m) => ({ barrier: str(m.barrier, "A barrier", 110), signs: list(m.signs, "Barrier signs", 1, 3, (s) => str(s, "A sign", 110)), approaches: list(m.approaches, "Barrier approaches", 1, 3, (s) => str(s, "An approach", 130)) })),
      cases: list(r.cases, "cases", 1, 4, (c) => {
        const choices = list(c.choices, "Case choices", 4, 7, (x) => ({ text: str(x.text, "A choice", 260), effect: one(x.effect, EFFECTS, "A choice effect"), why: str(x.why, "A choice reason", 420, 10) }));
        if (choices.filter((x) => x.effect === "KEEPS").length < 2 || choices.every((x) => x.effect === "KEEPS")) throw new Bad("A case needs at least two choices that keep the objective and one that does not.");
        return { title: str(c.title, "A case title", 110), situation: str(c.situation, "A case situation", 900, 40), objective: str(c.objective, "A case objective", 260), choices: [...choices].sort((a, b) => mixed(a.text) - mixed(b.text)) };
      }),
      clinic: list(r.clinic, "clinic", 1, 3, (q) => ({ question: str(q.question, "A clinic question", 420, 15), marks: Number.isInteger(q.marks) && q.marks >= 2 && q.marks <= 20 ? q.marks : 6, model: str(q.model, "A strong answer", 1600, 80), errors: list(q.errors, "Common errors", 1, 4, (e) => str(e, "A common error", 320)),
        parts: list(q.parts, "Answer parts", 3, 5, (p) => ({ name: str(p.name, "A part name", 60), hint: str(p.hint, "A part hint", 300, 10), signs: list(p.signs, "Part signs", 3, 30, (s) => str(s, "A part sign", 50, 2).toLowerCase()) })) })),
      sheet: list(r.sheet, "sheet", 3, 8, (q) => ({ question: str(q.question, "A worksheet question", 600, 10), hint: str(q.hint, "A worksheet hint", 300), solution: list(q.solution, "A worked solution", 2, 6, (s) => str(s, "A solution step", 420)) })),
      recall: list(r.recall, "recall", 4, 10, (q) => { if (!Number.isInteger(q.card) || q.card < 0 || q.card >= cards.length) throw new Bad("A recall question names a card that is not there."); return { question: str(q.question, "A recall question", 300, 8), answer: str(q.answer, "A recall answer", 500, 2), card: q.card }; }),
      ...(r.specialist === true ? { specialist: true } : {}),
    };
    const spots = topic.scene.spots.map((s) => s.at);
    if (new Set(spots).size < spots.length) throw new Bad("Each place in the scene is used once.");
    // The strong answer must itself pass the check the trainee's answer gets.
    for (const q of topic.clinic) { const missing = checkAnswer(q.model, q).missing; if (missing.length) throw new Bad(`The strong answer does not show its own part "${missing[0].name}".`); }
    return topic;
  } catch (e) { if (e instanceof Bad) return e.message; throw e; }
}

// --- Exam Answer Clinic ----------------------------------------------------------------------------------------------
const VAGUE = ["special materials", "special things", "special needs materials", "proper methods", "good methods", "necessary materials", "various ways", "different ways", "many ways", "some things", "and so on", "etc", "help them", "treat them well", "give them support", "things"];
const plain = (s: string) => s.toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** A sign of four letters or more also matches longer forms, so "describe" finds "describes". */
const has = (text: string, sign: string) => { const s = plain(sign); return !!s && ` ${text} `.includes(s.length >= 4 ? ` ${s}` : ` ${s} `); };
export interface Feedback { words: number; found: { name: string; quote: string }[]; missing: { name: string; hint: string }[]; vague: string[] }
/** Looks for each part of a strong answer in the trainee's own words. It finds what is mentioned; it does not judge truth or style, and gives no mark. */
export function checkAnswer(text: string, q: Pick<ClinicTask, "parts">): Feedback {
  const sentences = text.split(/(?<=[.!?;])\s+|\n+/).map((s) => s.trim()).filter(Boolean), found: Feedback["found"] = [], missing: Feedback["missing"] = [];
  for (const p of q.parts) {
    const s = sentences.find((x) => p.signs.some((sign) => has(plain(x), sign)));
    if (s) found.push({ name: p.name, quote: s.slice(0, 220) }); else missing.push({ name: p.name, hint: p.hint });
  }
  const whole = plain(text), vague = VAGUE.filter((v) => ` ${whole} `.includes(` ${v} `));
  return { words: whole ? whole.split(" ").length : 0, found, missing, vague: vague.filter((v) => !vague.some((w) => w !== v && w.includes(v))).slice(0, 3) };
}

// --- The trainee's own work ------------------------------------------------------------------------------------------
export const RECALL = ["KNEW", "PARTLY", "FORGOT"] as const;
export interface Work { seen: Stage[]; cases: Record<string, number[]>; clinic: Record<string, { text: string; tries: number; feedback: Feedback }>; recall: Record<string, (typeof RECALL)[number]>; rounds: number; due: string | null; reviewed: string | null }
export const emptyWork = (): Work => ({ seen: [], cases: {}, clinic: {}, recall: {}, rounds: 0, due: null, reviewed: null });
/** A stage counts only when its work was really done. Reading is the trainee's own word. */
export const stagesDone = (t: Topic, w: Work): Stage[] => STAGES.filter((s) =>
  s === "APPLY" ? t.cases.every((_, i) => w.cases[i]) : s === "PREPARE" ? t.clinic.every((_, i) => w.clinic[i]) : s === "MASTER" ? w.rounds > 0 : w.seen.includes(s));
const GAPS = [2, 7, 21, 45];
/** Everything known moves the next review further away. Anything forgotten brings the topic back in two days. */
export function review(w: Work, answers: Record<string, (typeof RECALL)[number]>, now: Date): Work {
  const all = Object.values(answers), rounds = all.includes("FORGOT") ? 1 : all.includes("PARTLY") ? Math.max(1, w.rounds) : w.rounds + 1;
  return { ...w, recall: answers, rounds, reviewed: now.toISOString(), due: new Date(now.getTime() + GAPS[Math.min(rounds, GAPS.length) - 1] * 86_400_000).toISOString() };
}
/** What to go back to, from the trainee's own work only. */
export function weakSpots(t: Topic, w: Work) {
  const cards = [...new Set(t.recall.flatMap((q, i) => (w.recall[i] && w.recall[i] !== "KNEW" ? [q.card] : [])))].map((card) => ({ stage: "UNDERSTAND" as const, card, title: t.cards[card].title }));
  const cases = t.cases.flatMap((c, i) => (w.cases[i] && c.choices.some((x, k) => w.cases[i].includes(k) !== (x.effect === "KEEPS")) ? [{ stage: "APPLY" as const, card: i, title: c.title }] : []));
  const clinic = t.clinic.flatMap((q, i) => (w.clinic[i]?.feedback.missing.length ? [{ stage: "PREPARE" as const, card: i, title: `Answer with: ${w.clinic[i].feedback.missing.map((m) => m.name.toLowerCase()).join(", ")}` }] : []));
  return [...cards, ...cases, ...clinic];
}
/** What a trainee may see. A case shows its reasons, and a clinic question its strong answer, only after their own attempt. */
export const forTrainee = (t: Topic, w: Work) => ({
  ...t,
  cases: t.cases.map((c, i) => ({ title: c.title, situation: c.situation, objective: c.objective, picked: w.cases[i] ?? null, choices: c.choices.map((x) => (w.cases[i] ? x : { text: x.text })) })),
  clinic: t.clinic.map((q, i) => ({ question: q.question, marks: q.marks, structure: q.parts.map((p) => p.name), mine: w.clinic[i] ?? null, ...(w.clinic[i] ? { model: q.model, errors: q.errors } : {}) })),
  recall: t.recall.map((q, i) => ({ ...q, last: w.recall[i] ?? null })),
});

// --- Writing with AI -------------------------------------------------------------------------------------------------
export const TOPIC_JOB = "TRAINEE_TOPIC_LESSON", TOPIC_WRITER_TOKENS = 7500, TOPIC_CHECK_TOKENS = 700;
export function topicWriterPrompt(subject: string, topic: string, curriculum: string, wrong?: string) {
  return `Write one complete self-study topic for Kenyan student teachers. Subject: ${JSON.stringify(subject)}. Topic: ${JSON.stringify(topic)}. Teach only the learning outcomes given at the end.
Return only JSON with exactly these keys:
"aim": one sentence, what the trainee will be able to do in class.
"cards": 5 ideas, easiest first, which together cover every learning outcome given at the end. Each {"title","idea" (2 plain sentences),"steps" (4 or 5 short steps that build the idea),"example" (a named learner or teacher in one concrete Kenyan classroom moment, with what was done and what changed),"mixup" (what people often confuse and how to tell them apart)}.
"compare": {"title","columns" (3 headings),"rows" (4 or 5 rows, each with 3 short cells)}.
"scene": {"caption","spots": 5 of {"at","action","why"}}: a classroom seen from above, showing what the teacher does for this topic. "at" is one of ${SPOTS.join(", ")}, each used once.
"map": 3 of {"barrier","signs" (1 to 3 things a teacher may see),"approaches" (1 to 3 things a teacher can do)}. Use the same words when one approach answers two barriers.
"cases": 2 of {"title","situation" (3 or 4 sentences, a real decision for a teacher),"objective" (the lesson objective that must stay the same),"choices": 5 or 6 of {"text","effect","why"}}. "effect" is KEEPS when the barrier goes and the objective stays the same, LOWERS when the learner gets an easier objective than the class, BLOCKS when the barrier is still there. One case has 2 that are KEEPS and the other has 3. Wrong choices are mistakes teachers really make.
"clinic": 2 of {"question" (a written exam question),"marks","parts": 3 of {"name","hint" (how to add this part, without giving the answer),"signs" (10 to 20 words or short phrases, any of which shows that the part is really present; for an Example use words that show a classroom moment, not only "such as"; never a word as common as "teacher", "should" or "learner")},"model" (a strong answer of 60 to 120 words that has every part),"errors" (2 or 3 common errors)}. Use the parts Strategy, Example and Educational benefit when they suit the question.
"sheet": 4 exercises from easy to hard: recognise, rewrite or correct, plan, then judge a statement with reasons on both sides. Each {"question","hint","solution" (2 to 4 steps that show the thinking)}.
"recall": 6 of {"question","answer" (short),"card" (the number of the card that teaches it, counting from 0)}.
Rules: clear, simple English. Respectful words: put the learner before the disability. All people are invented. Use only facts you are sure of: leave out any law, date, figure or author you are not certain about. Do not teach braille codes or sign language handshapes; say that a qualified person teaches them. No links. Never say it is from, or approved by, KNEC or KICD.
${wrong ? `Your last attempt was refused: ${wrong} Put that right.\n` : ""}${curriculum}`;
}
/** The cases without their answers, for a second request that must judge each choice by itself. */
export const topicCheckPrompt = (subject: string, t: Topic) => `You are checking teaching decisions for Kenyan student teachers in ${subject}. For each case, decide for every choice whether the learner can still reach the SAME objective with the barrier removed ("YES"), or not ("NO"). If a choice could be argued either way, or is unsafe or disrespectful, answer "UNSURE".
Return only JSON {"cases":[["YES","NO",...],...]} in the order given.
${JSON.stringify(t.cases.map((c) => ({ situation: c.situation, objective: c.objective, choices: c.choices.map((x) => x.text) })))}`;
/** Leaves out every choice the second request did not agree with, and every case that is then too thin. */
export function agreedCases(t: Topic, value: unknown): Case[] {
  const given = (value as { cases?: unknown } | null)?.cases, rows = Array.isArray(given) ? given : [];
  return t.cases.map((c, i) => ({ ...c, choices: c.choices.filter((x, k) => (Array.isArray(rows[i]) ? rows[i][k] : null) === (x.effect === "KEEPS" ? "YES" : "NO")) }))
    .filter((c) => c.choices.length >= 4 && c.choices.filter((x) => x.effect === "KEEPS").length >= 2 && c.choices.some((x) => x.effect !== "KEEPS"));
}

/** Lessons the curriculum list does not name one by one go at the end of their own strand, not at the bottom of the page. */
export const inStrandOrder = <T extends { strand: string }>(course: T[], extra: T[], key: (name: string) => string): T[] => {
  const out = [...course];
  for (const t of extra) {
    const at = out.map((x) => key(x.strand)).lastIndexOf(key(t.strand));
    out.splice(at < 0 ? out.length : at + 1, 0, t);
  }
  return out;
};

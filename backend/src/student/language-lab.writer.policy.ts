import { Body, cleanAnswers, forLearner, isClosed, Item, LANGUAGE_SUBJECTS, mark, mixed, problems, Skill } from "./language-lab.engine";
import { subjectKey } from "./student-scope.policy";

/** Rules for activities written by AI. No database and no network. */
export const LANGUAGE_JOB = "LANGUAGE_ACTIVITY";
/** US dollars a calendar month. The AI router refuses any request that could go over it. LANGUAGE_LAB_MONTHLY_USD changes it; 0 stops the writer. */
export const languageLimit = () => {
  const raw = process.env.LANGUAGE_LAB_MONTHLY_USD?.trim(), n = Number(raw);
  return raw && Number.isFinite(n) && n >= 0 ? n : 5;
};
export const languageBudget = (now = new Date()) => `language-lab:${now.toISOString().slice(0, 7)}`;
export const fewest = (grade: number) => (grade <= 3 ? 3 : 4);
export const WRITER_TOKENS = 5000, SOLVER_TOKENS = 1500;
/** Written by a person or signed, so AI does not write for it. */
export const writable = (subject: string) => subjectKey(subject) !== "kenyansignlanguage";

const SKILL_CHOICES: Skill[] = ["READING", "VOCABULARY", "GRAMMAR", "WRITING", "LISTENING", "SPEAKING", "LITERATURE"];
const FOREIGN = ["french", "german", "arabic", "mandarin"];

export function writerPrompt(grade: number, subject: string, outcome: string, curriculum: string, taken: string[], wrong?: string) {
  const key = subjectKey(subject), name = LANGUAGE_SUBJECTS[key]?.name, count = grade <= 3 ? "5 or 6" : "6 to 8";
  const language = key === "indigenouslanguages"
    ? 'Kenya has many indigenous languages and you may get them wrong, so never write words in any of them. Write in simple English about the skill, custom or language idea in the outcome. The last question is a SPEAK task the learner does in their own indigenous language. Set "languageName" to "Your own language".'
    : FOREIGN.includes(key) ? `The passage, words and sentences being learnt are in ${name}. Instructions, questions for beginners and explanations are in simple English.${key === "mandarin" ? " Use simplified characters and give pinyin in hints." : key === "arabic" ? " Use vowel marks for new words." : ""}`
    : `Write everything in ${name}.`;
  return `Write one interactive language activity for Kenyan Grade ${grade} ${subject}. It must practise exactly this learning outcome: ${JSON.stringify(outcome)}.
${language}
Suit a Grade ${grade} learner in length, words and topics. Use everyday Kenyan settings and only facts you are sure of. All people are invented. No links, brands, politics, violence, romance or anything unsafe for a child. Never say it is approved by KICD or KNEC, and never call it an examination.
Return only JSON:
{"title":"...","skill":"one of ${SKILL_CHOICES.join(", ")}","body":{"instructions":"one or two sentences","passage":{"title":"...","text":"..."},"listening":{"text":"..."},"items":[...],"next":"one short next step"}}
Leave out "passage" unless the questions use it; READING needs one${grade <= 3 ? ", at most 80 words" : ""}. Leave out "listening" unless the skill is LISTENING, which needs the words the learner's device will read aloud.
Give ${count} items. Kinds of item, each with "prompt" and, except WRITE and SPEAK, "explanation" (why the answer is right, one sentence):
{"type":"CHOICE","prompt":"...","options":["3 or 4 different choices"],"answer":"the correct choice, copied exactly","explanation":"..."}
{"type":"GAP","prompt":"a sentence with ___","accepted":["every correct answer, at most a few words"],"explanation":"..."}
{"type":"ORDER","prompt":"Put the words in order.","parts":["3 to 10 parts","in the correct order"],"explanation":"..."}
{"type":"MATCH","prompt":"...","pairs":[["left","right"],["...","..."]],"explanation":"..."}
${grade > 3 ? '{"type":"WRITE","prompt":"a short writing task","words":number,"include":["1 to 4 exact words the prompt tells the learner to use"],"model":"an example answer of that length that uses those exact words","checklist":["2 to 4 things to check"]}\n' : ""}{"type":"SPEAK","prompt":"something to say aloud","checklist":["2 or 3 things to check"]}
Rules: every CHOICE, GAP and ORDER has exactly one right answer that follows from the prompt, the passage or listening text, or normal Grade ${grade} knowledge. A GAP must give enough help, such as the word to change in brackets, for one answer only. Do not give an answer away in another item. Use at least three kinds. ${grade > 3 ? "At most one WRITE and one SPEAK, at the end." : "At most one SPEAK, at the end."}
${taken.length ? `Titles already used, so choose another idea: ${JSON.stringify(taken.slice(0, 40))}.\n` : ""}${wrong ? `Your last attempt was refused: ${wrong} Put that right.\n` : ""}${curriculum}`;
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const list = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
/** The AI's answer in the shape the lab stores. Unusable questions are left out; `problems` judges what remains. */
export function fromWriter(grade: number, subject: string, value: unknown): { title: string; skill: Skill; body: Body } {
  const v = (value ?? {}) as Record<string, any>, b = (v.body ?? {}) as Record<string, any>, skill = str(v.skill).toUpperCase() as Skill;
  const items = (Array.isArray(b.items) ? b.items : []).flatMap((q: any): Item[] => {
    const base = { id: "", prompt: str(q?.prompt), ...(str(q?.hint) ? { hint: str(q.hint) } : {}) }, explanation = str(q?.explanation);
    switch (str(q?.type).toUpperCase()) {
      case "CHOICE": {
        const given = list(q.options), right = typeof q.answer === "number" ? given[q.answer] : str(q.answer), options = mixed(given, base.prompt);
        return [{ ...base, type: "CHOICE", options, answer: options.indexOf(right), explanation }];
      }
      case "GAP": return [{ ...base, type: "GAP", accepted: [...new Set(list(q.accepted))], explanation }];
      case "ORDER": return [{ ...base, type: "ORDER", parts: list(q.parts), explanation }];
      case "MATCH": return [{ ...base, type: "MATCH", pairs: (Array.isArray(q.pairs) ? q.pairs : []).map((p: unknown) => list(p)) as [string, string][], explanation }];
      case "WRITE": return [{ ...base, type: "WRITE", ...(Number.isInteger(q.words) ? { words: q.words } : {}), ...(list(q.include).length ? { include: list(q.include) } : {}), ...(str(q.model) ? { model: str(q.model) } : {}), checklist: list(q.checklist) }];
      case "SPEAK": return [{ ...base, type: "SPEAK", checklist: list(q.checklist) }];
      default: return [];
    }
  });
  const body: Body = {
    ...(subjectKey(subject) === "indigenouslanguages" ? { languageName: "Your own language" } : {}), instructions: str(b.instructions), next: str(b.next),
    ...(str(b.passage?.text) ? { passage: { ...(str(b.passage.title) ? { title: str(b.passage.title) } : {}), text: str(b.passage.text) } } : {}),
    ...(str(b.listening?.text) ? { listening: { text: str(b.listening.text) } } : {}), items: [],
  };
  // One bad question must not lose the good ones.
  const alone = (q: Item) => !problems(grade, subject, "GRAMMAR", { ...body, instructions: "Fixed text.", next: "Fixed text.", passage: undefined, listening: undefined, items: [{ ...q, id: "q1" }] }).length;
  body.items = items.filter(alone).slice(0, grade <= 3 ? 6 : 10).map((q, i) => ({ ...q, id: `q${i + 1}` }));
  return { title: str(v.title), skill, body };
}

const closed = (body: Body) => body.items.filter(isClosed);
/** Why an activity by AI cannot be used. An empty text means it may go on. */
export function refused(grade: number, subject: string, a: { title: string; skill: Skill; body: Body }): string {
  const all = `${a.title} ${JSON.stringify(a.body)}`, count = closed(a.body).length;
  const out = [
    ...(a.title.length < 3 || a.title.length > 160 ? ["The title is missing or too long."] : []), ...(SKILL_CHOICES.includes(a.skill) ? [] : ["The skill is not one of the list."]),
    ...problems(grade, subject, a.skill, a.body), ...(count < fewest(grade) ? [`Only ${count} usable questions had one right answer; at least ${fewest(grade)} are needed.`] : []),
    ...(/https?:|www\.|<\s*\/?\s*[a-z]+[^>]*>|javascript:/i.test(all) ? ["It contains a link or code."] : []),
    ...(/\b(?:approved|endorsed|certified)\s+by\s+(?:the\s+)?(?:KICD|KNEC)\b/i.test(all) ? ["It claims official approval."] : []),
  ];
  return [...new Set(out)].join(" ");
}

/** The activity without its answers, for a second request that must reach the same answers by itself. */
export function solverPrompt(grade: number, subject: string, body: Body) {
  const seen = forLearner({ ...body, items: closed(body) });
  return `You are checking a Kenyan Grade ${grade} ${subject} activity. Answer every question yourself, carefully. If a question is unclear, wrong, or has more than one right answer, answer it with null.
Return only JSON {"answers":{"<question id>": answer}}. CHOICE: the correct option, copied exactly. GAP: the missing words. ORDER: the parts, copied exactly, as a list in the correct order. MATCH: a list with the matching "right" text for each "left", in the order of "left".
${JSON.stringify({ passage: seen.passage, listening: seen.listening, questions: seen.items.map(({ hint: _hint, ...q }) => q) })}`;
}
/** Keeps the closed questions the second request answered in full agreement, and every open one. */
export function agreed(body: Body, value: unknown): Body {
  const given = ((value as { answers?: Record<string, unknown> } | null)?.answers ?? {}) as Record<string, unknown>;
  const answers = Object.fromEntries(body.items.map((q) => [q.id, q.type === "CHOICE" ? q.options.indexOf(str(given[q.id])) : given[q.id]]));
  const results = mark(body, cleanAnswers(body, answers)).items;
  return { ...body, items: body.items.filter((q) => !isClosed(q) || results[q.id].correct) };
}

import { Body, checkWriting, cleanAnswers, forLearner, isLanguageSubject, mark, mixed, problems, unanswered } from "./language-lab.engine";
import { agreed, fromWriter, languageLimit, refused, solverPrompt, writerPrompt } from "./language-lab.writer.policy";

const body: Body = {
  instructions: "Answer every question.", next: "Try the writing activity.", passage: { text: "A fixture passage." },
  items: [
    { id: "a", type: "CHOICE", prompt: "Pick two", options: ["one", "two"], answer: 1, explanation: "Because it is two." },
    { id: "b", type: "GAP", prompt: "Je suis ___", accepted: ["fatigué"], explanation: "Agreement with je." },
    { id: "c", type: "ORDER", prompt: "Order it", parts: ["I", "am", "here"], explanation: "Subject comes first." },
    { id: "d", type: "MATCH", prompt: "Match", pairs: [["cat", "paka"], ["dog", "mbwa"], ["cow", "ng'ombe"]], explanation: "Animal names." },
    { id: "e", type: "WRITE", prompt: "Write", words: undefined, model: "Secret example words.", include: ["words"], checklist: ["I used full stops"] },
    { id: "f", type: "SPEAK", prompt: "Say it", checklist: ["I spoke clearly", "I spoke slowly"] },
  ],
};
const good = { a: 1, b: " Fatigué. ", c: ["I", "am", "here"], d: ["paka", "mbwa", "ng'ombe"], e: { text: "My words", checks: [0] }, f: { done: true, checks: [1] } };

describe("Language Lab engine", () => {
  it("marks everything a rule can mark, and never scores speaking", () => {
    expect(mark(body, good)).toMatchObject({ score: 7, max: 9 }); // "My words" is too short and has no full stop, but uses the word asked for.
    expect(Object.keys(mark(body, good).items)).toEqual(["a", "b", "c", "d", "e"]);
    expect(mark(body, { a: 0, d: ["paka", "ng'ombe", "mbwa"] })).toMatchObject({ score: 1, max: 9 });
  });
  it("checks writing for length, the words asked for and sentences, and says so", () => {
    const task = { id: "w", type: "WRITE" as const, prompt: "Write", words: 10, include: ["marché", "ng'ombe"], model: "Example.", checklist: ["x"] };
    const good = checkWriting(task, "Je vais au marché. Je vois une ng’ombe.");
    expect(good).toMatchObject({ correct: true, points: 4, max: 4, answer: "Example." });
    expect(good.explanation).toMatch(/Compare your meaning/);
    const poor = checkWriting(task, "marchés");
    expect(poor).toMatchObject({ points: 0, max: 4 }); expect(poor.explanation).toMatch(/at least 6 words; you have 1.*use “marché”.*capital letter/);
    expect(checkWriting({ ...task, words: 8, include: ["学生"] }, "我是学生。他也是学生。")).toMatchObject({ correct: true });
    expect(checkWriting({ ...task, words: 4, include: ["كتاب"] }, "قَرَأْتُ كِتَابًا فِي الْمَكْتَبَةِ.")).toMatchObject({ correct: true });
    expect(checkWriting({ ...task, include: ["a+b (c)"] }, "x").max).toBe(3);
  });
  it("tells a learner when only the accents are wrong, and gives no mark for it", () => {
    expect(mark(body, { b: "fatigue" }).items.b).toMatchObject({ correct: false, note: expect.stringMatching(/accents/) });
    expect(mark(body, { b: "content" }).items.b.note).toBeUndefined();
  });
  it("accepts Arabic with or without vowel marks and curly or straight apostrophes", () => {
    const one = (accepted: string, given: string) => mark({ ...body, items: [{ id: "x", type: "GAP", prompt: "?", accepted: [accepted], explanation: "Fixture." }] }, { x: given }).score;
    expect([one("كِتَابٌ", "كتاب"), one("ng'ombe", "Ng’ombe"), one("你好", "你好。"), one("كتاب", "باب")]).toEqual([1, 1, 1, 0]);
  });
  it("sends learners no answer, pair, order or explanation", () => {
    const sent = JSON.stringify(forLearner(body));
    for (const secret of ["answer", "accepted", "explanation", "pairs", "fatigué", "Because it is two", "Try the writing", "Secret example"]) expect(sent).not.toContain(secret);
    const order = forLearner(body).items[2] as unknown as { parts: string[] };
    expect(order.parts).not.toEqual(["I", "am", "here"]); expect([...order.parts].sort()).toEqual(["I", "am", "here"].sort());
  });
  it("never shows a mixed list in its correct order", () => {
    for (let i = 0; i < 300; i++) for (const n of [2, 3, 5]) { const list = Array.from({ length: n }, (_, k) => `w${k}`); expect(mixed(list, `s${i}`)).not.toEqual(list); }
    expect(mixed(["a", "a"], "x")).toEqual(["a", "a"]);
  });
  it("keeps only answers that fit, and lists what is unanswered", () => {
    expect(cleanAnswers(body, { a: 9, b: 5, c: ["you"], d: ["paka"], e: "x", f: { done: "yes", checks: [7, 1, 1] }, __proto__: { a: 1 }, z: 1 })).toEqual({ f: { done: false, checks: [1] } });
    expect(unanswered(body, {})).toEqual([1, 2, 3, 4, 5, 6]);
    expect(unanswered(body, cleanAnswers(body, good))).toEqual([]);
    expect(unanswered(body, { ...good, d: ["paka", null, "mbwa"] })).toEqual([4]);
  });
  it("refuses unclear, unsafe or unsuitable activities", () => {
    const check = (over: object, grade = 8, subject = "French", skill = "READING") => problems(grade, subject, skill, { ...body, ...over }).join(" ");
    expect(check({})).toBe("");
    expect(check({}, 8, "Physics")).toMatch(/not a language subject/);
    expect(check({}, 8, "Indigenous Languages")).toMatch(/Name the language/);
    expect(check({ passage: undefined })).toMatch(/needs a passage/);
    expect(check({}, 8, "French", "LISTENING")).toMatch(/words to listen/);
    expect(check({}, 8, "Kenyan Sign Language", "SIGNING")).toMatch(/needs a video/);
    expect(check({ video: { url: "http://x.test/a", description: "A fixture video." } })).toMatch(/https/);
    expect(check({}, 2, "English")).toMatch(/write on paper/);
    expect(check({ items: [{ ...body.items[0], answer: 5 }] })).toMatch(/correct choice/);
    expect(check({ items: [{ ...body.items[0], options: ["two", "two "] }] })).toMatch(/same/);
    expect(check({ items: [{ ...body.items[0], options: ["juma anaishi.", "Juma anaishi."] }] })).toBe("");
    expect(check({ items: [body.items[0], body.items[0]] })).toMatch(/repeated/);
    expect(check({ script: "x" })).toMatch(/Unknown part/);
    for (const bad of [null, [], "x", { items: [null] }, { ...body, items: [{ id: "q", type: "MATCH", pairs: 3 }] }]) expect(problems(8, "French", "READING", bad).length).toBeGreaterThan(0);
  });
  it("knows the curriculum's language subjects by any spelling", () => {
    for (const s of ["Fasihi ya Kiswahili", "Literature in English", "Indigenous Language", "Mandarin (Chinese)", "Kenyan Sign Language"]) expect(isLanguageSubject(s)).toBe(true);
    for (const s of ["Mathematics", "constructor", "", null]) expect(isLanguageSubject(s)).toBe(false);
  });
});

describe("Rules for activities written by AI", () => {
  const made = (over: object = {}) => ({ title: "Visawe", skill: "vocabulary", body: { instructions: "Jibu maswali yote.", next: "Soma tena.", items: [
    { type: "choice", prompt: "Kisawe cha haraka?", options: ["upesi", "polepole", "kimya"], answer: "upesi", explanation: "Maana ni moja." },
    { type: "CHOICE", prompt: "Broken", options: ["a", "b"], answer: "c", explanation: "Not a choice." },
    { type: "GAP", prompt: "Mtu wa kusoma ni ___.", accepted: ["msomaji"], explanation: "Soma huwa msomaji." },
    { type: "ORDER", prompt: "Panga.", parts: ["Juma", "anasoma", "kitabu"], explanation: "Nafsi huja kwanza." },
    { type: "MATCH", prompt: "Oanisha.", pairs: [["paa", "swala"], ["kitabu", "buku"]], explanation: "Maana sawa." },
    { type: "WRITE", prompt: "Andika sentensi ukitumia upesi.", words: 5, include: ["upesi"], model: "Juma alikimbia upesi hadi shuleni.", checklist: ["Nimetumia upesi"] },
  ], ...over } });
  it("keeps good questions, drops broken ones and never leaves the answer first by habit", () => {
    const a = fromWriter(8, "Kiswahili", made());
    expect(refused(8, "Kiswahili", a)).toBe("");
    expect(a.body.items.map((q) => [q.id, q.type])).toEqual([["q1", "CHOICE"], ["q2", "GAP"], ["q3", "ORDER"], ["q4", "MATCH"], ["q5", "WRITE"]]);
    const q = a.body.items[0] as any; expect(q.options[q.answer]).toBe("upesi"); expect(q.options).not.toEqual(["upesi", "polepole", "kimya"]);
    for (const bad of [null, "x", { body: 3 }, { body: { items: "x" } }]) expect(refused(8, "Kiswahili", fromWriter(8, "Kiswahili", bad))).not.toBe("");
  });
  it("refuses links, claims of approval and too few questions", () => {
    const why = (over: object) => refused(8, "Kiswahili", fromWriter(8, "Kiswahili", made(over)));
    expect(why({ next: "Tazama https://x.test sasa" })).toMatch(/link/);
    expect(why({ next: "This is approved by KICD." })).toMatch(/official approval/);
    expect(why({ items: made().body.items.slice(0, 3) })).toMatch(/Only 2 usable/);
  });
  it("hides every answer from the second reader and drops what it disputes", () => {
    const { body } = fromWriter(8, "Kiswahili", made()), prompt = solverPrompt(8, "Kiswahili", body);
    expect(prompt).not.toMatch(/msomaji|explanation|Maana sawa|alikimbia/);
    const yes = { q1: "upesi", q2: "Msomaji", q3: ["Juma", "anasoma", "kitabu"], q4: ["swala", "buku"] };
    expect(agreed(body, { answers: yes }).items).toHaveLength(5);
    expect(agreed(body, { answers: { ...yes, q2: null, q4: ["buku", "swala"] } }).items.map((q) => q.id)).toEqual(["q1", "q3", "q5"]);
    expect(agreed(body, null).items.map((q) => q.id)).toEqual(["q5"]);
  });
  it("asks for no words in an indigenous language, and has a limit that can be switched off", () => {
    expect(writerPrompt(5, "Indigenous Languages", "o", "", [])).toMatch(/never write words in any of them/);
    const was = process.env.LANGUAGE_LAB_MONTHLY_USD;
    for (const [v, n] of [["", 5], ["0", 0], ["2.5", 2.5], ["x", 5], ["-1", 5]] as const) { process.env.LANGUAGE_LAB_MONTHLY_USD = v; expect(languageLimit()).toBe(n); }
    if (was === undefined) delete process.env.LANGUAGE_LAB_MONTHLY_USD; else process.env.LANGUAGE_LAB_MONTHLY_USD = was;
  });
});

import { Body, cleanAnswers, forLearner, isLanguageSubject, mark, mixed, problems, unanswered } from "./language-lab.engine";

const body: Body = {
  instructions: "Answer every question.", next: "Try the writing activity.", passage: { text: "A fixture passage." },
  items: [
    { id: "a", type: "CHOICE", prompt: "Pick two", options: ["one", "two"], answer: 1, explanation: "Because it is two." },
    { id: "b", type: "GAP", prompt: "Je suis ___", accepted: ["fatigué"], explanation: "Agreement with je." },
    { id: "c", type: "ORDER", prompt: "Order it", parts: ["I", "am", "here"], explanation: "Subject comes first." },
    { id: "d", type: "MATCH", prompt: "Match", pairs: [["cat", "paka"], ["dog", "mbwa"], ["cow", "ng'ombe"]], explanation: "Animal names." },
    { id: "e", type: "WRITE", prompt: "Write", checklist: ["I used full stops"] },
    { id: "f", type: "SPEAK", prompt: "Say it", checklist: ["I spoke clearly", "I spoke slowly"] },
  ],
};
const good = { a: 1, b: " Fatigué. ", c: ["I", "am", "here"], d: ["paka", "mbwa", "ng'ombe"], e: { text: "My words", checks: [0] }, f: { done: true, checks: [1] } };

describe("Language Lab engine", () => {
  it("marks closed answers only and never scores writing or speaking", () => {
    expect(mark(body, good)).toMatchObject({ score: 6, max: 6 });
    expect(Object.keys(mark(body, good).items)).toEqual(["a", "b", "c", "d"]);
    expect(mark(body, { a: 0, d: ["paka", "ng'ombe", "mbwa"] })).toMatchObject({ score: 1, max: 6 });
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
    for (const secret of ["answer", "accepted", "explanation", "pairs", "fatigué", "Because it is two", "Try the writing"]) expect(sent).not.toContain(secret);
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

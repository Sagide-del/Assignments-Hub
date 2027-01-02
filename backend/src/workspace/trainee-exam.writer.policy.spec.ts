import { agreedQuestions, codePrefix, examSolverPrompt, examWriterPrompt, fromExamWriter, shuffledAll, tidyTopic, topicKey } from "./trainee-exam.writer.policy";

// Every question here is made up.
const option = (text: string, right = false) => ({ text, right, note: "SECRET note" });
const one = (over: object = {}) => ({ level: "APPLY", kind: "ONE", case: "A fixture class has a fixture problem.", text: "What is best?", why: "SECRET fixture reason.", options: [option("good", true), option("bad a"), option("bad b"), option("bad c")], ...over });
const read = (...questions: object[]) => fromExamWriter({ questions }, "S", "T", []);

describe("trainee examination writer rules", () => {
  it("shows curriculum topic names cleanly and matches them whatever their number or hours", () => {
    expect(["1.1 Background to inclusive Education. (2 hours)", "2.4 Learners with Disabilities- Visual Impairments. 3 hours", "2.5 Learners with disorders. (1 hour)."].map(tidyTopic)).toEqual(["Background to inclusive Education", "Learners with Disabilities: Visual Impairments", "Learners with disorders"]);
    expect(topicKey("3.2 Curriculum differentiation (1 hr )")).toBe(topicKey("Curriculum Differentiation"));
    expect([codePrefix("Inclusive Education"), codePrefix("Mathematics"), codePrefix("Art & Craft")]).toEqual(["IE", "MATH", "AC"]);
  });
  it("keeps good questions and refuses unsafe, unfair, repeated or broken ones", () => {
    const r = read(one(), one(), one({ case: undefined }), one({ case: "Another fixture class with a link https://x.test." }), one({ case: "A third fixture class asks.", text: "Is this KNEC paper hard?" }), one({ case: "A fourth fixture class here.", options: [option("good ".repeat(14), true), option("bad a"), option("bad b")] }), { level: "APPLY" });
    expect(r.questions).toHaveLength(1); expect(r.problems).toHaveLength(6);
    expect(fromExamWriter({ questions: [one()] }, "S", "T", ["A fixture class has a fixture problem. What is best?"]).questions).toEqual([]);
    for (const bad of [null, {}, { questions: "x" }]) expect(fromExamWriter(bad, "S", "T", []).problems).toHaveLength(1);
  });
  it("hides the answers from the checker and keeps only full agreement", () => {
    const list = shuffledAll(read(one(), one({ kind: "MANY", case: "Many fixture classes ask this.", options: [option("good 1", true), option("good 2", true), option("bad")] }), { level: "REMEMBER", kind: "MATCH", text: "Match the fixtures.", why: "SECRET fixture reason.", pairs: [["a", "1"], ["b", "2"], ["c", "3"]] }, { level: "APPLY", kind: "ORDER", text: "Order the fixtures.", why: "SECRET fixture reason.", steps: ["x", "y", "z"] }, { level: "CREATE", kind: "WRITTEN", case: "A written fixture case here.", text: "Plan a lesson.", why: "SECRET fixture reason.", points: ["p", "q", "r"] }).questions, Math.random);
    expect(list).toHaveLength(5); expect(examSolverPrompt("Fixture", list)).not.toMatch(/SECRET|"key"|"right"/);
    const right = Object.fromEntries(list.map((q) => [q.code, q.key.map((k) => "ABCDEFG"[k])]));
    expect(agreedQuestions(list, { answers: right })).toHaveLength(5);
    expect(agreedQuestions(list, { answers: { ...right, [list[1].code]: right[list[1].code].slice(0, 1), [list[0].code]: null } })).toHaveLength(3);
    for (const bad of [null, {}, { answers: { [list[0].code]: ["Z"] } }, { answers: { [list[0].code]: [1] } }]) expect(agreedQuestions(list, bad).map((q) => q.kind)).toEqual(["WRITTEN"]);
  });
  it("asks for cases, several thinking levels and no official claims", () => {
    const p = examWriterPrompt("Fixture", "Topic", "OUTCOMES", ["Asked before"], "Too long."); for (const x of ["case", "EVALUATE", "KNEC", "Asked before", "Too long.", "OUTCOMES"]) expect(p).toContain(x);
  });
});

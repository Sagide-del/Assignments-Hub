import assert from "node:assert/strict";
import test from "node:test";
import { loadTypeScript } from "./load-typescript.mjs";
const { SaveQueue, ChangedElsewhere } = await loadTypeScript(new URL("../src/features/student/language-lab/save-queue.ts", import.meta.url));
const { directionOf, firstUnanswered, isAnswered, lettersFor, remaining, wordCount } = await loadTypeScript(new URL("../src/features/student/language-lab/language.ts", import.meta.url));

/** A small stand-in for the server, with the same revision rule. */
function server(over = {}) {
  const s = { work: null, log: [], loseReply: false };
  const change = (kind) => async (id, revision, answers) => {
    s.log.push([kind, revision]);
    await new Promise((r) => setTimeout(r, kind === "save" ? 5 : 1));
    if (s.work.status !== "IN_PROGRESS" || s.work.revision !== revision) throw { status: 409 };
    s.work = { ...s.work, answers, revision: revision + 1, status: kind === "submit" ? "COMPLETED" : "IN_PROGRESS" };
    if (s.loseReply) { s.loseReply = false; throw { status: undefined }; }
    return s.work;
  };
  s.calls = { start: async () => { s.log.push(["start"]); return (s.work ??= { id: "w", revision: 0, answers: {}, status: "IN_PROGRESS" }); }, save: change("save"), submit: change("submit"), latest: async () => s.work, status: (e) => e.status, ...over };
  return s;
}
test("starts work once and sends saves in order, ending with the submission", async () => {
  const s = server(), q = new SaveQueue(s.calls, null);
  await Promise.all([q.save({ a: 1 }), q.save({ a: 2 }), q.submit({ a: 3 })]);
  assert.deepEqual(s.log, [["start"], ["save", 0], ["save", 1], ["submit", 2]]);
  assert.deepEqual([s.work.answers, s.work.status], [{ a: 3 }, "COMPLETED"]);
});
test("recovers when a save or submission arrived but its reply was lost", async () => {
  const s = server(), q = new SaveQueue(s.calls, null);
  s.loseReply = true; await assert.rejects(q.save({ a: 1, b: { y: 1, x: 2 } })); assert.equal((await q.save({ b: { x: 2, y: 1 }, a: 1 })).revision, 1);
  s.loseReply = true; await assert.rejects(q.submit({ a: 1 })); assert.equal((await q.submit({ a: 1 })).status, "COMPLETED");
});
test("never overwrites newer answers from another tab", async () => {
  const s = server(), one = new SaveQueue(s.calls, null), two = new SaveQueue(s.calls, null);
  await one.save({ a: 1 });
  await assert.rejects(two.save({ a: 2 }), ChangedElsewhere);
  const three = new SaveQueue(s.calls, { id: "w", revision: 0 }); await assert.rejects(three.save({ a: 3 }), ChangedElsewhere);
  assert.deepEqual(s.work.answers, { a: 1 });
});
test("keeps working after a failed request", async () => {
  let fail = true; const s = server(); const save = s.calls.save; s.calls.save = (...a) => (fail ? Promise.reject({ status: 500 }) : save(...a));
  const q = new SaveQueue(s.calls, null); await assert.rejects(q.save({ a: 1 })); fail = false; assert.equal((await q.save({ a: 2 })).revision, 1);
});
test("finds the first unanswered question of every type", () => {
  const items = [{ id: "a", type: "CHOICE" }, { id: "b", type: "GAP" }, { id: "c", type: "ORDER", parts: ["x", "y", "x"] }, { id: "d", type: "MATCH" }, { id: "e", type: "WRITE" }, { id: "f", type: "SPEAK" }];
  const steps = [["a", 0], ["b", "oui"], ["c", ["x", "y", "x"]], ["d", ["p", "q"]], ["e", { text: "Hi" }], ["f", { done: true }]], answers = {};
  steps.forEach(([id, v], i) => { assert.equal(firstUnanswered(items, answers), i); answers[id] = v; });
  assert.equal(firstUnanswered(items, answers), null);
  assert.equal(firstUnanswered(items, { ...answers, d: ["p", null] }), 3);
});
test("handles writing direction, extra letters, repeated words and word counts", () => {
  assert.deepEqual([directionOf("ar"), directionOf("sw-KE"), directionOf(null)], ["rtl", "ltr", "ltr"]);
  assert(lettersFor("fr-FR").includes("é") && lettersFor("de-DE").includes("ß") && !lettersFor("sw-KE").length);
  assert.deepEqual(remaining(["the", "cat", "the"], ["the"]), ["cat", "the"]);
  assert.deepEqual([wordCount("  one two\nthree "), wordCount("")], [3, 0]);
});
const { blankBody, bodyToDraft, draftToBody } = await loadTypeScript(new URL("../src/features/platform-admin/language-lab-draft.ts", import.meta.url));
test("the administrator's editor keeps an activity unchanged when nothing is edited", () => {
  const body = { languageName: "Dholuo", languageTag: "luo", instructions: "Read.", next: "Go on.", passage: { title: "T", text: "P", source: "S" }, listening: { text: "L" }, video: { url: "https://x.test/v", description: "D" }, items: [
    { id: "q1", type: "CHOICE", prompt: "a", hint: "h", explanation: "e", options: ["x", "y"], answer: 1 }, { id: "q2", type: "GAP", prompt: "b", explanation: "e", accepted: ["m", "n"] },
    { id: "q3", type: "ORDER", prompt: "c", explanation: "e", parts: ["1", "2", "3"], also: [["2", "1", "3"]] }, { id: "q4", type: "MATCH", prompt: "d", explanation: "e", pairs: [["cat", "paka"], ["2", "1 + 1 = 2"]] },
    { id: "q5", type: "WRITE", prompt: "e", checklist: ["c"], words: 50, lines: 8, include: ["m", "n"], model: "One.\nTwo." }, { id: "q6", type: "SIGN", prompt: "f", checklist: ["c"] }] };
  assert.deepEqual(draftToBody(bodyToDraft(body)), body);
});
test("a choice question without exactly one starred answer is refused by the server", () => {
  const with_ = (lines) => draftToBody({ ...blankBody(), items: [{ type: "CHOICE", prompt: "a", hint: "", explanation: "e", words: "", extra: {}, lines }] }).items[0].answer;
  assert.deepEqual([with_("a\n* b"), with_("a\nb"), with_("* a\n* b")], [1, -1, -1]);
});
test("knows which kinds of question are answered", () => {
  const cases = [[{ type: "CHOICE" }, 0, undefined], [{ type: "GAP" }, "va", "  "], [{ type: "ORDER", parts: ["a", "b"] }, ["a", "b"], ["a"]], [{ type: "MATCH" }, ["x", "y"], ["x", null]], [{ type: "WRITE" }, { text: "Oui" }, { checks: [0] }], [{ type: "SPEAK" }, { done: true }, { checks: [0] }]];
  for (const [q, yes, no] of cases) assert.deepEqual([isAnswered(q, yes), isAnswered(q, no)], [true, false], q.type);
});

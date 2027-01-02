import { Answers, ExamQuestion, KINDS, LEVELS, Level, PAPER_SIZE, advise, band, buildPaper, confidence, fits, marks, mastery, minutesFor, mix, readQuestion, share, verdict } from "./trainee-exam.policy";

// Made-up questions only. Real examination questions are never kept in this repository.
const one = (code: string, topic = "Topic A", level: Level = "APPLY") => ({ code, strand: "1.0 Strand", topic, level, kind: "ONE", text: "Which one is right here?", why: "Because this is a fixture.", options: ["w", "x", "y", "z"].map((t, i) => ({ text: `Choice ${t}`, right: i === 0, note: "A fixture note." })) });
const read = (raw: object) => { const q = readQuestion(raw); if (typeof q === "string") throw Error(q); return q; };
const many = read({ ...one("FX-1"), kind: "MANY", options: ["a", "b", "c", "d"].map((t, i) => ({ text: t, right: i < 2, note: "A note." })) });
const order = read({ ...one("FX-2"), kind: "ORDER", steps: ["first", "second", "third", "fourth"] });
const match = read({ ...one("FX-3"), kind: "MATCH", pairs: [["a", "1"], ["b", "2"], ["c", "3"]] });
const written = read({ ...one("FX-999"), kind: "WRITTEN", level: "CREATE", points: ["one", "two", "three"] });
const seq = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]; };

describe("trainee examination rules", () => {
  it("refuses questions that could not be marked fairly", () => {
    const q = one("FX-9");
    for (const [bad, why] of [
      [{ ...q, code: "x" }, /code/], [{ ...q, level: "HARD" }, /level/], [{ ...q, text: "<b>Which is it?</b>" }, /HTML/], [{ ...q, why: "" }, /explanation/],
      [{ ...q, options: q.options.map((o) => ({ ...o, right: true })) }, /exactly one/], [{ ...q, options: q.options.map((o) => ({ ...o, text: "Same" })) }, /different/],
      [{ ...q, options: q.options.map(({ text, right }) => ({ text, right })) }, /note/], [{ ...q, kind: "MANY" }, /two right/], [{ ...q, kind: "ORDER", steps: ["a"] }, /steps/], [{ ...q, kind: "MATCH", pairs: [["a", "1"]] }, /pairs/], [null, /code/],
    ] as const) expect(readQuestion(bad)).toMatch(why);
  });
  it("moves the key with the choices, whatever the order", () => {
    for (let n = 0; n < 200; n++) {
      expect(share(many, { value: many.key })).toBe(1);
      for (const q of [read(one("FX-5")), many, order, match]) { const m = mix(q, Math.random); expect(m.key.map((i) => m.options[i]).sort()).toEqual(q.key.map((i) => q.options[i]).sort()); expect(share(m, { value: m.key })).toBe(1); if (m.notes) expect(m.notes.length).toBe(m.options.length); }
      const steps = mix(order, Math.random); expect(steps.key.map((i) => steps.options[i])).toEqual(order.options); expect(steps.options).not.toEqual(order.options);
    }
  });
  it("gives part marks without rewarding choosing everything", () => {
    expect(share(many, { value: [0] })).toBe(0.5); expect(share(many, { value: [0, 2] })).toBe(0); expect(share(many, { value: [0, 1, 2, 3] })).toBe(0);
    expect(share(order, { value: [0, 1, 3, 2] })).toBe(0.5); expect(share(match, { value: [0, -1, -1] })).toBeCloseTo(1 / 3); expect(share(match, { value: [-1, -1, -1] })).toBe(0); expect(share(written, { text: "Words" })).toBe(0);
  });
  it("accepts only answers the question can have", () => {
    const q = read(one("FX-5"));
    for (const [x, a, ok] of [[q, { value: [1] }, true], [q, { value: [] }, true], [q, { value: [0, 1] }, false], [q, { value: [4] }, false], [q, { value: [1.5] }, false], [q, { text: "a" }, false], [many, { value: [1, 1] }, false], [order, { value: [0, 1] }, false], [match, { value: [0, 0, -1] }, true], [match, { value: [0] }, false], [written, { text: "x".repeat(6001) }, false], [written, { value: [0] }, false]] as [ExamQuestion, Answers[string], boolean][]) expect(fits(x, a)).toBe(ok);
  });
  it("separates knowledge, lucky guesses and mistaken ideas", () => {
    const q = read(one("FX-5"));
    expect(verdict(q, { value: [0], sure: "CERTAIN" })).toBe("KNOWN"); expect(verdict(q, { value: [0], sure: "GUESS" })).toBe("LUCKY"); expect(verdict(q, { value: [1], sure: "CERTAIN" })).toBe("MISTAKEN"); expect(verdict(q, { value: [1], sure: "GUESS" })).toBe("GAP"); expect(verdict(q, undefined)).toBe("BLANK"); expect(verdict(many, { value: [0], sure: "CERTAIN" })).toBe("PART");
  });
  const levels: Level[] = ["REMEMBER", "UNDERSTAND", "APPLY", "ANALYZE", "EVALUATE"];
  const pool = Array.from({ length: 20 }, (_, t) => levels.map((l, i) => read(one(`FX-${t * 5 + i + 1}`, `Topic ${t}`, l)))).flat().concat(written);
  it("balances every paper by topic and by thinking level, mostly above recall", () => {
    for (let n = 0; n < 30; n++) {
      const paper = buildPaper(pool, new Map(), "FULL", Math.random), objective = paper.filter((q) => q.kind !== "WRITTEN"), topics = objective.map((q) => q.topic), count = (l: Level) => objective.filter((q) => q.level === l).length;
      expect(objective).toHaveLength(PAPER_SIZE("FULL")); expect(new Set(paper.map((q) => q.code)).size).toBe(paper.length); expect(new Set(topics).size).toBe(20); expect(Math.max(...topics.map((t) => topics.filter((x) => x === t).length))).toBe(2);
      expect(count("APPLY") + count("ANALYZE") + count("EVALUATE")).toBeGreaterThanOrEqual(15); expect(paper.at(-1)!.kind).toBe("WRITTEN"); expect(minutesFor(paper, false)).toBe(50); expect(minutesFor(paper, true)).toBe(75);
    }
  });
  it("uses questions the trainee has not seen first", () => {
    const first = buildPaper(pool, new Map(), "FULL", Math.random), seen = new Map(first.map((q) => [q.code, 1]));
    expect(buildPaper(pool, seen, "FULL", Math.random).filter((q) => q.kind !== "WRITTEN" && seen.has(q.code)).length).toBeLessThanOrEqual(1);
    expect(buildPaper(pool.slice(0, 4), new Map(), "FOCUS", seq(0.3, 0.7))).toHaveLength(4);
  });
  it("claims mastery only on enough firm answers, and advises from the trainee's own answers", () => {
    const paper = pool.slice(0, 10), key = (i: number, v: number, sure: "GUESS" | "CERTAIN") : [string, Answers[string]] => [paper[i].code, { value: [v], sure }];
    const list = marks(paper, Object.fromEntries([key(0, 0, "CERTAIN"), key(1, 0, "CERTAIN"), key(2, 1, "CERTAIN"), key(3, 1, "GUESS"), key(4, 1, "GUESS"), key(5, 0, "CERTAIN"), key(6, 0, "CERTAIN"), key(7, 0, "GUESS"), key(8, 1, "GUESS")]));
    const m = mastery(list), a = m.topics.find((t) => t.topic === "Topic 0")!;
    expect(a.knowing).toEqual({ answers: 2, percent: 100, state: "SECURE" }); expect(a.using).toEqual({ answers: 3, percent: 0, state: "WEAK" });
    expect(band([])).toEqual({ answers: 0, percent: 0, state: "UNKNOWN" }); expect(band(list.slice(0, 1)).state).toBe("UNKNOWN");
    expect(band(list.slice(7, 8)).percent).toBe(0);
    expect(advise(list).map((x) => [x.title, x.topics])).toEqual([["Put these ideas right first", ["Topic 0"]], ["Study these topics again", ["Topic 1"]], ["Work through more classroom cases", []]]);
    expect(advise(marks(pool.slice(5, 6), { [pool[5].code]: { value: [0], sure: "GUESS" } })).map((x) => x.title)).toContain("Check what you guessed");
    // Unsure and wrong, or left blank, still leads to clear advice.
    expect(advise(marks(pool.slice(0, 2), { [pool[0].code]: { value: [1], sure: "GUESS" } }))).toEqual([expect.objectContaining({ title: "Study these topics again", topics: ["Topic 0"] })]);
    expect(mastery(list.slice(0, 2)).topics[0].all.state).toBe("UNKNOWN"); expect(mastery(list.slice(0, 5)).topics[0].all.state).toBe("WEAK");
    expect(confidence(list).find((c) => c.sure === "CERTAIN")).toEqual({ sure: "CERTAIN", answers: 5, right: 4 });
  });
  it("names every kind and level once", () => { expect(new Set(KINDS).size).toBe(5); expect(LEVELS).toHaveLength(6); });
});

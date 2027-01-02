import { Topic, agreedCases, checkAnswer, emptyWork, focusOf, forTrainee, inStrandOrder, readTopic, review, stagesDone, topicCheckPrompt, weakSpots } from "./trainee-topic.policy";
import { fixtureTopic } from "./trainee-topic.fixture";

const topic = readTopic(fixtureTopic()) as Topic;

describe("Trainee topics", () => {
  it("refuses a topic that is incomplete, unsafe or makes an official claim", () => {
    expect(typeof topic).toBe("object");
    const t = fixtureTopic();
    expect(readTopic({ ...t, cards: t.cards.slice(0, 2) })).toMatch(/cards/);
    expect(readTopic({ ...t, aim: "See https://example.com for more of this." })).toMatch(/link/);
    expect(readTopic({ ...t, aim: "This lesson was approved by KICD for everyone." })).toMatch(/official claim/);
    expect(readTopic({ ...t, cases: [{ ...t.cases[0], choices: t.cases[0].choices.map((c) => ({ ...c, effect: "KEEPS" })) }] })).toMatch(/one that does not/);
    expect(readTopic({ ...t, clinic: [{ ...t.clinic[0], model: t.clinic[0].model.replace("because", "and").concat(" More words to be long enough.") }] })).toMatch(/its own part "Educational benefit"/);
    expect(readTopic({ ...t, recall: t.recall.map((r) => ({ ...r, card: 9 })) })).toMatch(/not there/);
  });
  it("says which parts an answer has, quotes them, and names words that are too general", () => {
    const weak = checkAnswer("Teachers should give learners with visual impairment special materials.", topic.clinic[0]);
    expect(weak.found).toEqual([]); expect(weak.missing.map((m) => m.name)).toEqual(["Strategy", "Example", "Educational benefit"]); expect(weak.vague).toEqual(["special materials"]);
    const better = checkAnswer("The teacher describes each step. The learner works at a desk.", topic.clinic[0]);
    expect(better.found).toEqual([{ name: "Strategy", quote: "The teacher describes each step." }, { name: "Example", quote: "The learner works at a desk." }]);
    expect(checkAnswer(topic.clinic[0].model, topic.clinic[0]).missing).toEqual([]);
    // A short sign is a whole word, so "so" inside another word never counts.
    expect(checkAnswer("Reasoning", { parts: [{ name: "x", hint: "", signs: ["so"] }] }).found).toEqual([]);
  });
  it("hides reasons and strong answers until the trainee has tried", () => {
    expect(JSON.stringify(forTrainee(topic, emptyWork()))).not.toMatch(/SECRET|KEEPS|tactile ruler/);
    const tried = forTrainee(topic, { ...emptyWork(), cases: { 0: [0] }, clinic: { 0: { text: "x", tries: 1, feedback: checkAnswer("x", topic.clinic[0]) } } });
    expect(JSON.stringify(tried)).toMatch(/SECRET reason.*SECRET model/);
    expect(JSON.stringify(tried)).not.toMatch(/"signs":\["tactile ruler/);
  });
  it("counts a stage only for work that was done", () => {
    expect(stagesDone(topic, emptyWork())).toEqual([]);
    expect(stagesDone(topic, { ...emptyWork(), seen: ["UNDERSTAND", "APPLY", "MASTER"], cases: { 0: [1] } })).toEqual(["UNDERSTAND", "APPLY"]);
  });
  it("moves reviews further apart when known, and brings back what was forgotten", () => {
    const now = new Date("2027-01-01T00:00:00Z"), all = (a: string) => ({ 0: a, 1: a, 2: a, 3: a }) as never, days = (w: { due: string | null }) => (Date.parse(w.due!) - now.getTime()) / 86_400_000;
    let w = review(emptyWork(), all("KNEW"), now); expect(days(w)).toBe(2);
    w = review(w, all("KNEW"), now); expect(days(w)).toBe(7); w = review(w, all("KNEW"), now); expect(days(w)).toBe(21);
    expect(days(review(w, all("PARTLY"), now))).toBe(21); expect(days(review(w, all("FORGOT"), now))).toBe(2);
    expect(weakSpots(topic, review(w, { ...(all("KNEW") as object), 3: "FORGOT" } as never, now))).toEqual([{ stage: "UNDERSTAND", card: 2, title: "Idea 3" }]);
  });
  it("keeps only the choices a second reader agrees with", () => {
    const yes = topic.cases[0].choices.map((c) => (c.effect === "KEEPS" ? "YES" : "NO"));
    expect(agreedCases(topic, { cases: [yes] })).toHaveLength(1); expect(agreedCases(topic, { cases: [yes.map(() => "YES")] })).toEqual([]); expect(agreedCases(topic, null)).toEqual([]);
    expect(topicCheckPrompt("Fixtures", topic)).not.toMatch(/KEEPS|SECRET/);
  });
  it("puts a speciality's subjects first, by name and whatever the punctuation", () => {
    expect(focusOf("SNE", ["Agriculture", "Child Development & Psychology", "Inclusive Education"])).toEqual(["Inclusive Education", "Child Development & Psychology"]);
  });
  it("lists a lesson the curriculum does not name under its own strand", () => {
    const at = (strand: string, topic: string) => ({ strand, topic });
    expect(inStrandOrder([at("2.0 Learners", "Visual"), at("3.0 Setting", "Features")], [at("Learners", "Autism"), at("Learners", "Deafblindness"), at("Other", "Extra")], (n) => n.replace(/^[\d.\s]+/, "").toLowerCase()).map((t) => t.topic))
      .toEqual(["Visual", "Autism", "Deafblindness", "Features", "Extra"]);
  });
});

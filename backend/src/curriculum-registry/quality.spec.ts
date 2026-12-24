import { shareOut } from "../question-bank/curriculum-batch.service";
import { teachingRecord } from "../workspace/coverage.service";
import { traineePriorities } from "../workspace/trainee-coach.service";
import { competenciesIn, evidenceFor } from "../career/pathway-evidence.service";
import { checkQuestion, checkSet, checkWritten, evaluate, wrongSums } from "./quality";

const trace = { level: "G6", subject: "Mathematics", outcomes: [{ id: "o1", strand: "Numbers", sub_strand: "Fractions", text: "add fractions with different denominators" }] };
const good = { questionText: "Work out 3/4 + 1/8", questionType: "MULTIPLE_CHOICE", options: ["7/8", "4/12", "1/2", "5/8"], correctAnswer: "7/8", explanation: "Change both fractions to eighths: 6/8 + 1/8 = 7/8.", points: 1 };
const said = (q: object, t: any = trace) => checkQuestion({ ...good, ...q }, t).map((f) => `${f.severity} ${f.area}`);

describe("Quality checks", () => {
  it("works out plain sums and leaves everything else alone", () => {
    expect([evaluate("2 + 3 × 4"), evaluate("1 1/2 + 1/4"), evaluate("3/4 ÷ 1/8"), evaluate("(2 + 3) x 4"), evaluate("1,200 - 300")]).toEqual([14, 1.75, 6, 20, 900]);
    expect([evaluate("2x + 3"), evaluate("5 cm"), evaluate("3 +"), evaluate("1,2"), evaluate("")]).toEqual([null, null, null, null, null]);
    expect(wrongSums("First, 12 × 5 = 60. Then 60 + 15 = 85.")).toEqual(["60 + 15 = 85"]);
    // Rounded, chained, algebraic, with units, remainders and powers.
    for (const fine of ["10 ÷ 3 = 3.33", "2 + 3 = 5 = 4 + 1", "2x + 3 = 7 so x = 2", "x − 3 = 7", "17 ÷ 5 = 3 remainder 2", "3² + 4 = 13", "sin 30 + 1 = 1.5", "5 + 5 = 2y", "2 × 3 cm = 6 cm", "1/2 of 10 = 5", "y = 4 + 2", "Ksh 1,200 + 300 = 1,500", "3 + 2² = 7"])
      expect([fine, wrongSums(fine)]).toEqual([fine, []]);
  });
  it("passes a sound question and finds each certain fault", () => {
    expect(said({})).toEqual([]);
    expect(said({ correctAnswer: "5/8", explanation: "Add them." })).toContain("PROBLEM MATHEMATICS");
    expect(said({ explanation: "6/8 + 1/8 = 6/8" })).toContain("PROBLEM MATHEMATICS");
    expect(said({}, null)).toContain("PROBLEM CURRICULUM");
    expect(said({ correctAnswer: "9" })).toContain("PROBLEM ANSWER");
    expect(said({ explanation: "" })).toContain("PROBLEM ANSWER");
    expect(said({ questionText: "Work out 3/4 + 1/8 (3 marks)" })).toContain("PROBLEM MARKS");
    expect(said({ explanation: "Same denominators [1 mark]. Fractions added [1 mark]." })).toContain("PROBLEM MARKS");
    expect(said({ questionText: "Use the diagram below to add the fractions." })).toContain("PROBLEM AMBIGUOUS");
  });
  it("asks the reviewer to look at what it cannot be certain of", () => {
    expect(said({ options: ["7/8", "14/16", "1/2", "5/8"] })).toContain("CHECK AMBIGUOUS");
    expect(said({ options: ["7/8", "1/2", "5/8", "None of the above"] })).toContain("CHECK AMBIGUOUS");
    expect(said({ questionText: "Which of these is not a fraction?" })).toContain("CHECK AMBIGUOUS");
    expect(said({ questionText: "A rope is 3 miles long. What fraction is left?" })).toContain("CHECK KENYAN_CONTEXT");
    expect(said({ questionText: "What is the the fraction of red color?" })).toEqual(expect.arrayContaining(["CHECK LANGUAGE"]));
    expect(said({ questionText: "Name a river in Kenya", explanation: "The Tana flows to the sea.", options: ["Tana", "Nile", "Congo", "Niger"], correctAnswer: "Tana" })).toContain("CHECK COMPETENCY");
    expect(said({ questionText: `Fractions ${"are used by people who share things every day at home ".repeat(5)}?` })).toContain("CHECK AGE");
  });
  it("finds repeats and poor balance in a set", () => {
    const row = (id: number, questionText: string, extra = {}) => ({ ...good, id, questionText, trace, bloomLevel: "REMEMBER", ...extra });
    const same = checkSet([row(1, "Add these fractions of maize carefully: 1/2 and 1/4"), row(2, "Add these fractions of maize carefully: 1/2 and 1/4!"), row(3, "Add these fractions of maize carefully: 2/3 and 1/6"), row(4, "Now add these fractions of maize carefully: 1/2 and 1/4")]);
    expect([...same.repeats].map(([id, f]) => [id, f.severity])).toEqual([[2, "PROBLEM"], [4, "CHECK"]]);
    const many = checkSet(Array.from({ length: 12 }, (_, i) => row(i, `Fixture ${i}`)), [{ id: "o1", text: "" }, { id: "o2", text: "" }]);
    expect(many.set.map((f) => f.area).sort()).toEqual(["AMBIGUOUS", "CURRICULUM", "DIFFICULTY"]);
  });
  it("checks a document's marks, sections and sums", () => {
    const paper = (scheme: string) => ({ type_code: "EXAMINATIONS", level: "G6", body: `## Instructions\n\nAnswer every question about fractions.\n\n## Questions\n\n1. Add the fractions. (2 marks)\n2. Compare the denominators. (3 marks)\n\n## Marking scheme\n\n${scheme}` });
    expect(checkWritten(paper("1. 1/2 + 1/4 = 3/4 (2 marks)\n2. Any correct comparison (3 marks)"), trace)).toEqual([]);
    expect(checkWritten(paper("1. 1/2 + 1/4 = 2/6 (2 marks)\n2. Any answer (2 marks)"), trace).map((f) => f.area).sort()).toEqual(["MARKS", "MATHEMATICS"]);
    expect(checkWritten(paper(""), trace)).toContainEqual(expect.objectContaining({ area: "CONTENT", severity: "PROBLEM" }));
  });
});

describe("Shares, records and priorities", () => {
  it("shares a total over the whole subject", () => {
    expect(shareOut(3, 10)).toEqual([4, 3, 3]);
    expect(shareOut(32, 5).filter(Boolean)).toHaveLength(5);
    expect(shareOut(32, 30, 10).filter(Boolean)).toEqual([10, 10, 10]);
    for (const [n, t, p] of [[2, 30, 10], [7, 100, undefined], [32, 100, undefined], [1, 5, undefined], [5, 25, 10]] as const) expect(shareOut(n, t, p).reduce((a, b) => a + b, 0)).toBe(t);
    expect(shareOut(0, 5)).toEqual([]);
  });
  it("counts only what the teacher recorded, latest first, and never a plan", () => {
    const e = (date: string, id: string, status: any) => ({ date, assignment_id: "a", outcomes: [{ id, status }] });
    const { taught, planned } = teachingRecord([e("2027-02-02", "x", "TAUGHT"), e("2027-01-02", "x", "PARTIAL"), e("2027-03-02", "x", "RETEACH"), e("2027-01-02", "y", "PLANNED")]);
    expect(taught.get("x")).toEqual({ teaching: "RETEACH", date: "2027-03-02" });
    expect([taught.has("y"), planned.has("y")]).toEqual([false, true]);
  });
  it("puts a trainee's own request for help first", () => {
    const t = (topic: string, rating: any, studied = false) => ({ topic, rating, studied });
    expect(traineePriorities([t("sure", "SURE"), t("studied", null, true), t("new", null), t("partly", "PARTLY"), t("help", "HELP")]).map((x) => x.topic)).toEqual(["help", "partly", "new", "studied"]);
  });
  it("adds evidence to a pathway only from enough marked answers", () => {
    const row = (sub_strand: string, state: any, percent: number, answers = 5) => ({ level: "G9", subject: "Mathematics", strand: "S", sub_strand, answers, percent, learners: 1, state, outcomes: [] });
    const e = { rows: [row("Algebra", "SECURE", 90), row("Area", "NEEDS_WORK", 30), row("Few", "TOO_FEW", 0, 1)], practised: new Set(["Digital literacy"]), expected: new Map([["coremathematics", ["Digital literacy", "Citizenship"]]]) };
    expect(evidenceFor(["Core Mathematics"], ["mathematics"], e)).toEqual({ practice: { percent: 60, answers: 10 }, strengths: ["Algebra"], to_build: ["Area"], competencies: ["Digital literacy"] });
    expect(evidenceFor(["Fasihi"], ["kiswahili"], e)).toBeNull();
    expect(competenciesIn("Critical thinking & problem solving; Self-efficacy")).toEqual(["Critical thinking and problem solving", "Self-efficacy"]);
  });
});

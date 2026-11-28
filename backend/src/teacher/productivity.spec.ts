import { validateWeeks } from "./sow.service";
import { reportingWindow } from "./tpad.service";
export const fixtureWeeks = () =>
  Array.from({ length: 13 }, (_, i) => ({
    week: i + 1,
    strand: "Living things",
    sub_strand: "Respiration",
    learning_outcomes: ["Explain gas exchange"],
    key_inquiry_questions: ["How do lungs work?"],
    learning_experiences: ["Observe and discuss a model"],
    resources: ["Lung model"],
    assessment_methods: ["Oral questions"],
  }));
describe("Teacher productivity validation", () => {
  it("accepts and normalizes exactly 13 ordered weeks", () =>
    expect(validateWeeks({ weeks: fixtureWeeks() })).toHaveLength(13));
  it.each(
    [
      [],
      fixtureWeeks().slice(0, 12),
      fixtureWeeks().map((r) => ({ ...r, week: 1 })),
      fixtureWeeks().map((r) => ({ ...r, resources: [] })),
    ].map((value) => [value]),
  )("rejects invalid AI plans without silently fabricating weeks", (value) =>
    expect(() => validateWeeks(value)).toThrow(),
  );
  it("bounds the inclusive reporting end date", () =>
    expect(
      reportingWindow({
        term: "Term 1",
        year: 2026,
        reporting_start: "2026-01-01",
        reporting_end: "2026-04-10",
      }).lt.toISOString(),
    ).toBe("2026-04-11T00:00:00.000Z"));
  it.each([
    ["2026-02-30", "2026-04-01"],
    ["2025-01-01", "2026-04-01"],
    ["2026-05-01", "2026-04-01"],
  ])("rejects invalid reporting dates", (reporting_start, reporting_end) =>
    expect(() =>
      reportingWindow({
        term: "Term 1",
        year: 2026,
        reporting_start,
        reporting_end,
      }),
    ).toThrow(),
  );
});

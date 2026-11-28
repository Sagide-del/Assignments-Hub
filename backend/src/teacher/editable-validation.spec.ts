import {
  safeNotes,
  timetable,
  isoDate,
  plainNotes,
} from "./editable-validation";
import { validateWeeks } from "./sow.service";
describe("Editable teacher document validation", () => {
  it("rejects malformed nested timetable values as bad requests", () => {
    expect(() => timetable({ periods: [null], slots: [] }, new Set())).toThrow(
      "Invalid timetable period",
    );
    expect(() =>
      timetable(
        {
          periods: [{ id: "1", start_time: "08:00", end_time: "08:40" }],
          slots: [null],
        },
        new Set(),
      ),
    ).toThrow("Invalid timetable cell");
  });
  it("preserves readable note text in portfolio exports", () =>
    expect(plainNotes("<p>Gas&nbsp;exchange &amp; air.</p>").trim()).toBe(
      "Gas exchange & air.",
    ));
  it("strips scripts, event handlers, unsafe links and embedded image data", () => {
    const html = safeNotes(
      '<p onclick="x()">Safe <b>note</b></p><script>evil()</script><a href="javascript:x()">bad</a><img src="data:image/png;base64,AAA">',
    );
    expect(html).toContain("<b>note</b>");
    expect(html).not.toMatch(/onclick|script|javascript|base64/);
  });
  it("retains HTTPS links and basic formatting", () =>
    expect(
      safeNotes('<h2>Topic</h2><a href="https://example.com">Reference</a>'),
    ).toContain("https://example.com"));
  it("does not permit off-assignment timetable cells", () =>
    expect(() =>
      timetable(
        {
          periods: [{ id: "1", start_time: "08:00", end_time: "08:40" }],
          slots: [{ day: "Monday", period_id: "1", assignment_id: "foreign" }],
        },
        new Set(),
      ),
    ).toThrow());
  it("rejects invalid dates", () =>
    expect(() => isoDate("2026-02-30")).toThrow());
  it("allows teachers to extend a scheme while generation still requires thirteen weeks", () => {
    const row = {
      strand: "S",
      sub_strand: "T",
      learning_outcomes: "Outcome",
      key_inquiry_questions: "Question",
      learning_experiences: "Activity",
      resources: "Resource",
      assessment_methods: "Check",
    };
    const weeks = Array.from({ length: 14 }, (_, i) => ({
      ...row,
      week: i + 1,
    }));
    expect(() => validateWeeks(weeks)).toThrow();
    expect(validateWeeks(weeks, null)).toHaveLength(14);
  });
});

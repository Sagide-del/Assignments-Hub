import { masteryState, rankResources } from "./learning.policy";

describe("Learning recommendations", () => {
  it("claims nothing from one or two answers", () => {
    expect([[2, 0], [3, 49], [3, 50], [9, 80]].map(([n, p]) => masteryState(n, p))).toEqual(["TOO_FEW", "NEEDS_WORK", "DEVELOPING", "SECURE"]);
  });
  it("puts weak outcomes first and gives the reason", () => {
    const at = (d: number) => new Date(2027, 0, d);
    const item = (id: string, subject: string, day: number, sub: string[] = [], started = false) => ({ id, subject, since: at(day), started, sub_strands: sub });
    const out = rankResources([item("new", "Biology", 9), item("weak", "Physics", 1, ["Waves"]), item("begun", "Biology", 1, [], true), item("prio", "Chemistry", 1), item("few", "Physics", 2, ["Heat"])],
      [{ subject: "Physics", sub_strand: "Waves", state: "NEEDS_WORK" }, { subject: "Physics", sub_strand: "Heat", state: "TOO_FEW" }], [{ subject: "Chemistry", priority: 5 }, { subject: "Biology", priority: 0 }]);
    expect(out.map((o) => o.id)).toEqual(["weak", "begun", "prio", "new", "few"]);
    expect(out[0].reason).toBe("You lost marks on Waves.");
  });
});

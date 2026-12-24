import { clashes, periodWindow, planReleases, releaseAt } from "./publication-schedule";

const item = (id: string, subject = "A", level = "G7", component = "x") => ({ id, subject, level, component });
const start = new Date("2027-01-31T06:00:00Z");
describe("Publication schedule", () => {
  it("counts days in Kenyan time and includes the last day", () => {
    const w = periodWindow({ starts_on: new Date("2027-01-04"), ends_on: new Date("2027-04-02") });
    expect([w.start.toISOString(), w.end.toISOString()]).toEqual(["2027-01-03T21:00:00.000Z", "2027-04-02T21:00:00.000Z"]);
  });
  it("keeps months in order when the day does not exist", () => {
    expect([1, 2, 3].map((n) => releaseAt(start, "MONTH", n).toISOString().slice(0, 10))).toEqual(["2027-02-28", "2027-03-31", "2027-04-30"]);
    expect(releaseAt(start, "FORTNIGHT", 2).toISOString()).toBe("2027-02-28T06:00:00.000Z");
  });
  it("takes subjects in turn, uses each resource once and reports what does not fit", () => {
    const items = [item("a1"), item("a2"), item("a3"), item("b1", "B")];
    const all = planReleases(items, { start, every: "WEEK", per_release: 1, rotate_by: "SUBJECT", keep: false });
    expect(all.releases.map((r) => r.items.map((i) => i.id))).toEqual([["a1"], ["b1"], ["a2"], ["a3"]]);
    expect(all.releases[0].expires_at).toEqual(all.releases[1].publish_at);
    const until = releaseAt(start, "WEEK", 2);
    const short = planReleases(items, { start, until, every: "WEEK", per_release: 1, rotate_by: "NONE", keep: true });
    expect([short.releases.map((r) => r.expires_at), short.left.map((i) => i.id)]).toEqual([[until, until], ["a3", "b1"]]);
    expect(planReleases([], { start, every: "ONCE", per_release: 1, rotate_by: "NONE", keep: true }).releases).toEqual([]);
  });
  it("finds the same resource shown twice at once", () => {
    const day = (n: number) => new Date(start.getTime() + n * 86_400_000);
    expect(clashes({ publish_at: day(0), expires_at: day(7) }, { publish_at: day(7), expires_at: null })).toBe(false);
    expect(clashes({ publish_at: day(0), expires_at: null }, { publish_at: day(7), expires_at: null })).toBe(true);
    const cycle = (cycle_week: number) => ({ publish_at: day(0), expires_at: null, cycle_weeks: 4, cycle_week });
    expect([clashes(cycle(1), cycle(2)), clashes(cycle(1), cycle(1))]).toEqual([false, true]);
  });
});

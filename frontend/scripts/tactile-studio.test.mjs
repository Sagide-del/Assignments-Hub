import assert from "node:assert/strict";
import test from "node:test";
import { DIAGRAMS, R, solve, toCells } from "./tactile-solver.mjs";

test("short labels become correct uncontracted braille", () => {
  assert.deepEqual(toCells("cat"), ["14", "1", "2345"]);
  assert.deepEqual(toCells("Jan"), ["6", "245", "1", "1345"]);
  assert.deepEqual(toCells("10 a"), ["3456", "1", "245", "", "1"]);
  assert.deepEqual(toCells("5b"), ["3456", "15", "56", "12"]);
  assert.deepEqual(toCells("we"), ["2456", "15"]);
});
test("the print copy never passes as it is", () => { for (const d of DIAGRAMS) assert.ok(R.check(d, R.printCopy(d)).findings.filter((f) => f.level === "fix").length >= 5, d.id); });
for (const d of DIAGRAMS) for (const age of ["older", "young"]) test(`${d.title} can be made to pass, ${age}`, () => assert.ok(solve(d, age)));
test("each measurement is caught when it is broken", () => {
  const d = DIAGRAMS.find((x) => x.id === "soil"), good = () => solve(d), ids = (x) => R.check(d, x).findings.map((f) => f.id);
  let x = good(); x.gap = 2; assert.ok(ids(x).includes("gap"));
  x = good(); x.corner = false; assert.ok(ids(x).includes("corner"));
  x = good(); x.parts.sub.style = x.parts.top.style; assert.ok(ids(x).includes("same-top"));
  x = good(); x.parts.top.keep = false; assert.ok(ids(x).includes("lost-top"));
  x = good(); x.parts.sun.keep = true; assert.ok(ids(x).includes("extra-sun"));
  x = good(); x.parts.top.x = 262; x.parts.top.lead = false; assert.ok(ids(x).some((i) => i === "far-top"));
  const rain = DIAGRAMS.find((q) => q.id === "rain"), thin = solve(rain); thin.scale = 0.5; assert.ok(R.check(rain, thin).findings.some((f) => f.id === "narrow"));
  thin.parts.feb.style = "waves"; assert.ok(R.check(rain, thin).findings.some((f) => f.id === "group-bars"));
  const map = DIAGRAMS.find((q) => q.id === "school"), m = solve(map); Object.assign(m.parts.path, { x: 92, y: 36, lead: false });
  assert.ok(R.check(map, m).findings.some((f) => f.id === "hit-path"), "a label inside another area is never accepted");
});

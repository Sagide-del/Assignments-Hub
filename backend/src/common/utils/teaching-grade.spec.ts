import { TEACHING_GRADES, teachingGrade, teachingGradeName, teachingLevel } from "./teaching-grade";

it("never reads a pre-primary class as Grade 1 or 2", () => {
  expect(["PP1", "PP2", "Grade 1", "Grade 12", "8 East"].map(teachingGrade)).toEqual([-1, 0, 1, 12, 8]);
  for (const g of TEACHING_GRADES) expect(teachingGrade(teachingGradeName(g))).toBe(g);
  expect([-1, 0, 1].map(teachingLevel)).toEqual(["PP1", "PP2", "G1"]);
});

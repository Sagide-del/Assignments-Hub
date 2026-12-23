import { readdirSync, readFileSync } from "fs";
import { join, relative, sep } from "path";
import { Prisma } from "@prisma/client";
import { allowedAssignmentSubject, enrolledSubjects, validateElectives } from "../student/assignment-subjects";
import { allowedSubject, contentMatches, markSubjectKey, StudentScope, subjectKey } from "../student/student-scope.policy";

const root = join(__dirname, "..");
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith(".ts") && !e.name.endsWith(".spec.ts") ? [join(dir, e.name)] : []);

describe("Curriculum registry isolation", () => {
  it("is not read by generation, publishing or any other module", () => {
    const users = files(root)
      .map((f) => relative(root, f).split(sep).join("/"))
      .filter((f) => !f.startsWith("curriculum-registry/"))
      .filter((f) => /curriculum_(import|review)|curriculum(Import|Review)[A-Z.]/.test(readFileSync(join(root, f), "utf8")));
    expect(users).toEqual([]);
  });

  it("has no relationship to schools, users or learner records", () => {
    const models = Prisma.dmmf.datamodel.models.filter((m) => /^Curriculum(Import|Review)/.test(m.name));
    expect(models).toHaveLength(14);
    const names = new Set(models.map((m) => m.name));
    for (const m of models)
      for (const f of m.fields.filter((x) => x.kind === "object")) expect(names).toContain(f.type);
  });
});

describe("Core and Essential Mathematics", () => {
  const learner = (grade: number, pathway: string | null): StudentScope => ({
    student_id: 1, school_id: 1, grade, pathway, track: null, stream: null, className: null,
    subjects: ["Mathematics", "English"],
    assignment_subjects: enrolledSubjects(grade, ["Biology", "Physics", "Chemistry"], ["Mathematics", "English"]),
  });
  const both = (s: StudentScope, subject: string) => [allowedSubject(s, subject), allowedAssignmentSubject(s, subject)];

  it("are different subjects", () => {
    expect(subjectKey("Core Mathematics")).toBe(subjectKey("Mathematics"));
    expect(subjectKey("Essential Maths")).toBe(subjectKey("Essential Mathematics"));
    expect(subjectKey("Essential Mathematics")).not.toBe(subjectKey("Core Mathematics"));
  });
  it("never gives Essential content to STEM learners or learners without a pathway", () => {
    for (const pathway of ["STEM", null]) {
      expect(both(learner(10, pathway), "Essential Mathematics")).toEqual([false, false]);
      expect(both(learner(10, pathway), "Core Mathematics")).toEqual([true, true]);
    }
    expect(contentMatches(learner(10, "STEM"), { grade: 10, subject: "Essential Mathematics" })).toBe(false);
  });
  it("keeps existing Core access on other pathways, where the choice is not recorded", () => {
    for (const subject of ["Core Mathematics", "Essential Mathematics"])
      expect(both(learner(11, "Social Sciences"), subject)).toEqual([true, true]);
  });
  it("leaves primary and junior Mathematics unchanged", () => {
    for (const grade of [4, 7, 9]) {
      expect(both(learner(grade, null), "Mathematics")).toEqual([true, true]);
      expect(both(learner(grade, null), "Essential Mathematics")).toEqual([false, false]);
    }
  });
  it("does not accept either form as an elective", () => {
    for (const maths of ["Core Mathematics", "Essential Mathematics"])
      expect(() => validateElectives(10, [maths, "Biology", "Physics"], [maths, "Biology", "Physics"])).toThrow(/Core subjects/);
  });
  it("keeps school mark-book pairing for both labels", () => {
    expect(markSubjectKey("Essential Mathematics")).toBe(markSubjectKey("Mathematics"));
    expect(markSubjectKey("Biology")).toBe(subjectKey("Biology"));
  });
});

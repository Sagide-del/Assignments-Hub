import { readdirSync, readFileSync } from "fs";
import { join, relative, sep } from "path";
import { Prisma } from "@prisma/client";
import { allowedAssignmentSubject, enrolledSubjects, validateElectives } from "../student/assignment-subjects";
import { allowedSubject, contentMatches, historyScope, markSubjectKey, scopeSubjectKey, StudentScope, subjectKey } from "../student/student-scope.policy";

const root = join(__dirname, "..");
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith(".ts") && !e.name.endsWith(".spec.ts") ? [join(dir, e.name)] : []);

describe("Curriculum registry isolation", () => {
  it("is read outside this folder only by the shared academic menus", () => {
    const users = files(root)
      .map((f) => relative(root, f).split(sep).join("/"))
      .filter((f) => !f.startsWith("curriculum-registry/"))
      .filter((f) => /curriculum_(import|review|supplement)|curriculum(Import|Review|Supplement)[A-Z.]/.test(readFileSync(join(root, f), "utf8")));
    // The menus need subject names. Outcome text reaches a teacher only through the alignment service, once approved.
    expect(users.sort()).toEqual(["academic/academic.service.ts", "academic/catalogue.ts"]);
    expect(readFileSync(join(root, "academic/catalogue.ts"), "utf8").match(/curriculum(Import|Review|Supplement)\w*/g)!.filter((m) => m !== "curriculumImportCourse")).toEqual([]);
  });

  it("reaches learner features only through the optional link table, which no learner code reads", () => {
    const models = Prisma.dmmf.datamodel.models.filter((m) => /^Curriculum(Import|Review|Supplement)/.test(m.name));
    expect(models).toHaveLength(17);
    const names = new Set([...models.map((m) => m.name), "CurriculumFeatureLink"]);
    for (const m of models)
      for (const f of m.fields.filter((x) => x.kind === "object")) expect(names).toContain(f.type);
    const readers = files(root).map((f) => relative(root, f).split(sep).join("/"))
      .filter((f) => !f.startsWith("curriculum-registry/"))
      .filter((f) => /curriculum_?feature_?link|outcomeLinks/i.test(readFileSync(join(root, f), "utf8")));
    expect(readers).toEqual([]);
  });

  it("does not use curriculum resource types to decide access to any feature", () => {
    const readers = files(root).map((f) => relative(root, f).split(sep).join("/"))
      .filter((f) => /curriculum_?resource_?type/i.test(readFileSync(join(root, f), "utf8")));
    expect(readers.sort()).toEqual(["curriculum-registry/alignment.service.ts", "curriculum-registry/registry.controller.ts", "curriculum-registry/review.service.ts", "workspace/library.service.ts", "workspace/workspace.service.ts"]);
  });

  it("reaches generation only through the grounding service, from this list of pipelines", () => {
    const users = files(root).map((f) => relative(root, f).split(sep).join("/"))
      .filter((f) => !f.startsWith("curriculum-registry/") && readFileSync(join(root, f), "utf8").includes("curriculum-registry/grounding.service"));
    // Extend this list on purpose (docs/alignment/8-ai-generation.md).
    expect(users.sort()).toEqual([
      "ai-content/ai-publish.service.ts", "ai-content/ai-topic-assignment.service.ts", "ai/ai.service.ts", "assignments/assignments.service.ts", "career/pathway-evidence.service.ts", "cms/cms.service.ts", "csl/csl-project.service.ts",
      "csl/csl-tagging.service.ts", "early-years/early-years.service.ts",
      "kjsea/kjsea.service.ts", "learning-coach/lesson.service.ts", "mnemonic-cards/mnemonic-cards.service.ts", "question-bank/collection.service.ts", "question-bank/curriculum-batch.service.ts", "question-bank/language-lab-writer.service.ts", "question-bank/quality.service.ts", "question-bank/question-bank.service.ts", "question-bank/trainee-exam-writer.service.ts", "question-bank/trainee-topic-writer.service.ts",
      "report-book/report-book.service.ts", "skills/skills.service.ts", "student/language-lab-staff.service.ts", "student/language-lab.service.ts", "study-hub/timetable.service.ts",
      "teacher/editable.service.ts", "teacher/sow.service.ts", "workspace/coverage.service.ts", "workspace/explorer.service.ts", "workspace/learning.service.ts", "workspace/library.service.ts", "workspace/trainee-coach.service.ts", "workspace/trainee-exam.service.ts", "workspace/trainee-topic.service.ts",
    ]);
  });

  it("does not let alignment decide who can open anything", () => {
    const guarded = files(root).map((f) => relative(root, f).split(sep).join("/"))
      .filter((f) => !f.startsWith("curriculum-registry/"))
      .filter((f) => /alignment\.(service|policy)|curriculum-registry\/capabilities|CurriculumAlignment/.test(readFileSync(join(root, f), "utf8")));
    expect(guarded).toEqual(["academic/academic.service.ts"]);
  });
});

describe("Core and Essential Mathematics", () => {
  const learner = (grade: number, pathway: string | null, mathematics?: StudentScope["mathematics"]): StudentScope => ({
    student_id: 1, school_id: 1, grade, pathway, track: null, stream: null, className: null, mathematics,
    subjects: ["Mathematics", "English"],
    assignment_subjects: enrolledSubjects(grade, ["Biology", "Physics", "Chemistry"], ["Mathematics", "English"],
      mathematics === "ANY" ? undefined : mathematics),
  });
  const access = (s: StudentScope) => ["Mathematics", "Core Mathematics", "Essential Mathematics"].map((subject) => {
    expect(allowedSubject(s, subject)).toBe(allowedAssignmentSubject(s, subject));
    return allowedSubject(s, subject);
  });

  it("are different subjects, except in marks and progress", () => {
    expect(subjectKey("Core Mathematics")).toBe(subjectKey("Mathematics"));
    expect(subjectKey("Essential Maths")).toBe(subjectKey("Essential Mathematics"));
    expect(subjectKey("Essential Mathematics")).not.toBe(subjectKey("Core Mathematics"));
    expect(markSubjectKey("Essential Mathematics")).toBe(markSubjectKey("Core Mathematics"));
  });
  it("follow the recorded selection and never the pathway", () => {
    for (const pathway of ["STEM", "Social Sciences", "Arts & Sports Science", null]) {
      // Transition rule: with nothing recorded, a learner keeps all the access they already had.
      expect(access(learner(10, pathway, "PENDING_SELECTION"))).toEqual([true, true, true]);
      expect(access(learner(10, pathway, "CORE_MATHEMATICS"))).toEqual([true, true, false]);
      expect(access(learner(10, pathway, "ESSENTIAL_MATHEMATICS"))).toEqual([true, false, true]);
    }
    expect(contentMatches(learner(11, null, "PENDING_SELECTION"), { grade: 11, subject: "Essential Mathematics" })).toBe(true);
    expect(contentMatches(learner(11, null, "CORE_MATHEMATICS"), { grade: 11, subject: "Essential Mathematics" })).toBe(false);
  });
  it("are matched as one subject until a choice is recorded, as before", () => {
    for (const [scope, one] of [[learner(8, null), true], [learner(10, null, "PENDING_SELECTION"), true],
      [learner(10, null, "CORE_MATHEMATICS"), false], [learner(10, null, "ESSENTIAL_MATHEMATICS"), false]] as const)
      expect(scopeSubjectKey(scope)("Essential Mathematics") === scopeSubjectKey(scope)("Core Mathematics")).toBe(one);
  });
  it("lists exactly one of the two", () => {
    expect(learner(10, null, "PENDING_SELECTION").assignment_subjects).toContain("Core Mathematics");
    const list = learner(10, null, "ESSENTIAL_MATHEMATICS").assignment_subjects!;
    expect(list).toContain("Essential Mathematics");
    expect(list).not.toContain("Core Mathematics");
  });
  it("never hides work the learner already owns", () => {
    for (const m of ["PENDING_SELECTION", "CORE_MATHEMATICS", "ESSENTIAL_MATHEMATICS"] as const)
      expect(access(historyScope(learner(12, "STEM", m)))).toEqual([true, true, true]);
  });
  it("leaves primary and junior Mathematics as it was", () => {
    for (const grade of [1, 4, 7, 9]) {
      expect(access(learner(grade, null))).toEqual([true, true, true]);
      expect(historyScope(learner(grade, null)).mathematics).toBeUndefined();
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

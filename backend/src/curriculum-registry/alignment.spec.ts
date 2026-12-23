import { existsSync } from "fs";
import { join } from "path";
import { contentConflict, effectiveAlignment, guidanceGaps, isAmbiguousMathematics, isOfficiallyVerified, overallAlignment, resolveVersion } from "./alignment.policy";
import { CAPABILITIES, linkableCapability } from "./capabilities";

describe("Curriculum alignment rules", () => {
  it("treat a judgement as current only for the approved outcome it was made about", () => {
    const link = { alignment: "VERIFIED_ALIGNED", outcome_version: 3 } as const;
    expect(effectiveAlignment(link, 3)).toBe("VERIFIED_ALIGNED");
    expect(effectiveAlignment(link, 5)).toBe("REQUIRES_REVIEW"); // corrected and approved again
    expect(effectiveAlignment(link, null)).toBe("REQUIRES_REVIEW"); // withdrawn
    expect(effectiveAlignment({ alignment: "ENRICHMENT", outcome_version: null }, null)).toBe("REQUIRES_REVIEW");
  });
  it("never present unmapped, partial or enrichment content as official", () => {
    expect(overallAlignment([])).toBe("UNMAPPED");
    expect(overallAlignment(["ENRICHMENT", "PARTIALLY_ALIGNED"])).toBe("PARTIALLY_ALIGNED");
    for (const a of ["UNMAPPED", "PARTIALLY_ALIGNED", "ENRICHMENT", "REQUIRES_REVIEW"] as const) expect(isOfficiallyVerified(a)).toBe(false);
  });
  it("resolve a version only from what reviewers recorded", () => {
    expect(resolveVersion([null])).toMatchObject({ version: "UNSPECIFIED", problem: null });
    expect(resolveVersion(["2024", "July 2025", "2024"])).toMatchObject({ version: "July 2025", others: ["2024"] });
    expect(resolveVersion(["2024", null])).toMatchObject({ version: null, problem: "VERSION_AMBIGUOUS" });
    expect(resolveVersion(["2025 A", "2025 B"])).toMatchObject({ problem: "VERSION_AMBIGUOUS" });
    expect(resolveVersion(["2024", "2025"], "2024")).toMatchObject({ version: "2024" });
    expect(resolveVersion(["2024"], "2030")).toMatchObject({ problem: "VERSION_NOT_FOUND" });
  });
  it("find content for another grade, another subject or an unnamed senior mathematics", () => {
    expect(contentConflict({ grade: "Grade 10", subject: "Music" }, "G10", "Music and Dance")).toBeNull();
    expect(contentConflict({ grade: 11, subject: "Music" }, "G10", "Music and Dance")).toMatch(/grade/);
    expect(contentConflict({ grade: 10, subject: "Biology" }, "G10", "Music and Dance")).toMatch(/subject/);
    expect(contentConflict({ grade: 10, subject: "Mathematics" }, "G10", "Core Mathematics")).toMatch(/Core or Essential/);
    expect(contentConflict({ grade: 10, subject: "Essential Mathematics" }, "G10", "Core Mathematics")).toMatch(/subject/);
    expect(contentConflict({ grade: 8, subject: "Mathematics" }, "G8", "Mathematics")).toBeNull();
    expect(contentConflict({}, "G10", "Music and Dance")).toBeNull();
    expect(isAmbiguousMathematics("G9", "Mathematics")).toBe(false);
  });
  it("name the guidance a content type cannot be written without", () => {
    expect(guidanceGaps("LESSON_PLANS", { learningExperiences: "x" }).required).toEqual(["inquiryQuestions"]);
    expect(guidanceGaps("ASSESSMENT_RUBRICS", { assessmentGuidance: "x" }).required).toEqual([]);
    expect(guidanceGaps("ASSIGNMENTS", {}).required).toEqual([]);
    // Official designs do not always allocate lessons, so this only warns.
    expect(guidanceGaps("SCHEMES_OF_WORK", {}).advised).toContain("lessonAllocation");
  });
  it("describe components that exist in the code, and mark the rest as planned", () => {
    const root = join(__dirname, "../../..");
    expect(new Set(CAPABILITIES.map((c) => c.key)).size).toBe(CAPABILITIES.length);
    expect(CAPABILITIES.filter((c) => c.area === "Labs")).toHaveLength(13);
    for (const c of CAPABILITIES) {
      expect([c.key, c.evidence.length > 0]).toEqual([c.key, c.status !== "PLANNED"]);
      for (const path of c.evidence) expect([path, existsSync(join(root, path))]).toEqual([path, true]);
      expect(!!linkableCapability(c.key)).toBe(c.status !== "PLANNED");
    }
  });
});

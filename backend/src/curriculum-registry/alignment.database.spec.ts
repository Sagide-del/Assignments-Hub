import { PrismaClient } from "@prisma/client";
import { createHash, randomUUID } from "crypto";
import { StudentScope } from "../student/student-scope.policy";
import { CurriculumAlignmentService, CurriculumCoverageError } from "./alignment.service";
import { COMPLETENESS, COMPLETENESS_TOTALS } from "./completeness";
import { CurriculumEligibilityService } from "./eligibility.service";
import { FeatureLinkService } from "./feature-link.service";
import { CurriculumReviewService } from "./review.service";

/**
 * Grade 10 Music and Dance pilot. Every curriculum statement below is an invented TEST FIXTURE in a
 * disposable database. None of it is KICD text, and nothing here approves a real curriculum record.
 */
const DATABASE = process.env.CURRICULUM_REVIEW_TEST_DATABASE_URL;
const suite = DATABASE ? describe : describe.skip;
jest.setTimeout(60000);

suite("Curriculum alignment with PostgreSQL", () => {
  const tag = randomUUID().slice(0, 8), fp = createHash("sha256").update(tag).digest("hex"), f = { fingerprint: fp };
  const subject = "Music and Dance", q = { audience: "SCHOOL" as const, level: "G10", subject };
  const FIXTURE = {
    strand: `TEST FIXTURE strand ${tag}`, subStrand: "TEST FIXTURE rhythm", outcome: "TEST FIXTURE outcome: compose a four-bar rhythm pattern in compound time",
    learningExperiences: "TEST FIXTURE: clap, notate, then layer a pattern", inquiryQuestions: "TEST FIXTURE: how does metre change a groove?",
    assessmentGuidance: "TEST FIXTURE: steady pulse; correct grouping; clear reflection", guidancePages: "12-13",
  };
  let db: PrismaClient, eligibility: CurriculumEligibilityService, alignment: CurriculumAlignmentService, links: FeatureLinkService, reviews: CurriculumReviewService;
  let admin: any, schoolId: number;
  const code = (e: unknown) => (e instanceof CurriculumCoverageError ? e.code : e);
  const refused = (p: Promise<unknown>) => p.then(() => "OK", code);
  const decide = async (type: "COURSE" | "EDITION" | "CANDIDATE", id: string, action: any, extra: object = {}) =>
    reviews.decide({ type, id, action, ...f, expectedVersion: (await reviews.history({ type, id, ...f })).version, ...extra }, admin);
  const ready = (resourceType: string, profile: "LS" | "LI" | "TS" | "TI" | "DT", outcomes = ["rhythm"]) => alignment.generationContext({ ...q, resourceType, profile, outcomes });

  beforeAll(async () => {
    const url = new URL(DATABASE!);
    if (url.hostname !== "127.0.0.1" || !/^\/curriculum_\w*test$/.test(url.pathname)) throw Error("Use a disposable local curriculum_*test database");
    db = new PrismaClient({ datasources: { db: { url: DATABASE! } } });
    eligibility = new CurriculumEligibilityService(db as any);
    alignment = new CurriculumAlignmentService(db as any, eligibility);
    links = new FeatureLinkService(db as any, eligibility);
    reviews = new CurriculumReviewService(db as any);
    const school = await db.school.create({ data: { name: "Alignment", code: `AL${tag}` } });
    schoolId = school.id;
    admin = await db.user.create({ data: { name: "Alignment Admin", role: "PLATFORM_ADMIN", schoolId } });
  });
  afterAll(async () => {
    await db.curriculumFeatureLink.deleteMany({ where: { review: f } });
    // Leaves nothing approved behind, so the suite can run again on the same database.
    await decide("COURSE", "G10-music", "WITHDRAW", { reason: "Test finished" });
    await db?.$disconnect();
  });

  it("gives a clear answer when the registry has nothing for a subject", async () => {
    expect(await refused(alignment.context({ ...q, subject: `Nothing ${tag}` }))).toBe("SUBJECT_NOT_IN_REGISTRY");
    expect(await refused(alignment.context({ ...q, subject: "Mathematics" }))).toBe("MATHEMATICS_NOT_SPECIFIED");
    expect((await alignment.alignmentOf("capability", ["music.beat-maker"]))[0]).toMatchObject({ alignment: "UNMAPPED", officially_verified: false });
  });

  it("gives no outcomes from an imported registry nobody has approved", async () => {
    await db.curriculumImportSnapshot.create({ data: f });
    await db.curriculumImportLevel.create({ data: { ...f, code: "G10", stage: "Senior", sort_order: 1 } });
    await db.curriculumImportSubject.create({ data: { ...f, id: "music", label: subject, domain: "arts" } });
    await db.curriculumImportCourse.create({ data: { ...f, id: "G10-music", level: "G10", subject: "music" } });
    await db.curriculumImportDocument.create({ data: { ...f, id: "d", preview_url: "https://example.test/fixture" } });
    await db.curriculumImportEdition.create({ data: { ...f, id: "e", document: "d", drive_title: "TEST FIXTURE design", pages: 20, preview_hash: "h", source_state: "pending" } });
    await db.curriculumImportSourceRange.create({ data: { ...f, course: "G10-music", edition: "e", first_page: 1 } });
    await db.curriculumImportPage.create({ data: { ...f, edition: "e", page_no: 12, kind: "outcomes", text_hash: "h" } });
    for (const [ordinal, id] of ["rhythm", "dance"].entries())
      await db.curriculumImportCandidate.create({ data: { ...f, id, course: "G10-music", edition: "e", page_no: 12, ordinal, action_hint: "compose", source_fingerprint: "x" } });
    expect(await refused(alignment.context(q))).toBe("NO_APPROVED_OUTCOMES");
    expect(await refused(ready("LESSON_PLANS", "TS"))).toBe("NO_APPROVED_OUTCOMES");
    const [row] = await db.$queryRaw<any[]>`SELECT * FROM (${COMPLETENESS}) c WHERE fingerprint = ${fp}`;
    // Two extracted hints exist, and they count as no outcomes at all.
    expect(row).toMatchObject({ hints: 2, outcomes: 0, entered: 0, usable: 0, state: "HINTS_ONLY" });
  });

  it("needs source pages for guidance and returns approved text with its source", async () => {
    await decide("EDITION", "e", "CORRECT", { corrections: { year: "2025" } });
    await decide("EDITION", "e", "APPROVE", { rightsConfirmed: true, reason: "Fixture" });
    await decide("COURSE", "G10-music", "CORRECT", { corrections: { pathway: "Arts and Sports Science", track: "Performing Arts" } });
    await decide("COURSE", "G10-music", "APPROVE");
    const { guidancePages, ...withoutPages } = FIXTURE;
    await decide("CANDIDATE", "rhythm", "CORRECT", { corrections: withoutPages });
    await expect(decide("CANDIDATE", "rhythm", "APPROVE")).rejects.toThrow(/source pages/);
    await decide("CANDIDATE", "rhythm", "CORRECT", { corrections: { guidancePages } });
    await decide("CANDIDATE", "rhythm", "APPROVE");
    const context = await alignment.context({ ...q, subject: "Music" });
    expect(context).toMatchObject({ level: "G10", subject, pathway: "Arts and Sports Science", track: "Performing Arts", version: "2025", otherVersions: [] });
    expect(context.outcomes).toHaveLength(1);
    expect(context.outcomes[0]).toMatchObject({ id: "rhythm", outcome: FIXTURE.outcome, source: { edition: "e", title: "TEST FIXTURE design", page: 12, guidancePages: "12-13" } });
    expect(context.outcomes[0].missingGuidance).toEqual(["keyContent", "coreCompetencies", "values", "pertinentIssues", "assessmentRubric", "suggestedResources", "lessonAllocation", "crossCurricular", "supportActivities",
      "practicalActivities", "communityService", "inclusiveGuidance"]);
    expect(await refused(alignment.context({ ...q, version: "2017" }))).toBe("VERSION_NOT_FOUND");
    const [row] = await db.$queryRaw<any[]>`SELECT * FROM (${COMPLETENESS}) c WHERE fingerprint = ${fp}`;
    expect(row).toMatchObject({ hints: 2, usable: 1, guided: 0, learningExperiences: 1, values: 0, context_complete: true, state: "PARTLY_COMPLETE" });
    expect((await db.$queryRaw<any[]>(COMPLETENESS_TOTALS)).find((t) => t.fingerprint === fp).courses).toEqual({ PARTLY_COMPLETE: 1 });
  });

  it("follows enrolment for learners", async () => {
    const scope = { student_id: 1, school_id: 1, grade: 10, pathway: "Arts and Sports Science", track: "Music", stream: null, className: null, subjects: ["Music and Dance"] } as StudentScope;
    expect((await alignment.forLearner(scope, "Music")).outcomes).toHaveLength(1);
    await expect(alignment.forLearner({ ...scope, subjects: ["Biology"] }, "Music")).rejects.toThrow(/outside your curriculum/);
    expect(await refused(alignment.forLearner({ ...scope, grade: 11 }, "Music"))).toBe("SUBJECT_NOT_IN_REGISTRY");
  });

  it("supports eight uses of one outcome, each keeping the same traceable source", async () => {
    const uses = [
      ["lesson plan", "LESSON_PLANS", "TS"], ["scheme of work", "SCHEMES_OF_WORK", "TI"], ["practical activity", "PRACTICE_QUESTIONS", "LS"],
      ["studio exercise", "WORKSHEETS", "TS"], ["assignment", "ASSIGNMENTS", "LI"], ["rubric", "ASSESSMENT_RUBRICS", "TS"],
      ["revision", "REVISION_LOOPS", "LS"], ["teaching practice", "SAMPLE_LESSON_PLANS", "DT"],
    ] as const;
    const made = await Promise.all(uses.map(([, type, profile]) => ready(type, profile)));
    for (const [i, { provenance, context, generation_enabled }] of made.entries()) {
      expect(provenance).toMatchObject({
        level: "G10", subject, curriculum_version: "2025", resource_type: uses[i][1], intended_profile: uses[i][2],
        outcomes: [{ ...f, id: "rhythm", strand: FIXTURE.strand, sub_strand: FIXTURE.subStrand }],
        sources: [{ edition: "e", url: "https://example.test/fixture", pages: "12, 12-13" }],
        academic_review_status: "DRAFT", publication_status: "UNPUBLISHED",
      });
      expect(context.outcomes[0].guidance.assessmentGuidance).toBe(FIXTURE.assessmentGuidance);
      expect(generation_enabled).toBe(false);
      await expect(alignment.assertPublishable(provenance)).rejects.toThrow(/academic review/);
    }
    // The existing tables hold each result without any change to them.
    const o = made[0].context.outcomes[0], teacher = await db.user.create({ data: { name: "T", role: "TEACHER", schoolId } });
    const scheme = await db.scheme_of_Work.create({ data: { teacher_id: teacher.id, school_id: schoolId, subject, grade_level: 10, term: "Term 1", year: 2027,
      weeks_json: [{ week: 1, strand: o.strand, sub_strand: o.subStrand, learning_outcomes: o.outcome, key_inquiry_questions: o.guidance.inquiryQuestions, learning_experiences: o.guidance.learningExperiences, resources: "Music Studio: Master Beat", assessment_methods: o.guidance.assessmentGuidance }] } });
    const plan = await db.lesson_Plan.create({ data: { teacher_id: teacher.id, school_id: schoolId, subject, grade_level: 10, topic: o.subStrand, term: "Term 1", year: 2027, week: 1, scheme_id: scheme.id, outcomes: o.outcome, activities: o.guidance.learningExperiences!, assessment: o.guidance.assessmentGuidance! } });
    const assignment = await db.assignment.create({ data: { schoolId, title: "Compose a rhythm", subject, grade: "Grade 10", isPublished: false, rawJson: { curriculum: made[4].provenance } as any } });
    const trainee = await db.personalResource.create({ data: { owner_id: teacher.id, type_code: "SAMPLE_LESSON_PLANS", title: "Practice lesson", body: `${o.outcome}\n${o.guidance.learningExperiences}` } });
    expect([scheme.status, plan.status, assignment.isPublished, trainee.type_code]).toEqual(["DRAFT", "DRAFT", false, "SAMPLE_LESSON_PLANS"]);
    const stored = (await db.assignment.findUniqueOrThrow({ where: { id: assignment.id } })).rawJson as any;
    expect(await alignment.validateReferences(q, stored.curriculum.outcomes)).toEqual({ valid: true, invalid: [] });
  });

  it("refuses to ground content in missing information", async () => {
    expect(await refused(ready("LESSON_PLANS", "TS", ["rhythm", "dance"]))).toBe("OUTCOME_NOT_AVAILABLE");
    expect(await refused(ready("LESSON_PLANS", "LS"))).toBe("RESOURCE_TYPE_NOT_AVAILABLE"); // teacher-only
    expect(await refused(ready("RHYTHM_EXERCISE", "LS"))).toBe("RESOURCE_TYPE_NOT_AVAILABLE"); // planned
    expect(await refused(ready("STUDY_GUIDES", "DT"))).toBe("RESOURCE_TYPE_NOT_AVAILABLE"); // teacher-education curriculum
    await decide("CANDIDATE", "dance", "CORRECT", { corrections: { strand: "TEST FIXTURE dance", subStrand: "TEST FIXTURE steps", outcome: "TEST FIXTURE outcome: perform a dance" } });
    await decide("CANDIDATE", "dance", "APPROVE");
    const error: any = await ready("LESSON_PLANS", "TS", ["dance"]).catch((e) => e);
    expect(error.getResponse()).toMatchObject({ statusCode: 422, code: "MISSING_GUIDANCE", missing: ["dance: learningExperiences", "dance: inquiryQuestions"] });
  });

  it("links many tools to an outcome and many outcomes to a tool, with a judgement for each", async () => {
    const add = (candidate: string, target: any, target_id: string) => links.add({ ...f, candidate, target, target_id }, admin);
    await expect(add("rhythm", "capability", "music.dance")).rejects.toThrow(/does not exist/);
    const beat = await add("rhythm", "capability", "music.beat-maker"), projects = await add("rhythm", "capability", "music.projects");
    const library = await add("dance", "capability", "music.library"), beat2 = await add("dance", "capability", "music.beat-maker");
    await expect(add("rhythm", "capability", "music.beat-maker")).rejects.toThrow(/already linked/);
    // A new link says nothing about alignment until someone judges it.
    expect((await alignment.alignmentOf("capability", ["music.projects"]))[0].alignment).toBe("REQUIRES_REVIEW");
    await links.assess(beat.id, { alignment: "VERIFIED_ALIGNED", note: "Fixture: writes compound-time patterns" }, admin);
    await links.assess(projects.id, { alignment: "PARTIALLY_ALIGNED", note: "Fixture: records a reflection" }, admin);
    await links.assess(beat2.id, { alignment: "ENRICHMENT", note: "Fixture: accompaniment only" }, admin);
    await links.assess(library.id, { alignment: "ENRICHMENT", note: "Fixture: listening context" }, admin);
    const gaps = await alignment.gaps(q);
    expect(gaps).toMatchObject({ outcomes: 2, covered: 1, partly_covered: 0, uncovered: 1 });
    expect(gaps.items.find((i) => i.id === "rhythm")).toMatchObject({ aligned: 1, partial: 1 });
    const [tool] = await alignment.alignmentOf("capability", ["music.beat-maker"]);
    expect(tool).toMatchObject({ alignment: "VERIFIED_ALIGNED", officially_verified: true });
    expect(tool.links).toHaveLength(2);

    const lab = await db.lab.create({ data: { key: tag, title: "Cells", subject: "Biology", grade: "Grade 10" } });
    const wrong = await add("rhythm", "lab", String(lab.id));
    await expect(links.assess(wrong.id, { alignment: "VERIFIED_ALIGNED", note: "Wrong subject" }, admin)).rejects.toThrow(/another subject/);
    await links.assess(wrong.id, { alignment: "ENRICHMENT", note: "Cross-subject interest" }, admin);
    await links.remove(wrong.id, admin);
    const ideas = await alignment.suggestions(q, "rhythm");
    expect(ideas.map((i) => i.id)).not.toContain("music.beat-maker"); // already linked
    expect(ideas.map((i) => i.id)).toContain("music.piano-roll");
    expect(await db.curriculumFeatureLink.count({ where: { review: f } })).toBe(4); // suggestions link nothing
    await expect(db.curriculumFeatureLink.update({ where: { id: beat.id }, data: { note: null } })).rejects.toThrow(/feature_link_assessed/);
    await expect(db.curriculumFeatureLink.update({ where: { id: beat.id }, data: { lab_id: lab.id } })).rejects.toThrow(/one_target/);
  });

  it("drops the official label at once when an outcome or its source is changed or withdrawn", async () => {
    const { provenance } = await ready("ASSIGNMENTS", "LS"), approved = { ...provenance, academic_review_status: "APPROVED" as const };
    await alignment.assertPublishable(approved);
    const label = async () => (await alignment.alignmentOf("capability", ["music.beat-maker"]))[0].alignment;
    await decide("EDITION", "e", "WITHDRAW", { reason: "Superseded" });
    expect(await label()).toBe("REQUIRES_REVIEW");
    expect(await refused(alignment.context(q))).toBe("NO_APPROVED_OUTCOMES");
    expect(await refused(alignment.assertPublishable(approved))).toBe("OUTCOME_NOT_AVAILABLE");
    await decide("EDITION", "e", "REOPEN", { reason: "Checked again" });
    await decide("EDITION", "e", "APPROVE", { rightsConfirmed: true, reason: "Fixture" });
    expect(await label()).toBe("VERIFIED_ALIGNED"); // the outcome itself never changed
    await decide("CANDIDATE", "rhythm", "CORRECT", { corrections: { outcome: "TEST FIXTURE outcome: compose an eight-bar rhythm" } });
    await decide("CANDIDATE", "rhythm", "APPROVE");
    expect(await label()).toBe("ENRICHMENT"); // only the untouched dance link still counts
    expect((await alignment.validateReferences(q, provenance.outcomes)).invalid).toEqual([expect.objectContaining({ id: "rhythm", reason: "OUTCOME_CHANGED" })]);
    // The links and judgements stay on record throughout.
    expect(await db.curriculumFeatureLink.count({ where: { review: f } })).toBe(4);
  });
});

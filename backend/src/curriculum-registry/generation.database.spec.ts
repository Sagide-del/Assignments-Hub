import { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";
import { CmsService } from "../cms/cms.service";
import { LessonService } from "../learning-coach/lesson.service";
import { AssignmentsService } from "../assignments/assignments.service";
import { AiCostService } from "../ai/ai-cost.service";
import { AiProviderRouterService } from "../ai/ai-provider-router.service";
import { AiService } from "../ai/ai.service";
import { CurriculumBatchService } from "../question-bank/curriculum-batch.service";
import { QuestionBankService } from "../question-bank/question-bank.service";
import { StudentScopeService } from "../student/student-scope.service";
import { TeacherEditableService } from "../teacher/editable.service";
import { SchemeOfWorkService, WEEK_FIELDS } from "../teacher/sow.service";
import { KjseaService } from "../kjsea/kjsea.service";
import { CurriculumExplorerService } from "../workspace/explorer.service";
import { ProvisionalTestingService } from "./provisional.service";
import { LearningProgressService } from "../workspace/learning.service";
import { AcademicCalendarService } from "../workspace/calendar.service";
import { isLive, LibraryDocumentService } from "../workspace/library.service";
import { WorkspaceService } from "../workspace/workspace.service";
import { CurriculumAlignmentService, CurriculumCoverageError } from "./alignment.service";
import { DESIGN_SNAPSHOT, DesignImportService } from "./design-import.service";
import { placesFor } from "./destinations";
import { designFixture } from "./design.fixture";
import { DocumentWriterService, DOCUMENTS } from "./document-writer.service";
import { CurriculumEligibilityService } from "./eligibility.service";
import { CurriculumGroundingService } from "./grounding.service";
import { CurriculumReviewService } from "./review.service";

/** A supplied Music and Dance design through the whole path. All text is an invented TEST FIXTURE and the AI is a fake. */
const DATABASE = process.env.CURRICULUM_REVIEW_TEST_DATABASE_URL;
const suite = DATABASE ? describe : describe.skip;
jest.setTimeout(60000);

suite("From curriculum design to published resource", () => {
  const tag = randomUUID().slice(0, 8), subject = "Music and Dance", fingerprint = DESIGN_SNAPSHOT, course = "G10-music-and-dance";
  const flags: Record<string, string> = {}, config = { get: (k: string) => flags[k] ?? "false" } as any;
  const file = { buffer: Buffer.from(designFixture() + `\n\nTEST FIXTURE ${tag}\n`), originalname: "fixture.md" };
  const upload = { level: "G10", subject, version: `fixture ${tag}`, publication: "UNCONFIRMED" as const, usageNote: "Invented fixture for a test database." };
  const prompts: string[] = [];
  let students: StudentScopeService;
  let n = 0, db: PrismaClient, designs: DesignImportService, reviews: CurriculumReviewService, grounding: CurriculumGroundingService, batches: CurriculumBatchService, library: LibraryDocumentService, bank: QuestionBankService;
  let admin: any, learner: any, otherGrade: any, teacher: any, schoolId: number, otherSchool: number, edition: string;
  let reply: (prompt: string) => unknown;
  const ai = { generateAssignment: jest.fn(async (prompt: string) => { prompts.push(prompt); return { content: reply(prompt), model: "fixture-model", usage: { promptTokens: 1000, completionTokens: 500, totalTokens: 1500 } }; }) } as any;
  // The real router and cost ledger; only the provider is a fake.
  let router: AiProviderRouterService;
  const audit = { record: jest.fn() } as any;
  const questions = () => ({ questions: Array.from({ length: 15 }, () => ({ questionText: `Fixture question ${tag} ${++n}?`, questionType: "MULTIPLE_CHOICE", options: ["A1", "B2", "C3", "D4"], correctAnswer: "A1", explanation: "A1 is the fixture answer.", points: 1, bloomLevel: "APPLY" })) });
  const written = (type: string) => ({ title: `Fixture ${type} ${++n}`, body: DOCUMENTS[type].headings.map((h) => `## ${h}\n\nFixture ${tag} ${n} ${"text ".repeat(20)}`).join("\n\n") });
  const decide = async (type: "COURSE" | "EDITION" | "CANDIDATE", id: string, action: any, extra: object = {}) =>
    reviews.decide({ type, id, action, fingerprint, expectedVersion: (await reviews.history({ type, id, fingerprint })).version, ...extra }, admin);
  const request = { level: "G10", subject, resourceType: "LESSON_PLANS", difficulty: "MEDIUM" as const, quantity: 1, profile: "TS" as const, budget_usd: 5 };
  const code = (p: Promise<unknown>) => p.then(() => "OK", (e) => (e instanceof CurriculumCoverageError ? e.code : e.message));
  const run = async (id: string) => batches.process(await db.contentLibraryJob.findUniqueOrThrow({ where: { id } }), admin);

  beforeAll(async () => {
    const url = new URL(DATABASE!);
    if (url.hostname !== "127.0.0.1" || !/^\/curriculum_\w*test$/.test(url.pathname)) throw Error("Use a disposable local curriculum_*test database");
    db = new PrismaClient({ datasources: { db: { url: DATABASE! } } });
    router = new AiProviderRouterService({ ...ai, providerName: "OPENAI" } as any, { record: jest.fn(), assertWithinMonthlyLimit: jest.fn() } as any, new AiCostService(db as any));
    designs = new DesignImportService(db as any); reviews = new CurriculumReviewService(db as any);
    grounding = new CurriculumGroundingService(db as any, new CurriculumAlignmentService(db as any, new CurriculumEligibilityService(db as any)), config);
    bank = new QuestionBankService(db as any, router, {} as any, audit, {} as any, {} as any, grounding);
    const writer = new DocumentWriterService(router);
    students = new StudentScopeService(db as any);
    batches = new CurriculumBatchService(db as any, grounding, bank, writer, { check: async (q: any) => ({ subject: q.subject }), outline: async () => ({ sub_strands: [] }) } as any);
    library = new LibraryDocumentService(db as any, grounding, new WorkspaceService(db as any, {} as any, {} as any), students,
      { classes: async () => [{ subject, stream: { grade: "Grade 10" } }] } as any, { getStatus: async () => ({ isActive: true }) } as any, writer, audit, { check: async () => ({}) } as any, {} as any);
    schoolId = (await db.school.create({ data: { name: "Generation", code: `GN${tag}` } })).id;
    otherSchool = (await db.school.create({ data: { name: "Other", code: `GO${tag}` } })).id;
    const user = (name: string, role: any, extra: object = {}) => db.user.create({ data: { name, role, schoolId, ...extra } });
    admin = await user("Admin", "PLATFORM_ADMIN"); teacher = await user("Teacher", "TEACHER");
    learner = await user("Learner", "STUDENT", { grade: "Grade 10", admissionNumber: `A${tag}`, elective_subjects: [subject] });
    otherGrade = await user("Other", "STUDENT", { grade: "Grade 9", admissionNumber: `B${tag}` });
    // Clears what an earlier run on this database left.
    await db.personalResource.deleteMany({ where: { review_status: { not: null }, subject, body: { contains: "Fixture" } } });
    const old = { fingerprint, status: "APPROVED" as const }, left = await db.curriculumReview.count({ where: { ...old, candidate: { course } } });
    if (left) await reviews.decideSubject({ fingerprint, course, action: "WITHDRAW", expected: left, reason: "New fixture run" }, admin);
    for (const r of await db.curriculumReview.findMany({ where: { ...old, OR: [{ course_id: course }, { edition: { ranges: { some: { course } } } }] } }))
      await decide(r.entity_type as any, (r.course_id ?? r.edition_id)!, "WITHDRAW", { reason: "New fixture run" });
  });
  afterAll(async () => {
    if (await db.curriculumReview.findFirst({ where: { fingerprint, course_id: course, status: "APPROVED" } })) await decide("COURSE", course, "WITHDRAW", { reason: "Test finished" });
    await db?.$disconnect();
  });

  it("imports a supplied design once, unreviewed, and offers nothing to generation yet", async () => {
    expect(await designs.importSupplied(file, upload)).toMatchObject({ subStrands: 2, outcomes: 4 });
    await expect(designs.importSupplied(file, upload)).rejects.toThrow(/already imported/);
    await expect(designs.importSupplied({ ...file, buffer: Buffer.from(`no tables ${tag}`) }, upload)).rejects.toThrow();
    const ranges = await db.curriculumImportSourceRange.findMany({ where: { fingerprint, course } });
    edition = (await db.curriculumImportEdition.findFirstOrThrow({ where: { fingerprint, id: { in: ranges.map((r) => r.edition) }, version: upload.version } })).id;
    expect(await db.curriculumImportCandidate.count({ where: { fingerprint, edition } })).toBe(4);
    expect(await code(grounding.require({ grade: 10, subject, resourceType: "LESSON_PLANS", profile: "TS" }))).not.toBe("OK");
  });

  it("approves a subject's outcomes together only after its source and subject", async () => {
    const all = { fingerprint, course, action: "APPROVE" as const, expected: 2, reason: "Fixture checked against its source" };
    await expect(reviews.decideSubject(all, admin)).rejects.toThrow(/source edition/);
    await decide("EDITION", edition, "APPROVE", { reason: "Invented fixture", rightsConfirmed: true });
    const before = await reviews.history({ type: "COURSE", id: course, fingerprint });
    if (before.status !== "APPROVED") {
      if (before.status !== "PENDING") await decide("COURSE", course, "REOPEN", { reason: "New fixture run" });
      await expect(reviews.decideSubject(all, admin)).rejects.toThrow(/Approve this subject/);
      await decide("COURSE", course, "APPROVE");
    }
    const [first] = await db.curriculumImportSubStrand.findMany({ where: { fingerprint, edition }, orderBy: { ordinal: "asc" } });
    expect(await reviews.subjectCount({ fingerprint, course, action: "APPROVE" })).toMatchObject({ ready: 0, excluded: { NO_ASSESSMENT: 4 } });
    await db.curriculumSupplement.create({ data: { fingerprint, sub_strand: first.id, fields: { assessmentGuidance: "Fixture observation" }, source_title: "Fixture", pages: "1", origin: "ORGANISATION", content_hash: tag, actor_id: admin.id, actor_name: "Admin" } });
    expect(await reviews.subjectCount({ fingerprint, course, action: "APPROVE" })).toMatchObject({ ready: 2, excluded: { NO_ASSESSMENT: 2 } });
    await expect(reviews.decideSubject({ ...all, expected: 3 }, admin)).rejects.toThrow(/covers 2/);
    expect(await reviews.decideSubject(all, admin)).toMatchObject({ status: "APPROVED", outcomes: 2 });
    // The sub-strand without assessment information is decided one outcome at a time.
    const all4 = await db.curriculumImportCandidate.findMany({ where: { fingerprint, edition }, include: { review: true } });
    for (const c of all4.filter((c) => c.review?.status !== "APPROVED")) await decide("CANDIDATE", c.id, "APPROVE");
    const one = all4[0];
    expect((await reviews.history({ type: "CANDIDATE", id: one.id, fingerprint })).events).toHaveLength(1);
  });

  it("changes no prompt while switched off, and adds the matching sub-strand when on", async () => {
    reply = () => ({ questions: [] });
    const dto = { grade: "10", subject, topic: "Fixture Rhythm", numberOfQuestions: 1, questionTypes: ["MULTIPLE_CHOICE"] } as any;
    const ask = async (service: AiService, d = dto) => { await service.generateAssignment(d, admin); return prompts[prompts.length - 1]; };
    const plain = await ask(new AiService(router)), wired = new AiService(router, grounding);
    expect(await ask(wired)).toBe(plain);
    flags.CURRICULUM_CONTEXT_ENABLED = "true";
    const guided = await ask(wired);
    expect(guided.startsWith(plain)).toBe(true);
    expect(guided).toMatch(/clap a four-beat fixture pattern/i);
    expect(guided).not.toMatch(/fixture dance phrase/i);
    // Each question of a form draft can be traced to the one outcome it assesses, also after it is saved.
    reply = () => ({ sections: [{ questions: [{ questionText: "First?", outcome: 2 }, { questionText: "Second?" }] }] });
    const draft: any = await wired.generateAssignment(dto, admin), asked = draft.sections[0].questions;
    expect(asked[0]).toEqual({ questionText: "First?", curriculumReference: expect.any(String) });
    expect((await grounding.provenanceOf("form_question", asked[0].curriculumReference))!.outcomes).toHaveLength(1);
    expect((await grounding.provenanceOf("form_question", asked[1].curriculumReference))!.outcomes).toHaveLength(2);
    const save = { title: "Traced", subject, grade: "10", isPublished: false, questions: asked } as any;
    const kept: any = await new AssignmentsService(db as any, {} as any, {} as any, grounding).create(save, admin);
    expect((await grounding.provenanceOf("assignment_question", kept.questions[0].id))!.outcomes).toHaveLength(1);
    // Another account cannot claim the trace.
    const other: any = await new AssignmentsService(db as any, {} as any, {} as any, grounding).createIndependent(save, { ...admin, id: learner.id });
    expect(await grounding.provenanceOf("assignment_question", other.questions[0].id)).toBeNull();
    reply = () => ({ questions: [] });
    // A topic or subject the registry does not cover works exactly as before.
    for (const d of [{ ...dto, topic: "Trigonometry" }, { ...dto, subject: "Basket Weaving" }]) expect(await ask(wired, d)).toBe(await ask(new AiService(router), d));
  });

  it("gives a scheme of work the subject outline and records where it came from", async () => {
    await db.curriculumTaxonomy.deleteMany({ where: { subject, grade: 10, source: "TEST FIXTURE" } });
    await db.curriculumTaxonomy.create({ data: { id: `fixture-${tag}`, subject, grade: 10, level: "Senior", pathway: "Fixture pathway", track: "Fixture track", source: "TEST FIXTURE", topics: ["Fixture Rhythm"] } as any });
    const access = { teacher: async () => ({ ...teacher }), classes: async () => [{ id: 1, subject, stream: { grade: "Grade 10" } }] } as any;
    const sow = new SchemeOfWorkService(db as any, router, access, grounding);
    reply = () => ({ weeks: Array.from({ length: 13 }, (_, w) => ({ week: w + 1, ...Object.fromEntries(WEEK_FIELDS.map((k) => [k, k === "sub_strand" ? "Fixture Rhythm" : "Fixture text"])) })) });
    const scheme = await sow.generate(teacher.id, { subject, grade_level: 10, term: "Term 1", year: 2027 } as any);
    expect(prompts[prompts.length - 1]).toMatch(/fixture dance phrase[\s\S]*<\/curriculum>$/i);
    expect(await grounding.provenanceOf("scheme", scheme.id)).toMatchObject({ resource_type: "SCHEMES_OF_WORK", intended_profile: "TS" });
    reply = () => ({ topic: "Fixture", outcomes: "Fixture", activities: "Fixture", assessment: "Fixture" });
    const plan = await new TeacherEditableService(db as any, access, sow, router, grounding).generatePlan(teacher.id, { scheme_id: scheme.id, week: 1 });
    expect(prompts[prompts.length - 1]).toMatch(/clap a four-beat/i);
    // The scheme and the lesson plan written from it name the same outcomes.
    const from = async (kind: any, id: string) => (await grounding.provenanceOf(kind, id))!.outcomes.map((o) => o.id);
    expect(await from("scheme", scheme.id)).toEqual(expect.arrayContaining(await from("lesson_plan", plan.id)));

    reply = () => ({});
    const ask = async (run: () => Promise<unknown>) => { await run().catch(() => undefined); return prompts[prompts.length - 1]; };
    const topic = { grade: 10, subject, topic: "Fixture Rhythm" };
    expect(await ask(() => new CmsService(db as any, router, undefined, undefined, grounding).generateAiContent({ ...topic, batch_number: 1 } as any, admin))).toMatch(/clap a four-beat/i);
    expect(await ask(() => (new LessonService(db as any, router, audit, {} as any, {} as any, grounding) as any).generate(subject, topic.topic, 10, learner))).toMatch(/clap a four-beat/i);
  });

  it("records where a resource came from once, replacing an earlier version", async () => {
    const g = await grounding.find({ grade: 10, subject, resourceType: "SCHEMES_OF_WORK", profile: "TS", detail: "OUTLINE" });
    expect(g!.subStrands.length).toBeGreaterThanOrEqual(2);
    expect(g!.text).not.toContain("Respect");
    await grounding.record("scheme", [`fixture-${tag}`], g, teacher.id);
    await grounding.record("scheme", [`fixture-${tag}`], g, teacher.id);
    expect(await grounding.provenanceOf("scheme", `fixture-${tag}`)).toMatchObject({ level: "G10", resource_type: "SCHEMES_OF_WORK", publication_status: "UNPUBLISHED" });
  });

  it("plans a batch without AI and refuses to run it while switched off", async () => {
    const calls = ai.generateAssignment.mock.calls.length;
    const plan = await batches.preview(request);
    expect(plan).toMatchObject({ enabled: false, skipped: [] });
    expect(plan.jobs.length).toBe(plan.ai_requests);
    expect(plan.estimate.cost_usd).toBeCloseTo((plan.estimate.input_tokens * 1.32 + plan.estimate.output_tokens * 3.96) / 1e6, 5);
    expect(await batches.preview({ ...request, budget_usd: 0.01 })).toMatchObject({ within_budget: false });
    await expect(batches.start(request, admin)).rejects.toThrow(/switched off/);
    await expect(batches.preview({ ...request, resourceType: "LESSON_PLANS", profile: "LS" as any })).rejects.toMatchObject({ code: "RESOURCE_TYPE_NOT_AVAILABLE" });
    await expect(batches.preview({ ...request, quantity: 11 })).rejects.toThrow(/at most 10/);
    expect(ai.generateAssignment.mock.calls.length).toBe(calls);
  });

  let documentId: string, questionId: number;
  it("writes drafts, skips a repeated request, continues after an interruption and drops duplicates", async () => {
    flags.CURRICULUM_GENERATION_ENABLED = "true";
    const q = { ...request, subStrand: "Fixture Rhythm", quantity: 2, outcomes: (await grounding.plan({ grade: 10, subject, subStrand: "Fixture Rhythm", resourceType: "LESSON_PLANS", profile: "TS" })).subStrands[0].outcomes };
    await expect(batches.start({ ...q, budget_usd: undefined }, admin)).rejects.toThrow(/Set a budget/);
    await expect(batches.start({ ...q, budget_usd: 0.01 }, admin)).rejects.toThrow(/above the budget/);
    const { queued } = await batches.start(q, admin);
    expect(queued).toHaveLength(1);
    expect(await batches.start(q, admin)).toMatchObject({ queued: [], reused: 1 });
    let calls = 0;
    reply = () => { if (++calls === 2) throw Error("Provider stopped"); return written("LESSON_PLANS"); };
    await expect(run(queued[0])).rejects.toThrow(/AI generation failed/);
    reply = () => written("LESSON_PLANS");
    const done: any = await run(queued[0]);
    expect(done).toMatchObject({ count: 2, duplicates: 0 });
    documentId = done.documentIds[0];
    expect(done).toMatchObject({ requests: 2, input_tokens: 2000, output_tokens: 1000 });
    // The repository already holds these, so nothing more is requested; a larger request asks only for the rest.
    expect(await batches.start(q, admin)).toMatchObject({ queued: [], reused: 0, already_saved: 2 });
    expect(await batches.preview({ ...q, quantity: 5 })).toMatchObject({ already_saved: 2, resources: 3, ai_requests: 3 });
    expect(await batches.preview({ ...q, difficulty: "HARD" })).toMatchObject({ already_saved: 0 });
    expect(await grounding.provenanceOf("document", documentId)).toMatchObject({ generation: { model: "fixture-model", input_tokens: 1000, output_tokens: 500, resources: 1 } });
    // A job stops before its next request once the budget is spent, and keeps what it wrote.
    const small = await batches.start({ ...q, again: true, quantity: 3 }, admin), job = await db.contentLibraryJob.findUniqueOrThrow({ where: { id: small.queued[0] } });
    // Room for one longest answer (about $0.034) and a little more: the second request no longer fits.
    await db.contentLibraryJob.update({ where: { id: job.id }, data: { input: { ...(job.input as object), budget_usd: 0.036 } } });
    await expect(run(job.id)).rejects.toThrow(/used its budget/);
    expect(await db.personalResource.count({ where: { generation_job_id: job.id } })).toBe(1);
    // The interrupted request kept its hold, and the repeat was counted as a retry.
    const ledger = await db.aiGenerationCost.findMany({ where: { item_key: { startsWith: queued[0] } }, orderBy: { id: "asc" } });
    expect(ledger.map((r) => [r.status, r.attempt, r.actual_usd])).toEqual([["SUCCESS", 1, 0.0033], ["FAILED", 1, null], ["SUCCESS", 2, 0.0033]]);
    expect(ledger[0]).toMatchObject({ purpose: "CURRICULUM_BATCH", model: "fixture-model", input_tokens: 1000, output_tokens: 500, resources: 1, destination: { component: "teacher.planner", profile: "TS", resource_type: "LESSON_PLANS" }, prices: { confirmed: false } });
    // Two requests at once cannot both take the last of a budget.
    const costs = new AiCostService(db as any), budget = { key: `race-${tag}`, limit_usd: 0.05 };
    const race = await Promise.allSettled(Array.from({ length: 5 }, () => costs.reserve("p", 8000, {}, { purpose: "TEST", budget })));
    expect(race.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const row = await library.adminGet(documentId);
    expect(row).toMatchObject({ review_status: "DRAFT", level: "G10", type_code: "LESSON_PLANS", publications: [], provenance: { academic_review_status: "DRAFT", outcomes: [expect.anything(), expect.anything()] } });
    // The same text again is not stored twice.
    const again = await batches.start({ ...q, again: true, quantity: 1 }, admin);
    reply = () => ({ title: "Same text", body: row.body.toUpperCase().replace(/^## (.+)$/gm, (_, h) => `## ${h}`) });
    expect(await run(again.queued[0])).toMatchObject({ count: 0, duplicates: 1 });
  });

  it("stores questions in the existing question bank as unapproved rows", async () => {
    reply = () => { const q = questions(); q.questions.forEach((x: any, i) => (x.outcome = i ? 1 : 99)); return q; };
    const { queued } = await batches.start({ ...request, resourceType: "PRACTICE_QUESTIONS", profile: "LS", strand: "Fixture Performing", subStrand: "Fixture Movement", quantity: 20, again: true }, admin);
    const out: any = await run(queued[0]);
    const rows = await db.questionBank.findMany({ where: { id: { in: out.questionIds } } });
    expect(rows.length).toBe(out.count);
    expect(rows.every((r) => r.status === "GENERATED" && r.grade === "Grade 10" && r.subject === subject && r.explanation)).toBe(true);
    expect(await grounding.provenanceOf("question", rows[0].id)).toMatchObject({ resource_type: "PRACTICE_QUESTIONS", generation: { model: "fixture-model", resources: 15 } });
    const outcomes = async (id: number) => (await grounding.provenanceOf("question", id))!.outcomes.length;
    expect([await outcomes(out.questionIds[0]), await outcomes(out.questionIds[1])]).toEqual([2, 1]);
    questionId = out.questionIds[1];
    const calls = ai.generateAssignment.mock.calls.length;
    expect(((await run(queued[0])) as any).questionIds).toEqual(out.questionIds);
    expect(ai.generateAssignment.mock.calls.length).toBe(calls);
  });

  it("publishes only an approved, unchanged document to the chosen accounts", async () => {
    const pub = { profile: "TS" as const, school_id: schoolId };
    await expect(library.publish(documentId, pub, admin)).rejects.toThrow(/switched off/);
    flags.CURRICULUM_PUBLISHING_ENABLED = "true";
    await expect(library.publish(documentId, pub, admin)).rejects.toThrow(/Approve this document/);
    const draft = await library.adminGet(documentId);
    const approve = { decision: "APPROVED" as const, updated_at: draft.updated_at.toISOString() };
    await library.review(documentId, approve, admin);
    await expect(library.review(documentId, approve, admin)).rejects.toThrow(/changed/);
    expect(await library.list(teacher)).toEqual([]);
    await expect(library.publish(documentId, { profile: "LS" }, admin)).rejects.toThrow(/not for that audience/);
    await expect(library.publish(documentId, { ...pub, cycle_weeks: 4 }, admin)).rejects.toThrow(/cycle/);
    const later = await library.publish(documentId, { ...pub, publish_at: new Date(Date.now() + 86_400_000).toISOString() }, admin);
    expect(await library.list(teacher)).toEqual([]);
    await expect(library.publish(documentId, pub, admin)).rejects.toThrow(/already published/);
    await library.unpublish(documentId, later.id, admin);
    const live = await library.publish(documentId, pub, admin);
    expect((await library.list(teacher)).map((d) => d.id)).toEqual([documentId]);
    expect((await library.get(documentId, teacher)).body).toContain(tag);
    expect(await library.list({ ...teacher, schoolId: otherSchool })).toEqual([]);
    expect(await library.list(learner)).toEqual([]);
    await library.unpublish(documentId, live.id, admin);
    expect(await library.list(teacher)).toEqual([]);
    await library.publish(documentId, { ...pub, requires_subscription: true }, admin);
    expect(await library.list(teacher)).toEqual([]);
    await db.school.update({ where: { id: schoolId }, data: { subscriptionStatus: "ACTIVE" } });
    expect(await library.list(teacher)).toHaveLength(1);
    // Editing sends it back to review and takes it down.
    const now = await library.adminGet(documentId);
    await library.edit(documentId, { title: "Edited fixture", body: `${now.body}\n\nEdited.`, updated_at: now.updated_at.toISOString() }, admin);
    expect(await library.adminGet(documentId)).toMatchObject({ review_status: "DRAFT", publications: [] });
    expect(await library.list(teacher)).toEqual([]);
  });

  it("shows learners only their own grade and subjects", async () => {
    reply = () => written("LEARNER_NOTES");
    const { queued } = await batches.start({ ...request, resourceType: "LEARNER_NOTES", profile: "LS", subStrand: "Fixture Rhythm", again: true }, admin);
    const id = ((await run(queued[0])) as any).documentIds[0], row = await library.adminGet(id);
    await library.review(id, { decision: "APPROVED", updated_at: row.updated_at.toISOString() }, admin);
    await library.publish(id, { profile: "LS" }, admin);
    expect(await library.list(otherGrade)).toEqual([]);
    expect((await library.list(learner)).map((d) => d.id)).toContain(id);
    await db.user.update({ where: { id: learner.id }, data: { elective_subjects: ["Biology"] } });
    expect(await library.list(learner)).toEqual([]);
    await db.user.update({ where: { id: learner.id }, data: { elective_subjects: [subject] } });
    flags.CURRICULUM_PUBLISHING_ENABLED = "false";
    expect(await library.list(learner)).toEqual([]);
    flags.CURRICULUM_PUBLISHING_ENABLED = "true";
  });

  it("sends one reviewed activity to the right lab, lets a learner finish it, and never twice", async () => {
    reply = () => written("LABORATORY_ACTIVITY");
    const ask = { ...request, resourceType: "LABORATORY_ACTIVITY", profile: "LS" as const, subStrand: "Fixture Rhythm", again: true };
    await expect(batches.preview({ ...ask, lab: "pure", tool: "pure.none" })).rejects.toThrow(/no such tool/);
    await expect(batches.preview({ ...ask, lab: "play" })).rejects.toThrow(/not for this grade/);
    expect(((await batches.preview(ask)) as any).destination).toEqual({ component: "learner.labs", lab: "music", tool: null });
    await expect(batches.preview({ ...ask, lab: "music", tool: "music.dance" })).rejects.toThrow(/not built yet/);
    const { queued } = await batches.start({ ...ask, lab: "music", tool: "music.beat-maker" }, admin);
    const id = ((await run(queued[0])) as any).documentIds[0], row = await library.adminGet(id);
    const place = { component: "learner.labs", lab: "music", tool: "music.beat-maker" };
    expect(row.provenance).toMatchObject({ destination: place });
    await library.review(id, { decision: "APPROVED", updated_at: row.updated_at.toISOString() }, admin);
    const made = await library.publish(id, { profile: "LS" }, admin);
    expect(made).toMatchObject(place);
    await expect(library.publish(id, { profile: "LS" }, admin)).rejects.toThrow(/already published/);
    // The learner's own lab for this grade decides, not the subject of the activity.
    expect((await library.list(learner, { component: "learner.labs" })).map((d) => d.id)).toEqual([]);
    const real = students.getStudentScope.bind(students);
    const music = jest.spyOn(students, "getStudentScope").mockImplementation(async (...a: Parameters<typeof real>) => ({ ...(await real(...a)), pathway: "Arts & Sports Science", track: "Music" }));
    expect(await library.list(learner, { component: "learner.labs" })).toMatchObject([{ id, places: [place], progress: null }]);
    expect(await library.list(learner, { component: "learner.study-hub" })).not.toContainEqual(expect.objectContaining({ id }));
    expect(await library.get(id, learner)).toMatchObject({ places: [{ open: { route: "/student/labs/music/beat-maker" } }], curriculum: { subject, sub_strands: [{ sub_strand: "1.1 Fixture Rhythm" }], outcomes: expect.arrayContaining([expect.any(String)]) } });
    await expect(library.progress(id, { status: "COMPLETED" }, otherGrade)).rejects.toThrow(/not found/i);
    await library.progress(id, { status: "COMPLETED", evidence: "My beat" }, learner);
    expect(await library.progress(id, { status: "STARTED" }, learner)).toMatchObject({ status: "COMPLETED", evidence: "My beat" });
    // A teacher sees it to assign it, but another kind of account does not.
    expect(await library.list(teacher, { audience: "LEARNERS" })).toContainEqual(expect.objectContaining({ id, mine: true }));
    await expect(library.list(learner, { audience: "LEARNERS" })).rejects.toThrow(/Teacher access/);
    music.mockRestore();
    await library.unpublish(id, made.id, admin);
    expect(await db.personalResourceProgress.count({ where: { resource_id: id, user_id: learner.id } })).toBe(1);

    // A holiday from the calendar gives both dates; moving the holiday moves its publications.
    const calendar = new AcademicCalendarService(db as any, students);
    await db.personalResourcePublication.deleteMany({ where: { period: { name: { startsWith: "Fixture" } } } });
    await db.academicPeriod.deleteMany({ where: { name: { startsWith: "Fixture" } } });
    const holiday = { name: `Fixture holiday ${tag}`, kind: "HOLIDAY" as const, starts_on: "2091-04-05", ends_on: "2091-04-25" };
    const period = (await calendar.save(holiday, admin)).find((p) => p.name === holiday.name)!;
    await expect(calendar.save({ ...holiday, name: "Fixture clash" }, admin)).rejects.toThrow(/overlap/);
    await expect(calendar.save({ ...holiday, starts_on: "2092-02-30", ends_on: "2092-03-30" }, admin)).rejects.toThrow(/real calendar/);
    const plan = { ids: [id], profiles: ["LS", "LI"] as any, every: "ONCE" as const, rotate_by: "NONE" as const, per_release: 5, period_id: period.id };
    const before = await db.personalResourcePublication.count({ where: { resource_id: id } });
    expect(await library.schedule(plan)).toMatchObject({ publications: 2, left: [], skipped: [], releases: [{ release: 1, publish_at: new Date("2091-04-04T21:00:00Z"), expires_at: new Date("2091-04-25T21:00:00Z") }] });
    expect(await db.personalResourcePublication.count({ where: { resource_id: id } })).toBe(before);
    const both = await Promise.allSettled([library.schedule(plan, admin), library.schedule(plan, admin)]);
    expect(both.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await db.personalResourcePublication.count({ where: { resource_id: id } })).toBe(before + 2);
    expect(await library.schedule(plan)).toMatchObject({ publications: 0, skipped: [{ id, reason: expect.stringMatching(/already published/) }] });
    await calendar.save({ ...holiday, starts_on: "2091-04-06" }, admin, period.id);
    expect((await db.personalResourcePublication.findFirstOrThrow({ where: { period_id: period.id } })).publish_at).toEqual(new Date("2091-04-05T21:00:00Z"));
    await expect(calendar.remove(period.id)).rejects.toThrow(/use this period/);
    const series = (await db.personalResourcePublication.findFirstOrThrow({ where: { period_id: period.id } })).series_id!;
    expect(await library.cancelSeries(series, admin)).toEqual({ removed: 2 });
    await calendar.remove(period.id);
  });

  it("assigns a published activity and holiday work, and shows progress only where it belongs", async () => {
    const assignments = new AssignmentsService(db as any, {} as any, {} as any, grounding);
    const progress = new LearningProgressService(db as any, grounding, library, { load: async () => ({ queue: [{ subject, priority: 3 }] }) } as any, students);
    const id = (await db.personalResource.findFirstOrThrow({ where: { type_code: "LABORATORY_ACTIVITY", review_status: "APPROVED", subject, body: { contains: tag } } })).id;
    const question = { questionText: "Record your beat.", questionType: "SHORT_ANSWER" as any, points: 4, config: { shortAnswer: { keywords: ["beat"] } } };
    const dto = { title: "Beat practical", subject, grade: "10", questions: [question], libraryResourceId: id } as any;
    await expect(assignments.create(dto, admin)).rejects.toThrow(/no longer published/);
    await library.publish(id, { profile: "LS", component: "learner.assignments" }, admin).catch((e) => expect(e.message).toMatch(/not shown/));
    await library.publish(id, { profile: "TS", lab: "music" }, admin);
    const made: any = await assignments.create(dto, admin);
    expect(await db.assignmentSetting.findUniqueOrThrow({ where: { assignment_id: made.id } })).toMatchObject({ purpose: "PRACTICAL", resource_id: id });
    expect((await grounding.provenanceOf("assignment_question", made.questions[0].id))!.outcomes[0].sub_strand).toBe("1.1 Fixture Rhythm");
    // Editing the questions keeps the outcome of the one that did not change.
    const edited: any = await assignments.update(made.id, { questions: [question, { ...question, questionText: "New one." }] } as any, admin);
    expect(await grounding.provenanceOf("assignment_question", edited.questions[0].id)).not.toBeNull();
    expect(await grounding.provenanceOf("assignment_question", edited.questions[1].id)).toBeNull();

    const term = await db.academicPeriod.create({ data: { name: `Fixture term ${tag}`, kind: "TERM", starts_on: new Date("2093-01-04"), ends_on: new Date("2093-04-02"), created_by: admin.id } });
    const rest = await db.academicPeriod.create({ data: { name: `Fixture break ${tag}`, kind: "HOLIDAY", starts_on: new Date("2093-04-03"), ends_on: new Date("2093-04-25"), created_by: admin.id } });
    const holiday = { ...dto, title: "Holiday work", libraryResourceId: undefined, purpose: "HOLIDAY" };
    await expect(assignments.create({ ...holiday, periodId: term.id }, admin)).rejects.toThrow(/Choose a holiday/);
    await expect(assignments.create({ ...holiday, purpose: "HOMEWORK", periodId: rest.id }, admin)).rejects.toThrow(/Only holiday work/);
    expect(((await assignments.create({ ...holiday, periodId: rest.id }, admin)) as any).dueDate).toEqual(new Date("2093-04-25T20:59:59Z"));
    const seen: any[] = await assignments.findAll({ ...learner });
    expect(seen.find((a) => a.title === "Holiday work")).toMatchObject({ purpose: "HOLIDAY", periodName: rest.name });
    await db.academicPeriod.deleteMany({ where: { id: { in: [term.id, rest.id] } } });

    // Nothing is claimed before release, and three answers are needed for a judgement.
    const outcome = (await grounding.provenanceOf("assignment_question", edited.questions[0].id))!;
    await grounding.carry([{ kind: "assignment_question", id: String(edited.questions[0].id), to: edited.questions[1].id }], admin.id);
    const third: any = await assignments.create({ ...dto, title: "Third" }, admin);
    const mark = (assignmentId: number, answers: { questionId: number; pointsAwarded: number }[], released = true) => db.submission.create({ data: { assignmentId, studentId: learner.id, resultsReleasedAt: released ? new Date() : null, answers: { create: answers.map((a) => ({ ...a, studentAnswer: "x" })) } } });
    await mark(made.id, edited.questions.map((q: any) => ({ questionId: q.id, pointsAwarded: 1 })));
    const hidden = await mark(third.id, [{ questionId: third.questions[0].id, pointsAwarded: 0 }], false);
    expect(await progress.mine(learner)).toMatchObject([{ sub_strand: outcome.outcomes[0].sub_strand, answers: 2, percent: 25, state: "TOO_FEW" }]);
    await db.submission.update({ where: { id: hidden.id }, data: { resultsReleasedAt: new Date() } });
    expect(await progress.mine(learner)).toMatchObject([{ answers: 3, percent: 17, state: "NEEDS_WORK" }]);
    expect(await progress.mine(otherGrade)).toEqual([]);
    // Without an assigned class a teacher sees no learner, whatever they ask for.
    await expect(progress.taught(teacher, {})).rejects.toThrow(/no assigned classes/);
    const stream = await db.stream.create({ data: { school_id: schoolId, grade: "Grade 10", name: `S${tag}` } as any });
    await db.teacherAssignment.create({ data: { teacher_id: teacher.id, school_id: schoolId, stream_id: stream.id, subject } as any });
    expect(await progress.taught(teacher, {})).toEqual([]);
    await db.studentProfile.upsert({ where: { userId: learner.id }, create: { userId: learner.id, grade: "Grade 10", stream: `S${tag}` }, update: { stream: `S${tag}` } });
    expect(await progress.taught(teacher, { grade: "Grade 10", subject })).toMatchObject([{ learners: 1, state: "NEEDS_WORK" }]);
    expect(await progress.taught(teacher, { subject: "Biology" })).toEqual([]);
    // The learner is pointed to a published resource on what they missed.
    const advice = await progress.recommendations(learner);
    expect(advice.items[0]).toMatchObject({ reason: "You lost marks on 1.1 Fixture Rhythm.", href: "/student/study-hub/library" });
    expect(await progress.recommendations(otherGrade)).toMatchObject({ items: [] });

    // A submitted mock shows marks by outcome when its questions name one.
    const mock = await db.kjseaMockAttempt.create({ data: { schoolId, studentId: learner.id, seed: 1, subject, source: "BANK", status: "SUBMITTED", score: 0, answers: { q1: 1 }, questions: [{ id: "q1", sourceQuestionId: questionId, topic: "T", area: "A", question: "Q", options: ["a", "b"], correctIndex: 0, explanation: "e" }] as any } });
    const kjsea = new KjseaService(db as any, grounding);
    expect(await kjsea.get(mock.id, learner)).toMatchObject({ outcomes: [{ sub_strand: "1.2 Fixture Movement", marks: 0, of: 1 }] });
    await db.kjseaMockAttempt.update({ where: { id: mock.id }, data: { status: "DRAFT" } });
    expect(await kjsea.get(mock.id, learner)).not.toHaveProperty("outcomes");
  });

  it("lets a teacher write a private document only for what they teach", async () => {
    reply = () => written("LESSON_PLANS");
    const dto = { type_code: "LESSON_PLANS", grade: "Grade 10", subject, topic: "Fixture Rhythm" };
    const row = await library.generateOwn(dto, teacher);
    expect(await grounding.provenanceOf("document", row.id)).toMatchObject({ intended_profile: "TS" });
    await expect(library.adminGet(row.id)).rejects.toThrow(/not found/i);
    await expect(library.generateOwn({ ...dto, grade: "Grade 9" }, teacher)).rejects.toThrow(/you teach/);
    await expect(library.generateOwn(dto, learner)).rejects.toThrow(/Teacher or trainee/);
    flags.CURRICULUM_GENERATION_ENABLED = "false";
    await expect(library.generateOwn(dto, teacher)).rejects.toThrow(/switched off/);
    flags.CURRICULUM_GENERATION_ENABLED = "true";
  });

  it("shows teachers and trainees confirmed curriculum only, their own subjects first", async () => {
    const explorer = new CurriculumExplorerService(db as any, grounding, { classes: async () => [{ subject, stream: { grade: "Grade 10" } }, { subject: "Unapproved", stream: { grade: "Grade 10" } }] } as any);
    const seen = await explorer.subjects(teacher);
    expect(seen.mine).toEqual([{ level: "G10", subject, ready: true }, { level: "G10", subject: "Unapproved", ready: false }]);
    expect(seen.others.some((o) => o.subject === subject && o.level === "G10")).toBe(false);
    const page = await explorer.browse({ level: "G10", subject });
    expect(page.version).toBe(upload.version);
    expect(page.sub_strands.map((s) => s.sub_strand)).toEqual(["1.1 Fixture Rhythm", "1.2 Fixture Movement"]);
    expect(page.sub_strands.flatMap((s) => s.outcomes).length).toBeGreaterThan(1);
    expect((await explorer.browse({ level: "G10", subject: "Unapproved" })).sub_strands).toEqual([]);

    const trainee: any = await db.user.create({ data: { name: "Trainee", role: "TEACHER_TRAINEE", schoolId, traineeProfile: { create: { phone: "0700000000" } } } });
    const offered = await explorer.choices(trainee);
    expect(offered.practice_levels).toHaveLength(8);
    await expect(explorer.choose({ learning_areas: ["Invented area"], practice_levels: [], practice_subjects: [] }, trainee)).rejects.toThrow(/listed learning areas/);
    const area = "Fixture Methods", choose = new CurriculumExplorerService(db as any, Object.assign(Object.create(grounding), {
      courses: async (levels: string[]) => [{ level: "DTE", subject: area }, { level: "G4", subject: "Mathematics" }].filter((c) => levels.includes(c.level)),
    }), {} as any);
    await choose.choose({ learning_areas: [area, area], practice_levels: ["G4"], practice_subjects: ["Mathematics"] }, trainee);
    expect((await choose.subjects(trainee)).mine).toEqual([{ level: "DTE", subject: area, use: "COURSE", ready: false }, { level: "G4", subject: "Mathematics", use: "PRACTICE", ready: false }]);

    // A trainee writes for a class with the class curriculum, and takes only methods from the diploma course.
    const both = Object.assign(Object.create(grounding), {
      require: async (q: any) => (q.grade === "DTE" ? { text: "\nDIPLOMA METHOD", provenance: {}, subStrands: [] } : grounding.require({ ...q, grade: 10, subject })),
    });
    const mine = new LibraryDocumentService(db as any, both, { profile: async () => "DT", resourceTypes: async () => [{ code: "SAMPLE_LESSON_PLANS" }], createPersonal: async (d: any, a: any) => db.personalResource.create({ data: { ...d, owner_id: a.id } }) } as any, students, {} as any, {} as any, new DocumentWriterService(router), audit, { check: async () => ({}) } as any, {} as any);
    reply = () => written("SAMPLE_LESSON_PLANS");
    const dto = { type_code: "SAMPLE_LESSON_PLANS", grade: "Grade 4", subject: "Mathematics", topic: "Fixture Rhythm", method_area: area };
    const row = await mine.generateOwn(dto, trainee);
    expect(prompts.at(-1)).toMatch(/Fixture Rhythm[\s\S]*only for teaching methods[\s\S]*DIPLOMA METHOD/);
    expect(await grounding.provenanceOf("document", row.id)).toMatchObject({ level: "G10", intended_profile: "DT" });
    await expect(mine.generateOwn({ ...dto, grade: "Grade 8" }, trainee)).rejects.toThrow(/pre-primary or primary/);
    await expect(mine.generateOwn({ ...dto, grade: "DTE" }, trainee)).rejects.toThrow(/writes for a class/);
  });

  it("tests unconfirmed curriculum only outside production, and stores nothing", async () => {
    const testing = new ProvisionalTestingService(db as any, grounding, new DocumentWriterService(router)), q = { level: "G10", subject, resourceType: "LESSON_PLANS" };
    await expect(testing.preview(q)).rejects.toThrow(/never runs in production/);
    const env = process.env.NODE_ENV;
    process.env.CURRICULUM_PROVISIONAL_TESTING_ENABLED = "true";
    try {
      process.env.NODE_ENV = "production";
      await expect(testing.generate(q, admin)).rejects.toThrow(/never runs in production/);
      process.env.NODE_ENV = "test";
      expect(await testing.preview(q)).toMatchObject({ text: expect.stringContaining("UNCONFIRMED COPY"), outcomes: expect.arrayContaining([expect.any(String)]) });
      reply = () => written("LESSON_PLANS");
      const before = await Promise.all([db.personalResource.count(), db.curriculumResourceProvenance.count()]);
      expect(await testing.generate(q, admin)).toMatchObject({ stored: false, notice: expect.stringMatching(/Do not share/) });
      expect(await Promise.all([db.personalResource.count(), db.curriculumResourceProvenance.count()])).toEqual(before);
      expect((await testing.status()).filter((r) => r.subject === subject).map((r) => r.status)).toContain("CONFIRMED");
    } finally { process.env.NODE_ENV = env; delete process.env.CURRICULUM_PROVISIONAL_TESTING_ENABLED; }
  });

  it("stops using outcomes whose approval is withdrawn", async () => {
    const draft = await library.adminGet(documentId);
    const count = await db.curriculumReview.count({ where: { fingerprint, status: "APPROVED", candidate: { course } } });
    await reviews.decideSubject({ fingerprint, course, action: "WITHDRAW", expected: count, reason: "Fixture withdrawn" }, admin);
    expect(await code(library.review(documentId, { decision: "APPROVED", updated_at: draft.updated_at.toISOString() }, admin))).toBe("OUTCOME_NOT_AVAILABLE");
    expect(await grounding.find({ grade: 10, subject, resourceType: "LESSON_PLANS", profile: "TS" })).toBeNull();
    // A bank question written from them can no longer be approved, alone or in bulk; nothing is deleted.
    await expect(bank.approve(questionId, admin)).rejects.toThrow(/withdrawn or changed/);
    expect(await bank.bulkApprove({ scope: "IDS", ids: [questionId] } as any, admin)).toMatchObject({ approved: 0, invalid: 1 });
    await db.questionBank.update({ where: { id: questionId }, data: { status: "APPROVED" } });
    await expect(bank.publishToIndependentStudents({ questionIds: [questionId], title: "Fixture" } as any, admin)).rejects.toThrow(/withdrawn or changed/);
    expect(await grounding.provenanceOf("question", questionId)).not.toBeNull();
  });

  it("gives every active content type a place for each of its audiences", async () => {
    const rows = await db.curriculumResourceTypeProfile.findMany({ where: { type: { status: "ACTIVE" } } });
    expect(rows.filter((r) => !placesFor(r.type_code, r.profile).length)).toEqual([]);
  });

  it("repeats a publishing cycle by week", () => {
    const start = new Date("2027-01-04T00:00:00Z"), week = (w: number) => new Date(start.getTime() + w * 7 * 86_400_000 + 1000);
    const p = { publish_at: start, expires_at: null, cycle_weeks: 4, cycle_week: 2 };
    expect([0, 1, 2, 3, 4, 5].map((w) => isLive(p, week(w)))).toEqual([false, true, false, false, false, true]);
    expect(isLive({ ...p, cycle_weeks: null, cycle_week: null, expires_at: week(1) }, week(2))).toBe(false);
  });
});

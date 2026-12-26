import { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";
import { CurriculumAlignmentService } from "../curriculum-registry/alignment.service";
import { designFixture } from "../curriculum-registry/design.fixture";
import { DESIGN_SNAPSHOT, DesignImportService } from "../curriculum-registry/design-import.service";
import { CurriculumEligibilityService } from "../curriculum-registry/eligibility.service";
import { CurriculumGroundingService } from "../curriculum-registry/grounding.service";
import { CurriculumReviewService } from "../curriculum-registry/review.service";
import { LanguageLabWriterService } from "../question-bank/language-lab-writer.service";
import { LanguageLabStaffService } from "./language-lab-staff.service";
import { LanguageLabService } from "./language-lab.service";
import { LANGUAGE_JOB, languageBudget } from "./language-lab.writer.policy";
import { StudentLabsController } from "./labs.controller";
import { StudentLabsService } from "./labs.service";
import { StudentScopeService } from "./student-scope.service";

/** Who can open what, and what is kept. The curriculum text is an invented fixture. */
const DATABASE = process.env.CURRICULUM_REVIEW_TEST_DATABASE_URL;
const suite = DATABASE ? describe : describe.skip;
jest.setTimeout(60000);

suite("Language Lab on PostgreSQL", () => {
  const tag = randomUUID().slice(0, 8), fingerprint = DESIGN_SNAPSHOT, subject = "French", course = "G10-french";
  let db: PrismaClient, reviews: CurriculumReviewService, lab: LanguageLabService, staff: LanguageLabStaffService, labs: StudentLabsController, grounding: CurriculumGroundingService;
  let admin: any, teacher: any, otherTeacher: any, learner: any, classmate: any, stem: any, noFrench: any, junior: any, independent: any, trial: any, expired: any, foreign: any, unpaid: any, edition: string, outcomes: { id: string; text: string }[];
  const body = (n: string) => ({
    instructions: "Read, then answer.", passage: { text: `Fixture passage ${n}.` }, next: "Read it again aloud.",
    items: [
      { id: "q1", type: "CHOICE", prompt: "Choose", options: ["un", "deux"], answer: 1, explanation: "Secret explanation." },
      { id: "q2", type: "WRITE", prompt: "Write two sentences.", checklist: ["I used a verb"] },
    ],
  });
  const dto = (title: string, over: object = {}): any => ({ grade: 10, subject, skill: "READING", title: `${title} ${tag}`, outcomeId: outcomes[0].id, body: body(title), ...over });
  const full = { q1: 1, q2: { text: "Je lis. Tu lis.", checks: [0] } };
  const status = (p: Promise<unknown>) => p.then(() => 200, (e) => e.status ?? e.message);
  const decide = async (type: "COURSE" | "EDITION" | "CANDIDATE", id: string, action: any, extra: object = {}) =>
    reviews.decide({ type, id, action, fingerprint, expectedVersion: (await reviews.history({ type, id, fingerprint })).version, ...extra }, admin);
  const approve = async (d: any) => { return staff.create(d, admin); };
  const mineOf = async (who: any) => ((await lab.overview(who)).subjects as any[]).find((s) => s.subject === subject);

  beforeAll(async () => {
    const url = new URL(DATABASE!);
    if (url.hostname !== "127.0.0.1" || !/^\/curriculum_\w*test$/.test(url.pathname)) throw Error("Use a disposable local curriculum_*test database");
    db = new PrismaClient({ datasources: { db: { url: DATABASE! } } });
    grounding = new CurriculumGroundingService(db as any, new CurriculumAlignmentService(db as any, new CurriculumEligibilityService(db as any)));
    const scopes = new StudentScopeService(db as any);
    reviews = new CurriculumReviewService(db as any); lab = new LanguageLabService(db as any, scopes, grounding); staff = new LanguageLabStaffService(db as any, grounding, lab);
    labs = new StudentLabsController(new StudentLabsService(db as any, scopes), db as any, lab);
    const school = (name: string, subscriptionStatus: any = "ACTIVE") => db.school.create({ data: { name, code: `${name}${tag}`, subscriptionStatus } });
    const [a, b, solo, off] = [await school("LabA"), await school("LabB"), await school("LabSolo"), await school("LabOff", "TRIAL")];
    const user = (name: string, role: any, schoolId: number, extra: object = {}) => db.user.create({ data: { name, role, schoolId, ...extra } });
    const student = (name: string, schoolId: number, grade = 10, electives: string[] = [subject, "Biology", "Physics"], extra: object = {}, stream = "East") =>
      user(name, "STUDENT", schoolId, { grade: `Grade ${grade}`, admissionNumber: `${name}${tag}`, elective_subjects: grade >= 10 ? electives : [], studentProfile: { create: { grade: `Grade ${grade}`, stream } }, ...extra });
    admin = await user("Admin", "PLATFORM_ADMIN", a.id); teacher = await user("Teacher", "TEACHER", a.id); otherTeacher = await user("Other", "TEACHER", b.id);
    for (const [t, s] of [[teacher, a], [otherTeacher, b]] as const) {
      const stream = await db.stream.create({ data: { name: "East", grade: "Grade 10", school_id: s.id } });
      await db.teacherAssignment.create({ data: { teacher_id: t.id, school_id: s.id, stream_id: stream.id, subject } });
    }
    learner = await student("Learner", a.id); classmate = await student("Classmate", a.id, 10, undefined, {}, "West"); foreign = await student("Foreign", b.id);
    noFrench = await student("NoFrench", a.id, 10, ["Biology", "Physics", "Chemistry"]); junior = await student("Junior", a.id, 8);
    independent = await student("Solo", solo.id, 10, undefined, { subscriptionExpiresAt: new Date(Date.now() + 864e5) }, ""); trial = await student("Trial", solo.id, 10, undefined, { isIndependentTrial: true });
    expired = await student("Expired", solo.id, 10, undefined, { subscriptionExpiresAt: new Date(Date.now() - 864e5) }); unpaid = await student("Unpaid", off.id);
    const pathway = await db.pathway.upsert({ where: { key: "stem" }, update: {}, create: { key: "stem", name: "STEM", description: "Fixture", icon: "x" } });
    const track = await db.track.findFirst({ where: { pathwayId: pathway.id, name: "Pure Sciences" } }) ?? await db.track.create({ data: { key: "pure-sciences", name: "Pure Sciences", description: "Fixture", icon: "x", pathwayId: pathway.id, requiredSubjects: [], careers: [], skills: [], universitiesKenya: [], universitiesIntl: [] } });
    stem = await student("Stem", a.id); await db.studentProfile.update({ where: { userId: stem.id }, data: { pathway: "STEM" } });
    await db.studentPathwaySelection.create({ data: { studentId: stem.id, schoolId: a.id, trackId: track.id, isActive: true } });

    // Clear what an earlier run left, then import an invented French design.
    const old = { fingerprint, status: "APPROVED" as const }, left = await db.curriculumReview.count({ where: { ...old, candidate: { course } } });
    if (left) await reviews.decideSubject({ fingerprint, course, action: "WITHDRAW", expected: left, reason: "New fixture run" }, admin);
    for (const r of await db.curriculumReview.findMany({ where: { ...old, OR: [{ course_id: course }, { edition: { ranges: { some: { course } } } }] } })) await decide(r.entity_type as any, (r.course_id ?? r.edition_id)!, "WITHDRAW", { reason: "New fixture run" });
    const version = `fixture ${tag}`;
    await new DesignImportService(db as any).importSupplied({ buffer: Buffer.from(designFixture(subject) + `\n\nTEST FIXTURE ${tag}\n`), originalname: "fixture.md" } as any, { level: "G10", subject, version, publication: "UNCONFIRMED", usageNote: "Invented fixture." } as any);
    edition = (await db.curriculumImportEdition.findFirstOrThrow({ where: { fingerprint, version } })).id;
    outcomes = (await db.curriculumImportCandidate.findMany({ where: { fingerprint, edition }, orderBy: [{ page_no: "asc" }, { ordinal: "asc" }] })).map((c) => ({ id: c.id, text: c.action_hint }));
  });
  afterAll(async () => {
    if (await db.curriculumReview.findFirst({ where: { fingerprint, course_id: course, status: "APPROVED" } })) await decide("COURSE", course, "WITHDRAW", { reason: "Test finished" });
    await db?.$disconnect();
  });

  it("offers nothing and accepts no activity while outcomes are pending", async () => {
    expect(await mineOf(learner)).toMatchObject({ coverage: "AWAITING_REVIEW", activities: [], next: null });
    expect(await status(staff.create(dto("Early"), admin))).toBe(400);
    await decide("EDITION", edition, "APPROVE", { reason: "Invented fixture", rightsConfirmed: true });
    const before = await reviews.history({ type: "COURSE", id: course, fingerprint });
    if (!["APPROVED", "PENDING"].includes(before.status)) await decide("COURSE", course, "REOPEN", { reason: "New fixture run" });
    if (before.status !== "APPROVED") await decide("COURSE", course, "APPROVE");
    for (const o of outcomes.slice(0, 2)) await decide("CANDIDATE", o.id, "APPROVE", { reason: "Fixture" });
    expect(await mineOf(learner)).toMatchObject({ coverage: "NO_ACTIVITIES", outcomes: 2 });
    expect(await status(staff.create(dto("Pending outcome", { outcomeId: outcomes[2].id }), admin))).toBe(400);
  });

  it("shows a new activity at once, to enrolled learners of the grade only", async () => {
    const draft = await staff.create(dto("First"), admin);
    for (const who of [learner, foreign, stem, independent]) { expect((await mineOf(who))!.activities).toHaveLength(1); expect(await status(lab.activity(draft.id, who))).toBe(200); }
    for (const who of [noFrench, junior, trial, expired, unpaid]) { expect([undefined, 0]).toContain((await mineOf(who))?.activities.length); expect(await status(lab.activity(draft.id, who))).toBe(403); expect(await status(lab.start(draft.id, who))).toBe(403); }
    const seen = await lab.activity(draft.id, learner);
    expect(seen).toMatchObject({ grade: 10, subject, source: { outcome: outcomes[0].text, strand: "1.0 Fixture Performing", subStrand: "1.1 Fixture Rhythm", version: `fixture ${tag}` } });
    expect(JSON.stringify(seen)).not.toMatch(/Secret explanation|"answer"/);
  });

  it("adds the Language Lab beside a learner's own lab", async () => {
    expect(await labs.config(stem)).toMatchObject({ category: "STEM_PURE", route: "/student/labs/pure", more: [{ route: "/student/labs/languages" }] });
    expect(await labs.config(junior)).toEqual({ label: "Junior Science Lab", route: "/student/labs", category: null });
  });

  it("saves, resumes, marks and retries without changing finished work or other learners' work", async () => {
    const { id } = (await mineOf(learner))!.activities[0];
    const [one, two] = await Promise.all([lab.start(id, learner), lab.start(id, learner)]);
    expect(one.id).toBe(two.id);
    for (const who of [classmate, foreign]) { expect(await status(lab.save(one.id, 0, full, who))).toBe(404); expect(await status(lab.submit(one.id, 0, full, who))).toBe(404); }
    const saved = await lab.save(one.id, 0, { q1: 0, junk: 1 }, learner);
    expect(saved).toMatchObject({ revision: 1, answers: { q1: 0 }, status: "IN_PROGRESS" }); expect(saved).not.toHaveProperty("results");
    expect(await status(lab.save(one.id, 0, full, learner))).toBe(409);
    expect((await lab.start(id, learner)).answers).toEqual({ q1: 0 });
    expect(await status(lab.submit(one.id, 1, { q1: 0 }, learner))).toBe(400);
    const done = await lab.submit(one.id, 1, { ...full, q1: 0 }, learner);
    expect(done).toMatchObject({ status: "COMPLETED", score: 2, maxScore: 3, results: { q1: { answer: "deux", explanation: "Secret explanation." }, q2: { points: 2, max: 2 } } });
    expect(await status(lab.save(one.id, 2, full, learner))).toBe(409);
    const again = await lab.start(id, learner);
    expect(again).toMatchObject({ attempt: 2, answers: {}, revision: 0 });
    await lab.submit(again.id, 0, full, learner);
    expect((await mineOf(learner))!.activities[0].progress).toMatchObject({ completed: 2, best: { score: 3, max: 3 } });
    expect(await db.language_Work.findUnique({ where: { id: one.id } })).toMatchObject({ score: 2, attempt: 1 });
    expect((await mineOf(foreign))!.activities[0].progress.completed).toBe(0);
  });

  it("gives answers to teachers of that grade and subject only", async () => {
    expect(JSON.stringify(await staff.forTeacher(teacher))).toContain("Secret explanation");
    const maths = await db.user.create({ data: { name: "Maths", role: "TEACHER", schoolId: teacher.schoolId } }), stream = await db.stream.create({ data: { name: "North", grade: "Grade 10", school_id: teacher.schoolId } });
    await db.teacherAssignment.create({ data: { teacher_id: maths.id, school_id: teacher.schoolId, stream_id: stream.id, subject: "Mathematics" } });
    expect(await status(staff.forTeacher(maths as any))).toBe(403);
  });

  it("imports a file once and explains what it refused", async () => {
    const rows = [dto("Imported", { outcomeId: undefined, outcome: outcomes[1].text.toUpperCase() }), dto("Invented", { outcomeId: undefined, outcome: "an outcome nobody approved" }), dto("Broken", { body: {} })];
    expect((await staff.importAll(rows, admin)).results.map((r) => r.added)).toEqual([true, false, false]);
    expect((await staff.importAll(rows, admin)).results[0]).toMatchObject({ added: false, reason: "Already here." });
    expect((await staff.list(10, subject)).find((r) => r.title === `Imported ${tag}`)).toMatchObject({ status: "APPROVED", outdated: false });
  });

  it("shows an edit at once, keeps earlier results, and lets an administrator hide and show an activity", async () => {
    const row = await approve(dto("Edited")), w = await lab.start(row.id, foreign);
    await lab.submit(w.id, 0, full, foreign);
    expect(await staff.update(row.id, 1, dto("Edited", { body: { ...body("new"), next: "Changed next step." } }), admin)).toMatchObject({ status: "APPROVED", version: 2 });
    expect(await status(staff.update(row.id, 1, dto("Edited"), admin))).toBe(409);
    expect((await lab.activity(row.id, foreign)).last?.next).toBe("Read it again aloud.");
    await staff.decide(row.id, { action: "WITHDRAW", version: 2 }, admin);
    expect(await status(lab.activity(row.id, foreign))).toBe(404);
    expect((await lab.overview(foreign)).earlier).toMatchObject([{ title: `Edited ${tag}`, score: 3, maxScore: 3 }]);
    await staff.decide(row.id, { action: "APPROVE", version: 2 }, admin);
    expect(await status(lab.activity(row.id, foreign))).toBe(200);
  });

  describe("the automatic writer", () => {
    const choice = (n: number, right: string) => ({ type: "CHOICE", prompt: `Question ${n} ${tag}`, options: [right, "wrong a", "wrong b"], answer: right, explanation: "Because it fits." });
    const written = (title: string) => ({ title: `${title} ${tag}`, skill: "GRAMMAR", body: { instructions: "Choose the right answer.", next: "Say the answers aloud.", items: [1, 2, 3, 4, 5].map((n) => choice(n, `right ${n}`)) } });
    const prompts: string[] = [], costs: any[] = [];
    // The checker answers from the options alone, and gets `misses` wrong.
    const writer = (answer: () => unknown, misses = 0) => new LanguageLabWriterService(db as any, grounding, { generateAssignment: async (prompt: string, context: any) => {
      prompts.push(prompt); costs.push(context.cost);
      const usage = { promptTokens: 1000, completionTokens: 1000, totalTokens: 2000 };
      if (!prompt.startsWith("You are checking")) return { content: answer(), model: "fake", usage };
      const { questions } = JSON.parse(prompt.slice(prompt.lastIndexOf("\n") + 1));
      return { content: { answers: Object.fromEntries(questions.map((q: any, i: number) => [q.id, i < misses ? "wrong a" : q.options.find((o: string) => o.startsWith("right"))])) }, model: "fake", usage };
    } } as any);
    const job = () => ({ id: randomUUID(), input: { grade: 10, subject, outcome: outcomes[1].id } });
    const saved = process.env.CURRICULUM_GENERATION_ENABLED, limit = process.env.LANGUAGE_LAB_MONTHLY_USD;
    beforeAll(() => { process.env.CURRICULUM_GENERATION_ENABLED = "true"; });
    afterAll(async () => { for (const [k, v] of [["CURRICULUM_GENERATION_ENABLED", saved], ["LANGUAGE_LAB_MONTHLY_USD", limit]] as const) if (v === undefined) delete process.env[k]; else process.env[k] = v; await db.contentLibraryJob.deleteMany({ where: { kind: LANGUAGE_JOB } }); });

    it("publishes at once what the second reader agrees with, and leaves out what it does not", async () => {
      const made = await writer(() => written("Written"), 1).process(job(), admin);
      expect(made).toMatchObject({ questions: 4, dropped: 1, attempts: 1 });
      const seen = await lab.activity(made.activityId, learner);
      expect(seen).toMatchObject({ title: `Written ${tag}`, source: { outcome: outcomes[1].text, ai: true }, content: { items: { length: 4 } } });
      expect(costs[0]).toMatchObject({ purpose: "LANGUAGE_LAB", budget: { key: languageBudget(), limit_usd: 5 } });
      const check = prompts.find((p) => p.startsWith("You are checking"))!;
      expect(check).not.toMatch(/Because it fits|"answer":"right|explanation/);
      expect(prompts.join()).not.toMatch(/Learner|Je lis/);
    });
    it("publishes nothing after two unusable attempts", async () => {
      const before = await db.language_Activity.count();
      expect(await status(writer(() => written("Disputed"), 3).process(job(), admin))).toBe(422);
      expect(await status(writer(() => ({ title: "x" })).process(job(), admin))).toBe(422);
      expect(await status(writer(() => written("Written")).process(job(), admin))).toBe(422); // The title is taken.
      expect(await db.language_Activity.count()).toBe(before);
    });
    it("queues only outcomes without an activity, once, and stops when switched off or out of budget", async () => {
      const w = writer(() => written("Queued")), mine = async () => (await db.contentLibraryJob.findMany({ where: { kind: LANGUAGE_JOB, status: "QUEUED" } })).map((j) => j.input as any).filter((i) => i.subject === subject && i.grade === 10);
      process.env.LANGUAGE_LAB_MONTHLY_USD = "0"; expect(await w.plan()).toBe(0);
      process.env.LANGUAGE_LAB_MONTHLY_USD = "0.001"; expect(await w.plan()).toBe(0);
      delete process.env.LANGUAGE_LAB_MONTHLY_USD;
      await w.plan(); expect(await mine()).toEqual([]); // Its one sub-strand is covered.
      await db.contentLibraryJob.deleteMany({ where: { kind: LANGUAGE_JOB } });
      const kept = await db.curriculumResourceProvenance.findMany({ where: { kind: "language_activity", subject } });
      await db.curriculumResourceProvenance.deleteMany({ where: { kind: "language_activity", subject } });
      const [a, b] = await Promise.all([w.plan(), w.plan()]);
      expect(Math.min(a, b)).toBe(0); expect(await mine()).toHaveLength(1);
      expect(await w.plan()).toBe(0);
      await db.curriculumResourceProvenance.createMany({ data: kept as any });
      expect(await staff.writer()).toMatchObject({ on: true, limit_usd: 5, waiting: Math.max(a, b) });
    });
    it("publishes drafts that were waiting for a person", async () => {
      const row = await staff.create(dto("Was waiting"), admin);
      await db.language_Activity.update({ where: { id: row.id }, data: { status: "DRAFT" } });
      await writer(() => null).release();
      expect(await status(lab.activity(row.id, learner))).toBe(200);
    });
  });

  it("removes activities at once when their outcome is withdrawn, without deleting any work", async () => {
    const before = await db.language_Work.count({ where: { student_id: learner.id } }), { id } = (await mineOf(learner))!.activities[0], w = await lab.start(id, learner);
    await decide("CANDIDATE", outcomes[0].id, "WITHDRAW", { reason: "Fixture withdrawn" });
    expect((await mineOf(learner))!.activities.map((a: any) => a.id)).not.toContain(id);
    for (const act of [() => lab.activity(id, learner), () => lab.start(id, learner), () => lab.save(w.id, 0, full, learner)]) expect(await status(act())).toBe(404);
    expect(await status(staff.decide(id, { action: "APPROVE", version: 1 }, admin))).not.toBe(200);
    expect(await db.language_Work.count({ where: { student_id: learner.id } })).toBe(before + 1);
    expect((await lab.overview(learner)).earlier.length).toBe(2);
    await decide("CANDIDATE", outcomes[1].id, "WITHDRAW", { reason: "Fixture withdrawn" });
    expect(await mineOf(learner)).toMatchObject({ activities: [] });
    expect(await labs.config(stem)).not.toHaveProperty("more");
  });
});

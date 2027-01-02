import "reflect-metadata";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { PrismaClient, Role } from "@prisma/client";
import { randomUUID } from "crypto";
import { CurriculumAlignmentService } from "../curriculum-registry/alignment.service";
import { designFixture } from "../curriculum-registry/design.fixture";
import { DESIGN_SNAPSHOT, DesignImportService } from "../curriculum-registry/design-import.service";
import { CurriculumEligibilityService } from "../curriculum-registry/eligibility.service";
import { CurriculumGroundingService } from "../curriculum-registry/grounding.service";
import { CurriculumReviewService } from "../curriculum-registry/review.service";
import { TraineeExamWriterService } from "../question-bank/trainee-exam-writer.service";
import { TraineeTopicWriterService } from "../question-bank/trainee-topic-writer.service";
import { ExamQuestion, readQuestion } from "./trainee-exam.policy";
import { PRIVATE, rowOf } from "./trainee-exam.rows";
import { EXAM_JOB, examBudget } from "./trainee-exam.writer.policy";
import { fixtureTopic } from "./trainee-topic.fixture";
import { TOPIC_JOB, readTopic } from "./trainee-topic.policy";
import { TOPIC_ROWS, topicRow } from "./trainee-topic.service";

// The whole application with every global guard, on a disposable local database. All questions here are made up.
const DATABASE = process.env.CURRICULUM_REVIEW_TEST_DATABASE_URL;
const suite = DATABASE ? describe : describe.skip;
jest.setTimeout(60000);

suite("Trainee examinations", () => {
  let app: INestApplication, db: PrismaClient, base: string;
  const tag = randomUUID().slice(0, 8), subject = `Fixture Studies ${tag}`, jwt = new JwtService({ secret: "workspace-test-only" }), saved: Record<string, string | undefined> = {};
  type Who = { id: number; schoolId: number; role: string };
  const users: Record<string, Who> = {};
  const call = async (method: string, path: string, who: Who, body?: object) => {
    const r = await fetch(`${base}/api/v1/${path}`, { method, body: body && JSON.stringify(body), headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt.sign({ sub: who.id, schoolId: who.schoolId, role: who.role })}` } });
    const text = await r.text();
    return { status: r.status, text, body: (/^[[{]/.test(text) ? JSON.parse(text) : text) as any };
  };
  const levels = ["REMEMBER", "UNDERSTAND", "APPLY", "ANALYZE", "EVALUATE"];
  const questions = [
    ...Array.from({ length: 30 }, (_, n) => ({ code: `FX-${n + 1}`, strand: "1.0 Fixtures", topic: `Topic ${n % 6}`, level: levels[n % 5], kind: "ONE", text: `Fixture question ${n + 1}?`, why: "SECRET explanation of a fixture.", options: ["right", "wrong", "other"].map((t, i) => ({ text: `${t} ${n}`, right: i === 0, note: "SECRET note" })) })),
    { code: "FX-99", strand: "1.0 Fixtures", topic: "Topic 0", level: "CREATE", kind: "WRITTEN", text: "Write about a fixture.", why: "SECRET guide for a fixture.", points: ["SECRET one", "SECRET two", "SECRET three"] },
  ];
  beforeAll(async () => {
    const url = new URL(DATABASE!);
    if (url.hostname !== "127.0.0.1" || !/^\/curriculum_\w*test$/.test(url.pathname)) throw Error("Use a disposable local curriculum_*test database");
    for (const [k, v] of Object.entries({ DATABASE_URL: DATABASE!, DIRECT_URL: DATABASE!, JWT_SECRET: "workspace-test-only" })) { saved[k] = process.env[k]; process.env[k] = v; }
    const { AppModule } = await import("../app.module");
    app = await NestFactory.create(AppModule, { logger: false });
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    base = await app.getUrl();
    db = new PrismaClient({ datasources: { db: { url: DATABASE! } } });
    const school = await db.school.create({ data: { name: "Exam school", code: `EX${tag}`, subscriptionStatus: "ACTIVE" } });
    for (const [name, role] of [["admin", "PLATFORM_ADMIN"], ["teacher", "TEACHER"], ["head", "SCHOOL_ADMIN"], ["one", "TEACHER_TRAINEE"], ["two", "TEACHER_TRAINEE"]] as const) {
      const u = await db.user.create({ data: { name, role: role as Role, schoolId: school.id } });
      users[name] = { id: u.id, schoolId: school.id, role };
    }
  });
  afterAll(async () => { await app?.close(); await db?.$disconnect(); for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v; });

  it("lets only the administrator publish, and shows trainees nothing before that", async () => {
    const add = (list: object[]) => db.questionBank.createMany({ data: list.map((q) => ({ ...rowOf(readQuestion(q) as ExamQuestion), ...PRIVATE, subject, status: "GENERATED" as const, createdById: users.admin.id })) });
    for (const who of ["one", "teacher", "head"]) { for (const path of ["write", "publish"]) expect((await call("POST", `admin/trainee-exams/${path}`, users[who], { subject })).status).toBe(403); expect((await call("GET", "admin/trainee-exams", users[who])).status).toBe(403); }
    expect((await call("POST", "admin/trainee-exams/publish", users.admin, { subject })).status).toBe(400);
    await add(questions.slice(0, 20));
    const few = await call("POST", "admin/trainee-exams/publish", users.admin, { subject }); expect(few.status).toBe(400); expect(few.text).toContain("has 20");
    await add(questions.slice(20));
    expect((await call("GET", "trainee/exams", users.one)).body.subjects.some((x: any) => x.subject === subject)).toBe(false);
    expect((await call("POST", "trainee/exams", users.one, { subject, kind: "FULL" })).status).toBe(404);
    expect((await call("GET", "admin/trainee-exams", users.admin)).body.subjects.find((x: any) => x.subject === subject)).toMatchObject({ live: 0, drafts: 31, can_write: false });
    expect((await call("POST", "admin/trainee-exams/publish", users.admin, { subject })).body).toEqual({ published: 31, left: 0 });
  });
  it("keeps trainee questions out of every school and administrator question list", async () => {
    for (const [path, who] of [["question-bank?take=100", "admin"], ["question-bank/subjects", "admin"], ["admin/question-bank?take=100", "admin"]] as const) { const r = await call("GET", path, users[who]); expect(r.status).toBe(200); for (const own of [subject, "SECRET"]) expect(r.text).not.toContain(own); }
    const { id } = await db.questionBank.findFirstOrThrow({ where: { subject } });
    expect((await call("GET", `question-bank/${id}`, users.admin)).status).toBe(404);
    expect((await call("GET", "trainee/exams", users.teacher)).status).toBe(403);
  });
  it("gives a balanced paper without any answer in it, once, however often the button is tapped", async () => {
    const [a, b] = await Promise.all([1, 2].map(() => call("POST", "trainee/exams", users.one, { subject, kind: "FULL" })));
    expect(a.status).toBe(201); expect(b.body.id).toBe(a.body.id); expect(a.body.questions).toHaveLength(25);
    for (const text of [a.text, (await call("GET", `trainee/exams/${a.body.id}`, users.one)).text]) { expect(text).not.toMatch(/SECRET|"key"|"notes"|"why"|"points"|"level"|"topic"/); }
    expect((await call("GET", `trainee/exams/${a.body.id}`, users.two)).status).toBe(404);
    expect((await call("POST", `trainee/exams/${a.body.id}/submit`, users.two, { answers: {} })).status).toBe(404);
  });
  const right = (paper: any, sure: string, when = (_: number) => true) => Object.fromEntries(paper.questions.filter((q: any) => q.kind === "ONE").map((q: any, i: number) => [q.code, { value: [q.options.findIndex((o: string) => o.startsWith(when(i) ? "right" : "wrong"))], sure }]));
  it("saves as the trainee works, refuses impossible answers, and marks the finished paper", async () => {
    const paper = (await call("POST", "trainee/exams", users.one, { subject, kind: "FULL" })).body, url = `trainee/exams/${paper.id}`, code = paper.questions[0].code, last = paper.questions.at(-1).code;
    for (const answers of [{ [code]: { value: [9] } }, { "FX-777": { value: [0] } }, { [code]: { value: "0" } }]) expect((await call("PUT", `${url}/answers`, users.one, { answers })).status).toBe(400);
    expect((await call("PUT", `${url}/self-mark`, users.one, { ticks: [0] })).status).toBe(400);
    expect((await call("PUT", `${url}/answers`, users.one, { answers: { [last]: { text: "My plan for the lesson." } } })).body).toEqual({ saved: true, finished: false });
    const done = await call("POST", `${url}/submit`, users.one, { answers: right(paper, "CERTAIN", (i) => i % 2 === 0) });
    expect(done.body).toMatchObject({ finished: true, percent: 50, ticks: [] }); expect(done.text).toContain("SECRET explanation"); expect(done.body.answers[last].text).toBe("My plan for the lesson.");
    expect(done.body.advice[0].title).toBe("Put these ideas right first"); expect(done.body.confidence.find((c: any) => c.sure === "CERTAIN")).toEqual({ sure: "CERTAIN", answers: 24, right: 12 });
    expect((await call("POST", `${url}/submit`, users.one, { answers: right(paper, "CERTAIN") })).body.percent).toBe(50);
    expect((await call("PUT", `${url}/answers`, users.one, { answers: {} })).body.finished).toBe(true);
    expect((await call("PUT", `${url}/self-mark`, users.one, { ticks: [0, 2, 2] })).body).toMatchObject({ ticks: [0, 2], percent: 50 });
  });
  it("builds practice on chosen topics and updates mastery from the newest answers", async () => {
    expect((await call("POST", "trainee/exams", users.one, { subject, kind: "FOCUS" })).status).toBe(400);
    const p = (await call("POST", "trainee/exams", users.one, { subject, kind: "FOCUS", topics: ["Topic 1", "Topic 2"] })).body;
    expect(p).toMatchObject({ minutes: null, ends_at: null }); expect(p.questions).toHaveLength(10);
    await call("POST", `trainee/exams/${p.id}/submit`, users.one, { answers: right(p, "FAIRLY") });
    const o = (await call("GET", `trainee/exams?subject=${encodeURIComponent(subject)}`, users.one)).body;
    expect(o.history).toHaveLength(2); expect(o.active).toBeNull(); expect(o.mastery.topics.find((t: any) => t.topic === "Topic 1").all).toEqual({ answers: 5, percent: 100, state: "SECURE" });
    expect((await call("GET", `trainee/exams?subject=${encodeURIComponent(subject)}`, users.two)).body).toMatchObject({ history: [], mastery: { topics: [], levels: [] } });
  });
  it("finishes a paper with the saved answers when time has passed, and gives extra time on request", async () => {
    const p = (await call("POST", "trainee/exams", users.two, { subject, kind: "FULL", extra_time: true })).body; expect(p.minutes).toBe(75);
    await call("PUT", `trainee/exams/${p.id}/answers`, users.two, { answers: right(p, "FAIRLY", (i) => i < 6) });
    await db.kjseaMockAttempt.update({ where: { id: p.id }, data: { createdAt: new Date(Date.now() - 76 * 60_000) } });
    const late = await call("POST", `trainee/exams/${p.id}/submit`, users.two, { answers: right(p, "CERTAIN") });
    expect(late.body).toMatchObject({ finished: true, percent: 25 }); expect(new Date(late.body.finished_at).getTime()).toBeLessThan(Date.now() - 30_000);
  });
  it("hides a question from new papers without changing finished ones", async () => {
    const bank = (await call("GET", `admin/trainee-exams?subject=${encodeURIComponent(subject)}`, users.admin)).body, q = bank.questions.find((x: any) => x.code === "FX-2");
    expect((await call("PATCH", `admin/trainee-exams/${q.id}`, users.admin, { live: false })).body).toEqual({ id: q.id, live: false });
    expect((await call("GET", "admin/trainee-exams", users.admin)).body.subjects.find((s: any) => s.subject === subject)).toMatchObject({ live: 30, hidden: 1, drafts: 0 });
    await call("PATCH", `admin/trainee-exams/${q.id}`, users.admin, { live: true }); expect((await db.questionBank.findUniqueOrThrow({ where: { id: q.id } })).status).toBe("GENERATED");
    const other = await db.questionBank.create({ data: { subject: "Other", grade: "Grade 7", topic: "T", questionText: "Q", createdById: users.admin.id, sourceFileName: tag } });
    expect((await call("PATCH", `admin/trainee-exams/${other.id}`, users.admin, { live: true })).status).toBe(404);
  });

  describe("the writer", () => {
    const course = "DTE-fixture-teaching", area = "Fixture Teaching", fingerprint = DESIGN_SNAPSHOT, prompts: string[] = [], costs: any[] = [];
    let reviews: CurriculumReviewService, grounding: CurriculumGroundingService, admin: any; const env = process.env.CURRICULUM_GENERATION_ENABLED;
    const decide = async (type: "COURSE" | "EDITION" | "CANDIDATE", id: string, action: any, extra: object = {}) => reviews.decide({ type, id, action, fingerprint, expectedVersion: (await reviews.history({ type, id, fingerprint })).version, ...extra }, admin);
    const made = (n: number) => ({ questions: [
      ...["REMEMBER", "UNDERSTAND", "APPLY", "APPLY", "ANALYZE", "EVALUATE"].map((level, i) => ({ level, kind: "ONE", case: `Fixture case ${i} of set ${n} in a classroom.`, text: "What is the best action?", why: "PRIVATE reason for the fixture.", options: [["right", true], ["wrong a", false], ["wrong b", false], ["wrong c", false]].map(([t, right]) => ({ text: `${t} ${i}`, right, note: "PRIVATE note" })) })),
      { level: "CREATE", kind: "WRITTEN", case: `Fixture written case of set ${n}.`, text: "Plan a fixture lesson.", why: "PRIVATE guide for the fixture.", points: ["PRIVATE a", "PRIVATE b", "PRIVATE c"] },
    ] });
    // The checker answers from the choices alone and leaves `misses` of them out.
    const writer = (answer: () => unknown, misses = 0) => new TraineeExamWriterService(db as any, grounding, { generateAssignment: async (prompt: string, context: any) => {
      prompts.push(prompt); costs.push(context.cost); const usage = { promptTokens: 1000, completionTokens: 1000, totalTokens: 2000 };
      if (!prompt.startsWith("You are checking")) return { content: answer(), model: "fake", usage };
      const list = JSON.parse(prompt.slice(prompt.lastIndexOf("\n") + 1));
      return { content: { answers: Object.fromEntries(list.map((q: any, i: number) => [q.id, i < misses ? null : [Object.keys(q.choices).find((k) => q.choices[k].startsWith("right"))]])) }, model: "fake", usage };
    } } as any);
    const queued = async () => (await db.contentLibraryJob.findMany({ where: { kind: EXAM_JOB, input: { path: ["subject"], equals: area } }, orderBy: { createdAt: "asc" } }));
    const clear = async () => { await db.contentLibraryJob.deleteMany({ where: { kind: { in: [EXAM_JOB, TOPIC_JOB] } } }); await db.questionBank.deleteMany({ where: { subject: area } }); await db.aiGenerationCost.deleteMany({ where: { budget_key: examBudget() } }); };
    beforeAll(async () => {
      // The running app's own worker must not take these jobs.
      const { ContentLibraryService } = await import("../question-bank/content-library.service"); app.get(ContentLibraryService, { strict: false }).onModuleDestroy();
      process.env.CURRICULUM_GENERATION_ENABLED = "true"; admin = await db.user.findUniqueOrThrow({ where: { id: users.admin.id } });
      reviews = new CurriculumReviewService(db as any); grounding = new CurriculumGroundingService(db as any, new CurriculumAlignmentService(db as any, new CurriculumEligibilityService(db as any)));
      const left = await db.curriculumReview.count({ where: { fingerprint, status: "APPROVED", candidate: { course } } });
      if (left) await reviews.decideSubject({ fingerprint, course, action: "WITHDRAW", expected: left, reason: "New fixture run" }, admin);
      for (const r of await db.curriculumReview.findMany({ where: { fingerprint, status: "APPROVED", OR: [{ course_id: course }, { edition: { ranges: { some: { course } } } }] } })) await decide(r.entity_type as any, (r.course_id ?? r.edition_id)!, "WITHDRAW", { reason: "New fixture run" });
      const version = `fixture ${tag}`;
      await new DesignImportService(db as any).importSupplied({ buffer: Buffer.from(designFixture(area) + `\n\nTEST FIXTURE ${tag}\n`), originalname: "fixture.md" } as any, { level: "DTE", subject: area, version, publication: "UNCONFIRMED", usageNote: "Invented fixture." } as any);
      const edition = (await db.curriculumImportEdition.findFirstOrThrow({ where: { fingerprint, version } })).id;
      await decide("EDITION", edition, "APPROVE", { reason: "Invented fixture", rightsConfirmed: true });
      const was = (await reviews.history({ type: "COURSE", id: course, fingerprint })).status; if (!["APPROVED", "PENDING"].includes(was)) await decide("COURSE", course, "REOPEN", { reason: "New fixture run" }); if (was !== "APPROVED") await decide("COURSE", course, "APPROVE");
      for (const c of await db.curriculumImportCandidate.findMany({ where: { fingerprint, edition } })) await decide("CANDIDATE", c.id, "APPROVE", { reason: "Fixture" });
      await clear();
    });
    afterAll(async () => { await clear(); await decide("COURSE", course, "WITHDRAW", { reason: "Test finished" }); if (env === undefined) delete process.env.CURRICULUM_GENERATION_ENABLED; else process.env.CURRICULUM_GENERATION_ENABLED = env; delete process.env.TRAINEE_EXAM_MONTHLY_USD; });

    it("queues each topic once, and nothing when it is off or over the limit", async () => {
      const ask = (body: object = {}) => call("POST", "admin/trainee-exams/write", users.admin, { subject: area, ...body });
      process.env.TRAINEE_EXAM_MONTHLY_USD = "0"; expect((await ask()).status).toBe(400);
      process.env.TRAINEE_EXAM_MONTHLY_USD = "0.01"; expect((await ask()).text).toContain("limit"); expect(await queued()).toHaveLength(0);
      delete process.env.TRAINEE_EXAM_MONTHLY_USD;
      const two = await Promise.all([ask(), ask()]); expect(two.map((r) => r.status).sort()).toEqual([201, 400]); expect(await queued()).toHaveLength(2);
      expect((await call("GET", `admin/trainee-exams?subject=${encodeURIComponent(area)}`, users.admin)).body).toMatchObject({ writer: { on: true, limit_usd: 5 }, topics: [{ topic: "Fixture Rhythm", questions: 0, enough: false }, { topic: "Fixture Movement" }] });
    });
    it("saves drafts a second reader agrees with, asks nothing twice, and publishes them together", async () => {
      const [first, second] = await queued();
      expect(await writer(() => made(1), 2).process(first, admin)).toMatchObject({ saved: 5, dropped: 2, attempts: 1 });
      const check = prompts.find((p) => p.startsWith("You are checking"))!; expect(check).not.toMatch(/PRIVATE|"right":|"key"/);
      expect(costs[0]).toMatchObject({ purpose: "TRAINEE_EXAM", budget: { key: examBudget(), limit_usd: 5 } });
      const rows = await db.questionBank.findMany({ where: { subject: area }, orderBy: { id: "asc" } }); expect(rows.every((r) => r.status === "GENERATED" && !r.isGlobal && r.topic === "Fixture Rhythm")).toBe(true); expect(rows.map((r) => (r.config as any).exam.code)).toEqual(["FT-101", "FT-102", "FT-103", "FT-104", "FT-105"]);
      expect(await grounding.provenanceOf("question", rows[0].id)).toMatchObject({ level: "DTE", generation: { model: "fake" } });
      // The same answer again is refused, because every question has been asked.
      await expect(writer(() => made(1)).process(first, admin)).rejects.toThrow(/nothing was saved/); await expect(writer(() => ({})).process(second, admin)).rejects.toThrow(/nothing was saved/);
      await db.contentLibraryJob.deleteMany({ where: { kind: EXAM_JOB } });
      expect((await call("POST", "admin/trainee-exams/write", users.admin, { subject: area })).body).toEqual({ queued: 1, left: 0 });
      let n = 2; for (let i = 0; i < 4; i++) await writer(() => made(n++)).process(second, admin);
      await db.contentLibraryJob.deleteMany({ where: { kind: EXAM_JOB } });
      expect((await call("POST", "admin/trainee-exams/write", users.admin, { subject: area })).status).toBe(400);
      expect((await call("POST", "admin/trainee-exams/publish", users.admin, { subject: area })).body).toEqual({ published: 33, left: 0 });
      const before = prompts.length, paper = await call("POST", "trainee/exams", users.two, { subject: area, kind: "FULL" });
      expect(paper.body.questions).toHaveLength(25); expect(paper.text).not.toContain("PRIVATE"); expect(prompts).toHaveLength(before);
    });

    it("writes a topic once within the same limit, as a draft no trainee can open", async () => {
      const ask = (body: object = {}) => call("POST", "admin/trainee-topics/write", users.admin, { subject: area, ...body }), jobs = () => db.contentLibraryJob.findMany({ where: { kind: TOPIC_JOB, input: { path: ["subject"], equals: area } }, orderBy: { createdAt: "asc" } });
      process.env.TRAINEE_EXAM_MONTHLY_USD = "0.001"; expect((await ask()).text).toContain("limit"); delete process.env.TRAINEE_EXAM_MONTHLY_USD;
      const two = await Promise.all([ask(), ask()]); expect(two.map((r) => r.status).sort()).toEqual([201, 400]); const [first] = await jobs(); expect(await jobs()).toHaveLength(2);
      const effects: string[] = (readTopic(fixtureTopic()) as any).cases[0].choices.map((c: any) => c.effect), spent: any[] = [], topicWriter = (agree: boolean) => new TraineeTopicWriterService(db as any, grounding, { generateAssignment: async (prompt: string, context: any) => { spent.push(context.cost); return { model: "fake", usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 }, content: prompt.includes("You are checking") ? { cases: [0].map(() => effects.map((e) => (agree && e === "KEEPS" ? "YES" : "NO"))) } : fixtureTopic() }; } } as any);
      await expect(topicWriter(false).process(first, admin)).rejects.toThrow(/nothing was saved/);
      expect(await topicWriter(true).process(first, admin)).toEqual({ saved: 1, attempts: 1 }); expect(await topicWriter(true).process(first, admin)).toEqual({ saved: 0, attempts: 1 });
      expect(spent[0]).toMatchObject({ purpose: "TRAINEE_EXAM", budget: { key: examBudget(), limit_usd: 5 } });
      const row = await db.questionBank.findFirstOrThrow({ where: { ...TOPIC_ROWS, subject: area } }); expect(row).toMatchObject({ status: "GENERATED", isGlobal: false, schoolId: null });
      expect((await call("GET", `trainee/topics/${row.id}`, users.one)).status).toBe(404);
      await db.contentLibraryJob.deleteMany({ where: { kind: TOPIC_JOB } });
      expect((await call("POST", "admin/trainee-topics/publish", users.admin, { subject: area })).body).toMatchObject({ published: 1 }); expect((await call("GET", `trainee/topics/${row.id}`, users.one)).status).toBe(200);
    });
  });

  it("keeps topics behind the trainee's own account, and answers hidden until an attempt", async () => {
    const own = `Topic Studies ${tag}`, row = await db.questionBank.create({ data: { ...topicRow(own, "1.0 Fixtures", "1.1 Fixture topic (2 hours)", readTopic(fixtureTopic()) as any), status: "GENERATED", createdById: users.admin.id } }), at = `trainee/topics/${row.id}`;
    for (const who of ["one", "two"]) await db.teacherTraineeProfile.upsert({ where: { user_id: users[who].id }, update: {}, create: { user_id: users[who].id, phone: "+254700000000", institution: "Fixture College", year_of_study: 1 } });
    await db.teacherTraineeProfile.update({ where: { user_id: users.one.id }, data: { self_ratings: { "Fixture topic": 3 } } });
    for (const who of ["teacher", "head", "admin"]) expect((await call("GET", "trainee/topics", users[who])).status).toBe(403);
    for (const who of ["one", "teacher", "head"]) { expect((await call("GET", "admin/trainee-topics", users[who])).status).toBe(403); expect((await call("PATCH", `admin/trainee-topics/${row.id}`, users[who], { live: true })).status).toBe(403); }
    expect((await call("GET", at, users.one)).status).toBe(404); expect((await call("GET", "trainee/topics", users.one)).text).not.toContain(own);
    expect((await call("PUT", "trainee/topics/speciality", users.one, { speciality: "PILOT" })).status).toBe(400); expect((await call("PUT", "trainee/topics/speciality", users.one, { speciality: "SNE" })).status).toBe(200);
    expect((await db.teacherTraineeProfile.findUniqueOrThrow({ where: { user_id: users.one.id } })).self_ratings).toMatchObject({ "Fixture topic": 3 });
    expect((await call("PATCH", `admin/trainee-topics/${row.id}`, users.admin, { live: true })).status).toBe(200);
    const home = await call("GET", `trainee/topics?subject=${encodeURIComponent(own)}`, users.one); expect(home.body).toMatchObject({ speciality: "SNE", subject: own, course: [{ topic: "Fixture topic", id: row.id }] }); expect(home.text).not.toMatch(/SECRET|"covers"/);
    expect((await call("GET", at, users.one)).text).not.toMatch(/SECRET|KEEPS|tactile ruler/);
    // The ordinary question bank never shows a topic, to a school or to a trainee.
    for (const who of ["teacher", "one"]) expect((await call("GET", `question-bank?subject=${encodeURIComponent(own)}`, users[who])).text).not.toContain("made-up lesson");
    expect((await call("PUT", `${at}/decision`, users.one, { index: 0, picked: [9] })).status).toBe(400); expect((await call("PUT", `${at}/recall`, users.one, { answers: { 0: "KNEW" } })).status).toBe(400); expect((await call("PUT", `${at}/answer`, users.one, { index: 0, text: "Too short" })).status).toBe(400);
    const decided = await call("PUT", `${at}/decision`, users.one, { index: 0, picked: [0] }); expect(decided.text).toContain("SECRET reason"); expect(decided.text).not.toContain("SECRET model");
    expect((await call("PUT", `${at}/answer`, users.one, { index: 0, text: "Teachers should give learners special materials." })).text).toMatch(/SECRET model/);
    // Two saves at the same moment are both kept, in one record.
    await Promise.all(["UNDERSTAND", "SEE"].map((stage) => call("PUT", `${at}/seen`, users.one, { stage }))); await call("PUT", `${at}/recall`, users.one, { answers: { 0: "KNEW", 1: "KNEW", 2: "KNEW", 3: "FORGOT" } });
    expect((await call("GET", "trainee/topics", users.one)).body.topics.find((t: any) => t.id === row.id)).toMatchObject({ done: ["UNDERSTAND", "SEE", "APPLY", "PREPARE", "MASTER"], due: expect.any(String) });
    expect(await db.kjseaMockAttempt.count({ where: { source: "TRAINEE_TOPIC", version: String(row.id) } })).toBe(1);
    // Another trainee sees none of it. Exams are untouched by topic work.
    expect((await call("GET", at, users.two)).text).not.toContain("SECRET"); expect((await call("GET", "trainee/topics", users.two)).body.topics.find((t: any) => t.id === row.id)).toMatchObject({ done: [], started: false });
    expect((await call("PATCH", `admin/trainee-topics/${row.id}`, users.admin, { live: false })).status).toBe(200); expect((await call("GET", at, users.one)).status).toBe(404);
  });
});

import "reflect-metadata";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { PrismaClient, Role } from "@prisma/client";
import { randomUUID } from "crypto";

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

  it("lets only the administrator load questions, and says what is wrong with a bad one", async () => {
    for (const who of ["one", "teacher", "head"]) { expect((await call("POST", "admin/trainee-exams/import", users[who], { subject, questions: [questions[0]] })).status).toBe(403); expect((await call("GET", "admin/trainee-exams", users[who])).status).toBe(403); }
    const r = await call("POST", "admin/trainee-exams/import", users.admin, { subject, questions: [...questions, { ...questions[0], code: "FX-50", options: [] }] });
    expect(r.status).toBe(201); expect(r.body.results.filter((x: any) => x.added)).toHaveLength(31); expect(r.body.results.find((x: any) => !x.added)).toMatchObject({ code: "FX-50", reason: expect.stringMatching(/choices/) });
    const again = await call("POST", "admin/trainee-exams/import", users.admin, { subject, questions: questions.slice(0, 3) });
    expect(again.body.results.every((x: any) => x.updated)).toBe(true); expect(await db.questionBank.count({ where: { subject } })).toBe(31);
  });
  it("keeps trainee questions out of every school and administrator question list", async () => {
    for (const [path, who] of [["question-bank?take=100", "admin"], ["question-bank/subjects", "admin"], ["admin/question-bank?take=100", "admin"]] as const) { const r = await call("GET", path, users[who]); expect(r.status).toBe(200); expect(r.text).not.toContain("Fixture"); }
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
    expect((await call("GET", "admin/trainee-exams", users.admin)).body.subjects.find((s: any) => s.subject === subject)).toMatchObject({ live: 30, hidden: 1 });
    const other = await db.questionBank.create({ data: { subject: "Other", grade: "Grade 7", topic: "T", questionText: "Q", createdById: users.admin.id, sourceFileName: tag } });
    expect((await call("PATCH", `admin/trainee-exams/${other.id}`, users.admin, { live: true })).status).toBe(404);
  });
});

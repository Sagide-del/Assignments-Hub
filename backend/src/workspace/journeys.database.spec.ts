import "reflect-metadata";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { PrismaClient, Role } from "@prisma/client";
import { randomUUID } from "crypto";
import { designFixture } from "../curriculum-registry/design.fixture";
import { DESIGN_SNAPSHOT } from "../curriculum-registry/design-import.service";
import { COACH_HELP } from "./trainee-coach.service";
import { DOCUMENTS } from "../curriculum-registry/document-writer.service";

/**
 * Journeys through the whole application over HTTP, with every guard on. The curriculum text is invented
 * and the AI is a fake. Needs its own database built by `prisma migrate deploy`: the job worker runs here too.
 */
const DATABASE = process.env.CURRICULUM_JOURNEY_TEST_DATABASE_URL;
const suite = DATABASE ? describe : describe.skip;
jest.setTimeout(60000);

suite("Journeys from curriculum to learner", () => {
  type Account = { id: number; schoolId: number; role: string };
  const tag = randomUUID().slice(0, 8), jwt = new JwtService({ secret: "journey-test-only" }), saved: Record<string, string | undefined> = {}, year = new Date().getUTCFullYear();
  const science = "Integrated Science", heat = "1.1 Fixture Heating", mix = "1.2 Fixture Mixing", skill = "1.1 Fixture Questioning";
  let app: INestApplication, db: PrismaClient, base: string, school: number, other: number, serial = 0, practicals: number;
  let admin: Account, head: Account, teacher: Account, stranger: Account, learner: Account, classmate: Account, solo: Account, trainee: Account, peer: Account;
  const prompts: string[] = [];
  const call = async (method: string, path: string, who: Account, body?: object | FormData) => {
    const form = body instanceof FormData;
    const r = await fetch(`${base}/api/v1/${path}`, { method, body: form ? body : body && JSON.stringify(body), headers: { ...(form ? {} : { "Content-Type": "application/json" }), Authorization: `Bearer ${jwt.sign({ sub: who.id, schoolId: who.schoolId, role: who.role })}` } });
    const text = await r.text();
    return { status: r.status, body: (/^[[{]/.test(text) ? JSON.parse(text) : text) as any };
  };
  const ok = async (method: string, path: string, who: Account, body?: object | FormData) => {
    const r = await call(method, path, who, body);
    if (r.status >= 300) throw Error(`${method} ${path}: ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  };
  /** A stand-in for the provider: it answers in the form each request asks for. */
  const answer = (prompt: string) => {
    prompts.push(prompt);
    const weeks = Number(/(\d+)-week Scheme of Work/.exec(prompt)?.[1]);
    if (weeks) return { weeks: Array.from({ length: weeks }, (_, i) => ({ week: i + 1, strand: "Fixture", sub_strand: "Fixture", learning_outcomes: "Fixture", key_inquiry_questions: "Fixture", learning_experiences: "Fixture", resources: "Fixture", assessment_methods: "Fixture" })) };
    if (/Include only these question types: SHORT_ANSWER/.test(prompt))
      return { questions: Array.from({ length: 15 }, () => ({ questionText: `Fixture ${tag}: describe step ${++serial} of the heating pattern.`, questionType: "SHORT_ANSWER", correctAnswer: `reading ${serial}`, explanation: `The fixture reading is ${serial}.`, points: 2, bloomLevel: "UNDERSTAND" })) };
    if (/"questions"/.test(prompt))
      return { questions: Array.from({ length: 15 }, () => { const n = ++serial; return { questionText: `Fixture ${tag}: which reading shows the heating pattern after ${n} minutes?`, questionType: "MULTIPLE_CHOICE", options: [`${n} units`, `${n + 1} units`, `${n + 2} units`, `${n + 3} units`], correctAnswer: `${n} units`, explanation: `The heating pattern gives ${n} units after ${n} minutes.`, points: 1, topic: "Heating", bloomLevel: "APPLY", outcome: 1 }; }) };
    const wanted = [...Object.values(COACH_HELP), ...Object.values(DOCUMENTS)].find((d) => d.headings.every((h) => prompt.includes(h)))!.headings;
    return { title: `Fixture resource ${++serial}`, body: wanted.map((h) => `## ${h}\n\nRecord the fixture heating pattern and describe it to a partner. This is version ${tag} ${serial}.`).join("\n\n") };
  };
  /** Runs one batch job with the real worker. */
  const generate = async (body: object) => {
    const { queued } = await ok("POST", "platform/curriculum-batches", admin, { level: "G8", subject: science, difficulty: "MIXED", quantity: 1, budget_usd: 5, again: true, ...body });
    expect(queued).toHaveLength(1);
    const { ContentLibraryService } = await import("../question-bank/content-library.service"), worker = app.get(ContentLibraryService, { strict: false }) as any;
    for (let i = 0; i < 100; i++) {
      await worker.work();
      const job = await db.contentLibraryJob.findUniqueOrThrow({ where: { id: queued[0] } });
      if (job.status === "COMPLETED") return job.result as any;
      if (job.status === "FAILED") throw Error(job.error!);
      await new Promise((r) => setTimeout(r, 100));
    }
    throw Error("The job did not finish.");
  };
  /** A document from generation to publication, as an administrator does it. */
  const publish = async (resourceType: string, profile: string, subStrand: string, extra: object = {}) => {
    await generate({ resourceType, profile, subStrand, ...extra });
    const { id } = await db.personalResource.findFirstOrThrow({ where: { review_status: "DRAFT", body: { contains: tag } }, orderBy: { created_at: "desc" } });
    const draft = await ok("GET", `platform/library-documents/${id}`, admin);
    expect(draft.quality.filter((f: any) => f.severity === "PROBLEM")).toEqual([]);
    expect(await ok("POST", "platform/library-documents/review", admin, { items: [{ id, updated_at: draft.updated_at }] })).toEqual({ approved: 1, kept: [] });
    const to = draft.provenance.destination;
    await ok("POST", `platform/library-documents/${id}/publications`, admin, { profile, component: to.component, ...(to.lab ? { lab: to.lab } : {}) });
    return id as string;
  };
  const approveSubject = async (level: string, subject: string, course: string, parts: Parameters<typeof designFixture>[1]) => {
    const old = { fingerprint: DESIGN_SNAPSHOT, course, action: "WITHDRAW", reason: "New fixture run" };
    // Withdraws what an earlier run on this database approved.
    const left = await db.curriculumReview.count({ where: { fingerprint: DESIGN_SNAPSHOT, status: "APPROVED", candidate: { course } } });
    if (left) await ok("POST", "platform/curriculum/review/subject", admin, { ...old, expected: left });
    const form = new FormData();
    form.append("file", new Blob([`${designFixture(subject, parts)}\n\nTEST FIXTURE ${tag}\n`]), "fixture.md");
    for (const [k, v] of Object.entries({ level, subject, version: `fixture ${tag}`, publication: "UNCONFIRMED", usageNote: "Invented fixture for a test database." })) form.append(k, v);
    await ok("POST", "platform/curriculum/designs/upload", admin, form);
    const edition = await db.curriculumImportEdition.findFirstOrThrow({ where: { version: `fixture ${tag}`, ranges: { some: { course } } } });
    for (const s of await db.curriculumImportSubStrand.findMany({ where: { edition: edition.id } }))
      await db.curriculumSupplement.create({ data: { fingerprint: DESIGN_SNAPSHOT, sub_strand: s.id, fields: { assessmentGuidance: "Fixture observation" }, source_title: "Fixture", pages: "1", origin: "ORGANISATION", content_hash: `${tag}${s.ordinal}`, actor_id: admin.id, actor_name: "Admin" } });
    // Approving needs a recorded permission for the source, then one decision for the subject.
    await ok("POST", "platform/curriculum/review", admin, { type: "EDITION", fingerprint: DESIGN_SNAPSHOT, id: edition.id, action: "APPROVE", expectedVersion: 0, reason: "Invented fixture", rightsConfirmed: true });
    const scope = { fingerprint: DESIGN_SNAPSHOT, course, edition: edition.id, action: "APPROVE", sources: "yes" };
    const { ready } = await ok("GET", `platform/curriculum/review/subject?${new URLSearchParams(scope)}`, admin);
    const brief = await ok("GET", `platform/curriculum/review/brief?${new URLSearchParams({ fingerprint: DESIGN_SNAPSHOT, course })}`, admin);
    expect(brief).toMatchObject({ level, ready, sources: expect.arrayContaining([expect.objectContaining({ id: edition.id, rights: true })]) });
    expect(await ok("POST", "platform/curriculum/review/subject", admin, { ...scope, expected: ready, reason: "Fixture checked against its source" })).toMatchObject({ outcomes: ready });
  };

  beforeAll(async () => {
    const url = new URL(DATABASE!);
    if (url.hostname !== "127.0.0.1" || !/^\/curriculum_\w*test$/.test(url.pathname)) throw Error("Use a disposable local curriculum_*test database");
    const env = { DATABASE_URL: DATABASE!, DIRECT_URL: DATABASE!, JWT_SECRET: "journey-test-only", CURRICULUM_CONTEXT_ENABLED: "true", CURRICULUM_GENERATION_ENABLED: "true", CURRICULUM_PUBLISHING_ENABLED: "true", GOOGLE_CLIENT_ID: "journeys.apps.googleusercontent.com", ...(process.env.LIBRARY_CHROMIUM_EXECUTABLE ? { TEACHER_PDF_CHROMIUM_EXECUTABLE: process.env.LIBRARY_CHROMIUM_EXECUTABLE } : {}) };
    for (const [k, v] of Object.entries(env)) { saved[k] = process.env[k]; process.env[k] = v; }
    const { AppModule } = await import("../app.module"), { OpenaiService } = await import("../ai/openai.service");
    app = await NestFactory.create(AppModule, { logger: false });
    jest.spyOn(app.get(OpenaiService, { strict: false }), "generateAssignment").mockImplementation(async (prompt: string) => ({ content: answer(prompt), model: "fixture-model", usage: { promptTokens: 1000, completionTokens: 500, totalTokens: 1500 } }) as any);
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    base = await app.getUrl();
    db = new PrismaClient({ datasources: { db: { url: DATABASE! } } });
    const make = (code: string) => db.school.create({ data: { name: `Journey ${code}`, code: `${code}${tag}`, subscriptionStatus: "ACTIVE" } });
    school = (await make("JA")).id; other = (await make("JB")).id;
    const alone = (await db.school.upsert({ where: { code: "INDEPENDENT" }, create: { name: "Independent Students", code: "INDEPENDENT" }, update: {} })).id;
    // Every independent account shares this school's monthly AI limit, so an earlier run would use it up.
    await db.aiUsageLog.deleteMany({ where: { schoolId: alone } });
    await db.curriculumTaxonomy.upsert({ where: { id: "journey-g8-science" }, create: { id: "journey-g8-science", level: "Junior", grade: 8, subject: science, topics: [] }, update: {} });
    const user = async (name: string, role: Role, schoolId: number, extra: object = {}): Promise<Account> => { const u = await db.user.create({ data: { name, role, schoolId, ...extra } }); return { id: u.id, schoolId, role }; };
    const pupil = (name: string, at: number, stream: string | null = "East") => user(name, Role.STUDENT, at, { grade: "Grade 8", admissionNumber: `${name}${tag}`, studentProfile: { create: { grade: "Grade 8", stream } } });
    [admin, head, teacher, stranger] = [await user("Admin", Role.PLATFORM_ADMIN, school), await user("Head", Role.SCHOOL_ADMIN, school), await user("Teacher", Role.TEACHER, school), await user("Stranger", Role.TEACHER, other)];
    [learner, classmate, solo] = [await pupil("Learner", school), await pupil("Classmate", school), await pupil("Solo", alone, null)];
    for (const [t, at] of [[teacher, school], [stranger, other]] as const) {
      const stream = await db.stream.create({ data: { school_id: at, grade: "Grade 8", name: "East" } });
      await db.teacherAssignment.create({ data: { teacher_id: t.id, school_id: at, stream_id: stream.id, subject: science } });
    }
    await db.subscription.createMany({ data: [school, other].map((schoolId) => ({ schoolId, plan: "School Annual", status: "ACTIVE" as const })) });
    await db.teacher_Subscription.create({ data: { teacher_id: teacher.id, status: "ACTIVE", start_date: new Date(Date.now() - 86_400_000), end_date: new Date(Date.now() + 86_400_000) } });
    [trainee, peer] = [await user("Trainee", Role.TEACHER_TRAINEE, alone, { traineeProfile: { create: { phone: "0712345678" } } }), await user("Peer", Role.TEACHER_TRAINEE, alone, { traineeProfile: { create: { phone: "0712345678" } } })];
    await approveSubject("G8", science, "G8-integrated-science", [{ strand: "1.0 Fixture Matter", title: heat, outcomes: ["record a fixture heating pattern", "describe the fixture heating pattern"] }, { strand: "1.0 Fixture Matter", title: mix, outcomes: ["separate a fixture mixture", "describe the fixture mixture"] }]);
    await approveSubject("G6", "Mathematics", "G6-mathematics", [{ strand: "1.0 Fixture Numbers", title: "1.1 Fixture Fractions", outcomes: ["fold paper into fixture halves", "compare two fixture halves"] }]);
    await approveSubject("DTE", "Microteaching", "DTE-microteaching", [{ strand: "1.0 Fixture Skills", title: skill, outcomes: ["ask an open fixture question", "wait for a fixture answer"] }]);
  });
  afterAll(async () => {
    await app?.close();
    await db?.$disconnect();
    for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  });

  let released: number, revision: string;
  it("1. takes questions from generation to a learner's targeted revision", async () => {
    revision = await publish("REVISION_LOOPS", "LS", "Fixture Heating");
    const made = await generate({ resourceType: "PRACTICE_QUESTIONS", profile: "LS", subStrand: "Fixture Heating", quantity: 6 }), ids: number[] = made.questionIds;
    // Nothing reaches a teacher before review.
    expect((await call("POST", "question-bank/select", teacher, { questionIds: ids, title: "Too early" })).status).toBeGreaterThanOrEqual(400);
    // A wrong answer key is found and kept out of a batch approval; the corrected question goes through.
    const [bad, ...rest] = ids, row = await db.questionBank.findUniqueOrThrow({ where: { id: bad } });
    await db.questionBank.update({ where: { id: bad }, data: { explanation: "The pattern gives 2 + 2 = 5." } });
    expect(await ok("POST", "platform/question-quality", admin, { ids })).toMatchObject({ checked: ids.length, problems: 1, items: expect.arrayContaining([expect.objectContaining({ id: bad })]) });
    await ok("POST", "admin/question-bank/bulk-approve", admin, { scope: "IDS", ids });
    expect((await db.questionBank.findMany({ where: { id: { in: ids } } })).filter((q) => q.status !== "APPROVED").map((q) => q.id)).toEqual([bad]);
    await db.questionBank.update({ where: { id: bad }, data: { explanation: row.explanation } });
    await ok("POST", `admin/question-bank/${bad}/approve`, admin);
    await ok("POST", "admin/question-bank/activate-school", admin, { schoolId: school });
    const work = await ok("POST", "question-bank/select", teacher, { questionIds: [bad, ...rest], title: "Heating practice", targetStream: "East", isPublished: true });
    const paper = await ok("GET", `assignments/${work.id}`, learner);
    expect(JSON.stringify(paper)).not.toMatch(/correctAnswer":"\d/);
    // One of six right: enough answers to show a weak outcome.
    const right = new Map((await db.question.findMany({ where: { assignmentId: work.id } })).map((q) => [q.id, q.correctAnswer!]));
    const answers = (paper.questions as { id: number }[]).map((q, i) => ({ questionId: q.id, answer: i ? "0 units" : right.get(q.id)! }));
    const sent = await ok("POST", `assignments/${work.id}/submissions`, learner, { answers });
    released = sent.id;
    const [mine] = await ok("GET", "workspace/outcomes", learner);
    expect(mine).toMatchObject({ level: "G8", subject: science, sub_strand: heat, answers: 6, percent: 17, state: "NEEDS_WORK" });
    expect((await ok("GET", "workspace/recommendations", learner)).items[0]).toMatchObject({ id: revision, reason: expect.stringMatching(/Heating/i) });
    // The teacher sets extra support for that learner alone.
    const query = new URLSearchParams({ grade: "Grade 8", subject: science, sub_strand: heat });
    expect(await ok("GET", `teacher/outcomes/learners?${query}`, teacher)).toEqual([expect.objectContaining({ id: learner.id, state: "NEEDS_WORK" })]);
    expect((await ok("GET", `teacher/outcomes/learners?${query}`, stranger))).toEqual([]);
    const support = { title: "Extra heating practice", subject: science, grade: "Grade 8", purpose: "REMEDIAL", isPublished: true, learnerIds: [learner.id], questions: [{ questionText: "Describe the pattern.", questionType: "ESSAY", points: 5 }] };
    const extra = await ok("POST", "assignments", teacher, support);
    const sees = async (who: Account) => ((await ok("GET", "assignments", who)) as any[]).some((a) => a.id === extra.id);
    expect([await sees(learner), await sees(classmate), await sees(teacher)]).toEqual([true, false, true]);
    for (const who of [classmate, stranger, solo]) expect((await call("GET", `assignments/${extra.id}`, who)).status).toBeGreaterThanOrEqual(403);
    expect((await call("POST", `assignments/${extra.id}/submissions`, classmate, { answers: [] })).status).toBeGreaterThanOrEqual(403);
    // Stored closed, so a version without chosen learners shows it to nobody and finds no parents to text, whatever it saves.
    const stored = () => db.assignment.findUniqueOrThrow({ where: { id: extra.id }, select: { isPublished: true, targetClass: true } }), closed = { isPublished: false, targetClass: "Chosen learners only" };
    expect(extra).toMatchObject({ isPublished: true, targetClass: null });
    expect(await stored()).toEqual(closed);
    await db.assignment.update({ where: { id: extra.id }, data: { isPublished: true, targetClass: null } });
    await db.$executeRaw`UPDATE assignments SET is_published = true, target_class = NULL WHERE id = ${extra.id}`;
    expect(await stored()).toEqual(closed);
    // The teacher's own edits still open and close it for the chosen learner.
    expect(await ok("PATCH", `assignments/${extra.id}`, teacher, { isPublished: false })).toMatchObject({ isPublished: false });
    expect([await sees(learner), await sees(teacher)]).toEqual([false, true]);
    expect((await call("GET", `assignments/${extra.id}`, learner)).status).toBe(404);
    expect(await ok("PATCH", `assignments/${extra.id}`, teacher, { isPublished: true, questions: support.questions })).toMatchObject({ isPublished: true, targetClass: null });
    expect([await sees(learner), await sees(classmate)]).toEqual([true, false]);
    expect((await ok("GET", "teacher/assignments", teacher) as any[]).find((a) => a.id === extra.id)).toMatchObject({ isPublished: true, targetClass: null, learnerCount: 1 });
    expect((await ok("GET", "assignments", learner) as any[]).find((a) => a.id === extra.id)).toMatchObject({ isPublished: true });
    // Another school's learner can never be chosen.
    expect((await call("POST", "assignments", teacher, { ...support, learnerIds: [solo.id] })).status).toBeGreaterThanOrEqual(400);
    expect((await call("POST", "assignments", stranger, support)).status).toBeGreaterThanOrEqual(400);
  });

  it("2. takes a practical from generation to reviewed evidence", async () => {
    const id = await publish("LABORATORY_ACTIVITY", "LS", "Fixture Mixing", { component: "learner.labs", lab: "junior-science" });
    const shown = (await ok("GET", "workspace/library?component=learner.labs", learner) as any[]).find((d) => d.id === id);
    expect(shown.places).toEqual([expect.objectContaining({ component: "learner.labs", lab: "junior-science" })]);
    const work = await ok("POST", "assignments", teacher, { title: "Mixing practical", subject: science, grade: "Grade 8", targetStream: "East", purpose: "PRACTICAL", libraryResourceId: id, isPublished: true, questions: [{ questionText: "Write what you did and what you found.", questionType: "ESSAY", points: 10 }] });
    const [question] = (await ok("GET", `assignments/${work.id}`, learner)).questions;
    const sent = await ok("POST", `assignments/${work.id}/submissions`, learner, { answers: [{ questionId: question.id, answer: "I separated the mixture and recorded three readings." }] });
    const before = ((await ok("GET", "workspace/outcomes", learner)) as any[]).find((o) => o.sub_strand === mix);
    expect(before).toBeUndefined();
    expect((await call("PATCH", `submissions/${sent.id}/grade`, stranger, { answers: [{ questionId: question.id, pointsAwarded: 10 }] })).status).toBeGreaterThanOrEqual(403);
    await ok("PATCH", `submissions/${sent.id}/grade`, teacher, { answers: [{ questionId: question.id, pointsAwarded: 9, feedback: "Clear readings." }] });
    await ok("PATCH", `submissions/${sent.id}/release`, teacher);
    const after = ((await ok("GET", "workspace/outcomes", learner)) as any[]).find((o) => o.sub_strand === mix);
    expect(after).toMatchObject({ answers: 1, percent: 90, state: "TOO_FEW" });
    await ok("PUT", `workspace/library/${id}/progress`, learner, { status: "COMPLETED", evidence: "Three readings." });
    practicals = work.id;
  });

  it("3. counts a lesson as taught only when the teacher records it", async () => {
    const [pair] = await ok("GET", "teacher/productivity/classes", teacher), path = `teacher/coverage?class_id=${pair.id}&year=${year}`;
    const before = await ok("GET", path, teacher);
    expect(before.summary).toMatchObject({ outcomes: 4, planned: 0, taught: 0, outstanding: 4 });
    const plan = await ok("POST", "workspace/personal-resources/generate", teacher, { type_code: "LESSON_PLANS", grade: "Grade 8", subject: science, topic: "Fixture Heating" });
    expect((await call("GET", `workspace/personal-resources/${plan.id}`, stranger)).status).toBe(404);
    // A generated plan is a plan, not a lesson.
    expect((await ok("GET", path, teacher)).summary).toMatchObject({ planned: 2, taught: 0, outstanding: 4 });
    const topic = before.sub_strands.find((s: any) => s.sub_strand === heat), [first, second] = topic.outcomes;
    const entry = { id: randomUUID(), date: `${year}-02-03`, assignment_id: pair.id, topic: "Heating", source: "TEACHER_RECORDED" };
    const save = (outcomes: object[], revision?: number) => call("POST", "teacher/records/5", teacher, { term: "Term 1", year, revision, entries_json: [{ ...entry, outcomes }] });
    expect((await save([{ id: "invented", status: "TAUGHT" }])).status).toBe(400);
    expect((await save([{ id: first.id, status: "TAUGHT" }, { id: second.id, status: "PARTIAL" }])).status).toBeLessThan(300);
    const now = await ok("GET", path, teacher);
    expect(now.summary).toMatchObject({ taught: 1, partial: 1, outstanding: 2, reteach: 0 });
    // What learners have mastered stays beside coverage: weak results suggest reteaching and change nothing.
    expect(now.sub_strands.find((s: any) => s.sub_strand === heat)).toMatchObject({ mastery: { state: "NEEDS_WORK", learners: 1 }, suggest_reteach: true });
    expect(now.summary.assessed).toBeGreaterThan(0);
    expect((await call("GET", path, stranger)).status).toBe(404);
    // A school's own dates change only that school.
    const term = { name: `Fixture term ${tag}`, kind: "TERM", starts_on: "2094-01-05", ends_on: "2094-04-02" };
    const [mine] = ((await ok("POST", "school/academic-calendar", head, term)) as any[]).filter((p) => p.name === term.name);
    expect(mine).toMatchObject({ own: true });
    expect(((await ok("GET", "workspace/academic-calendar", stranger)) as any[]).some((p) => p.id === mine.id)).toBe(false);
    expect((await call("POST", "school/academic-calendar", teacher, term)).status).toBe(403);
    await ok("DELETE", `school/academic-calendar/${mine.id}`, head);
  });

  it("4. helps a trainee prepare a lesson that only they can read", async () => {
    await ok("PUT", "trainee/choices", trainee, { learning_areas: ["Microteaching"], practice_levels: ["G6"], practice_subjects: ["Mathematics"] });
    const plan = await ok("POST", "workspace/personal-resources/generate", trainee, { type_code: "SAMPLE_LESSON_PLANS", grade: "Grade 6", subject: "Mathematics", topic: "Fixture Fractions", method_area: "Microteaching" });
    await ok("PATCH", `workspace/personal-resources/${plan.id}`, trainee, { title: "My fractions lesson", body: `${plan.body}\n\nMy private note ${tag}.` });
    for (const who of [peer, teacher, admin]) expect((await call("GET", `workspace/personal-resources/${plan.id}`, who)).status).toBeGreaterThanOrEqual(403);
    const coach = await ok("PUT", "trainee/coach/rating", trainee, { area: "Microteaching", topic: skill, rating: "HELP" });
    expect(coach.priorities[0]).toMatchObject({ topic: skill, rating: "HELP" });
    const ask = { help: "FEEDBACK", area: "Microteaching", topic: skill, practice_level: "G6", practice_subject: "Mathematics", practice_topic: "Fixture Fractions", document_id: plan.id };
    const advice = await ok("POST", "trainee/coach", trainee, ask);
    expect(prompts[prompts.length - 1]).toContain(`My private note ${tag}`);
    expect(prompts[prompts.length - 1]).toMatch(/open fixture question/i);
    expect((await ok("GET", "workspace/personal-resources", trainee) as any[]).map((d) => d.id)).toEqual(expect.arrayContaining([plan.id, advice.id]));
    // Another trainee cannot send this plan to the coach, and no school role reaches it.
    await ok("PUT", "trainee/choices", peer, { learning_areas: ["Microteaching"], practice_levels: ["G6"], practice_subjects: ["Mathematics"] });
    const asked = prompts.length;
    expect((await call("POST", "trainee/coach", peer, ask)).status).toBe(404);
    expect(prompts.length).toBe(asked);
    expect((await call("GET", "trainee/coach", teacher)).status).toBe(403);
  });

  it("5. gives an independent learner their own practice and nothing from a school", async () => {
    const id = await publish("REVISION_LOOPS", "LI", "Fixture Mixing");
    const library: any[] = await ok("GET", "workspace/library", solo);
    expect(library.map((d) => d.id)).toContain(id);
    expect(library.map((d) => d.id)).not.toContain(revision);
    expect(((await ok("GET", "workspace/library", learner)) as any[]).map((d) => d.id)).not.toContain(id);
    const made = await generate({ resourceType: "PRACTICE_QUESTIONS", profile: "LI", subStrand: "Fixture Mixing", quantity: 5 }), ids: number[] = made.questionIds;
    await ok("POST", "admin/question-bank/bulk-approve", admin, { scope: "IDS", ids });
    const work = await ok("POST", "admin/question-bank/publish", admin, { questionIds: ids, title: "Mixing practice", isPublished: true }), workId = work.id ?? work.assignment?.id;
    const paper = await ok("GET", `assignments/${workId}`, solo);
    await ok("POST", `assignments/${workId}/submissions`, solo, { answers: paper.questions.map((q: any) => ({ questionId: q.id, answer: "0 units" })) });
    expect(await ok("GET", "workspace/outcomes", solo)).toEqual([expect.objectContaining({ sub_strand: mix, percent: 0, state: "NEEDS_WORK" })]);
    expect((await ok("GET", "workspace/recommendations", solo)).items[0]).toMatchObject({ id, reason: expect.stringMatching(/Mixing/i) });
    for (const path of [`assignments/${practicals}`, `submissions/${released}/results`, "teacher/outcomes", `submissions/${released}`]) expect((await call("GET", path, solo)).status).toBeGreaterThanOrEqual(403);
    // Withdrawing takes it away at once.
    const { publications } = await ok("GET", `platform/library-documents/${id}`, admin);
    await ok("DELETE", `platform/library-documents/${id}/publications/${publications[0].id}`, admin);
    expect(((await ok("GET", "workspace/library", solo)) as any[]).map((d) => d.id)).not.toContain(id);
  });

  it("6. sends every resource of the first pilot to its own place, and nowhere before review", async () => {
    const { ContentLibraryService } = await import("../question-bank/content-library.service"), worker = app.get(ContentLibraryService, { strict: false }) as any;
    const { PILOT } = await import("../question-bank/curriculum-pilot"), made: Record<string, string[]> = {};
    for (const { key, label: _label, ...item } of PILOT) {
      const { queued } = await ok("POST", "platform/curriculum-batches", admin, { ...item, budget_usd: 5, again: true });
      const jobs = () => db.contentLibraryJob.findMany({ where: { id: { in: queued } } });
      for (let i = 0; i < 100 && (await jobs()).some((j) => j.status !== "COMPLETED"); i++) { await worker.work(); await new Promise((r) => setTimeout(r, 50)); }
      made[key.replace("g8-science-", "")] = (await jobs()).flatMap((j) => { expect(j.error).toBeNull(); const r = j.result as any; return (r.questionIds ?? r.documentIds).map(String); });
    }
    expect(Object.fromEntries(Object.entries(made).map(([k, v]) => [k, v.length]))).toEqual({ choice: 20, structured: 10, notes: 3, revision: 2, assignments: 20, practicals: 2, plan: 1, rubric: 1 });
    // Every one names its approved outcomes and where it is going.
    const all = Object.values(made).flat(), traced = await db.curriculumResourceProvenance.findMany({ where: { resource_id: { in: all }, provenance: { path: ["level"], equals: "G8" } } });
    const about = new Map(traced.map((t) => [`${t.kind}:${t.resource_id}`, t.provenance as any]));
    const where: [string, string, Account, string | null][] = [["notes", "learner.study-hub", learner, null], ["revision", "learner.coach", learner, null], ["practicals", "learner.labs", learner, "junior-science"], ["plan", "teacher.planner", teacher, null], ["rubric", "teacher.assessment", teacher, null]];
    const shown = async (who: Account, component: string) => ((await ok("GET", `workspace/library?component=${component}`, who)) as any[]).map((d) => d.id);
    for (const [name, component, who, lab] of where) {
      for (const id of made[name]) expect(about.get(`document:${id}`)).toMatchObject({ destination: { component, lab }, outcomes: expect.arrayContaining([expect.objectContaining({ sub_strand: expect.any(String) })]) });
      expect((await shown(who, component)).filter((id) => made[name].includes(id))).toEqual([]);
      for (const id of made[name]) {
        const { updated_at } = await ok("GET", `platform/library-documents/${id}`, admin);
        expect(await ok("POST", "platform/library-documents/review", admin, { items: [{ id, updated_at }] })).toEqual({ approved: 1, kept: [] });
        expect(await shown(who, component)).not.toContain(id);
        await ok("POST", `platform/library-documents/${id}/publications`, admin, { profile: who === teacher ? "TS" : "LS", component, ...(lab ? { lab } : {}) });
      }
      expect(await shown(who, component)).toEqual(expect.arrayContaining(made[name]));
    }
    // Teachers' resources never reach learners.
    for (const component of ["teacher.planner", "teacher.assessment"]) expect((await call("GET", `workspace/library?component=${component}`, learner)).body).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: expect.stringMatching(new RegExp([...made.plan, ...made.rubric].join("|"))) })]));
    // Questions wait in the existing bank, then a teacher sets them as an assignment.
    const questions = [...made.choice, ...made.structured, ...made.assignments].map(Number), rows = await db.questionBank.findMany({ where: { id: { in: questions } } });
    expect(new Set(rows.map((q) => q.status))).toEqual(new Set(["GENERATED"]));
    expect([made.choice, made.structured].map((ids) => new Set(rows.filter((q) => ids.includes(String(q.id))).map((q) => q.questionType)))).toEqual([new Set(["MULTIPLE_CHOICE"]), new Set(["SHORT_ANSWER"])]);
    for (const id of questions) expect(about.get(`question:${id}`)).toMatchObject({ destination: { component: "learner.assignments" } });
    expect((await call("POST", "question-bank/select", teacher, { questionIds: questions.slice(0, 10), title: "Too early" })).status).toBeGreaterThanOrEqual(400);
    await ok("POST", "admin/question-bank/bulk-approve", admin, { scope: "IDS", ids: questions });
    const work = await ok("POST", "question-bank/select", teacher, { questionIds: [...made.assignments.slice(0, 10), ...made.structured.slice(0, 2)].map(Number), title: "Pilot assignment", targetStream: "East", isPublished: true });
    expect(((await ok("GET", "assignments", learner)) as any[]).some((a) => a.id === work.id)).toBe(true);
    // Each request left its cost and its times for the evaluation.
    const spent = await db.aiGenerationCost.findMany({ where: { purpose: "CURRICULUM_BATCH" }, orderBy: { id: "desc" }, take: 5 });
    expect(spent.every((s) => s.status === "SUCCESS" && s.actual_usd! > 0 && s.settled_at! >= s.created_at)).toBe(true);
  });

  /** For routes that need no account, and for reading files. */
  const open = (method: string, path: string, body?: object, token?: string) => fetch(`${base}/api/v1/${path}`, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  const signedIn = (pair: any): Account => ({ id: pair.user.id, schoolId: pair.user.schoolId, role: pair.user.role });
  const senior = async () => {
    const names: [string, string[]][] = [["STEM", ["Pure Sciences", "Applied Sciences"]], ["Social Sciences", ["Humanities"]]];
    for (const [order, [name, tracks]] of names.entries()) {
      const key = name.toLowerCase().replace(/ /g, "-"), p = await db.pathway.upsert({ where: { key }, create: { key, name, description: "Fixture", icon: "fa-flask", order }, update: {} });
      for (const [i, t] of tracks.entries()) if (!(await db.track.findFirst({ where: { name: t, pathwayId: p.id } }))) await db.track.create({ data: { key: t.toLowerCase().replace(/ /g, "-"), name: t, description: "Fixture", icon: "fa-flask", order: i, isPublished: true, pathwayId: p.id, requiredSubjects: [], careers: [], skills: [], universitiesKenya: [], universitiesIntl: [] } });
    }
    for (const [subject, pathway, track] of [["Biology", "STEM", "Pure Sciences"], ["Chemistry", "STEM", "Pure Sciences"], ["Physics", "STEM", "Pure Sciences"], ["Computer Studies", "STEM", "Applied Sciences"], ["History and Citizenship", "Social Sciences", "Humanities"]])
      await db.curriculumTaxonomy.upsert({ where: { id: `journey-g10-${subject}` }, create: { id: `journey-g10-${subject}`, level: "Senior", grade: 10, subject, pathway, track, topics: [] }, update: {} });
    return db.track.findFirstOrThrow({ where: { name: "Pure Sciences", pathway: { name: "STEM" } } });
  };

  it("A. registers an independent senior learner whose subjects survive signing out", async () => {
    const pure = await senior(), username = `solo.${tag}`.replace(/\.(\d)/, ".s$1"), password = "a-long-password";
    const menus: any = await (await open("GET", "academic/subjects?level=G10")).json();
    expect(menus.subjects.map((s: any) => s.subject)).toEqual(expect.arrayContaining(["Biology", "Chemistry", "Physics"]));
    expect((await open("POST", "auth/independent/register", { name: "Senior Solo", username, grade: "Grade 10", pathway: "STEM", password })).status).toBeLessThan(300);
    const login = async () => signedIn(await (await open("POST", "auth/independent/login", { identifier: username, password })).json());
    const me = await login();
    const science = { elective_subjects: ["Biology", "Chemistry", "Physics"], track_id: pure.id };
    for (const wrong of [{ elective_subjects: ["Biology", "Chemistry"] }, { elective_subjects: ["Biology", "Chemistry", "Invented Studies"] }, { track_id: 999999 }, { combination_id: randomUUID() }]) expect((await call("POST", "student/subjects", me, { ...science, ...wrong })).status).toBe(400);
    const combination = menus.combinations.find((c: any) => ["Biology", "Chemistry", "Physics"].every((s) => c.subjects.includes(s)));
    // A combination from another pathway or with other subjects is refused, even though it is a real one.
    const other = (await db.moE_Combination.findFirstOrThrow({ where: { is_verified: true, pathway: { not: { contains: "STEM" } } } })).id;
    expect((await call("POST", "student/subjects", me, { ...science, combination_id: other })).status).toBe(400);
    await ok("POST", "student/subjects", me, { ...science, ...(combination ? { combination_id: combination.id } : {}) });
    await ok("POST", "student/mathematics", me, { selection: "CORE_MATHEMATICS", expectedVersion: 0 });
    const back = await login(), saved = await ok("GET", "student/subjects", back);
    expect(saved).toMatchObject({ grade: 10, independent: true, can_change: true, elective_subjects: science.elective_subjects, current_track: { name: "Pure Sciences", pathway: "STEM" } });
    expect(await ok("GET", "student/mathematics", back)).toMatchObject({ selection: "CORE_MATHEMATICS" });
    await db.user.update({ where: { id: me.id }, data: { isIndependentTrial: false } });
    const scope = await ok("GET", "student/content-scope", back);
    expect(scope).toMatchObject({ grade: 10, assignment_setup_required: false });
    expect(scope.subjects).toEqual(expect.arrayContaining(["Biology", "Chemistry", "Physics"]));
    // Correcting the grade keeps the account and clears choices that no longer apply.
    await ok("POST", "student/subjects", back, { elective_subjects: [], grade: 9 });
    expect(await ok("GET", "student/subjects", back)).toMatchObject({ grade: 9, elective_subjects: [] });
  });

  it("B. keeps a school learner to what the school recorded", async () => {
    const pure = await db.track.findFirstOrThrow({ where: { name: "Pure Sciences" } }), work = await db.assignment.count({ where: { schoolId: school } });
    const u = await db.user.create({ data: { name: "Senior", role: "STUDENT", schoolId: school, grade: "Grade 10", admissionNumber: `S10${tag}`, studentProfile: { create: { grade: "Grade 10" } } } }), pupil: Account = { id: u.id, schoolId: school, role: "STUDENT" };
    const first = { elective_subjects: ["Biology", "Chemistry", "Physics"], track_id: pure.id }, second = { ...first, elective_subjects: ["Biology", "Chemistry", "Computer Studies"] };
    await ok("POST", "student/subjects", pupil, first);
    expect((await call("POST", "student/subjects", pupil, second)).status).toBe(403);
    expect((await call("POST", "student/subjects", pupil, { ...first, grade: 11 })).status).toBe(403);
    expect((await call("PATCH", `users/${u.id}`, pupil, { grade: "Grade 12" })).status).toBe(403);
    expect((await call("POST", `student/school-learners/${u.id}/subjects`, teacher, second)).status).toBe(403);
    await ok("POST", `student/school-learners/${u.id}/subjects`, head, second);
    expect(await ok("GET", "student/subjects", pupil)).toMatchObject({ can_change: false, elective_subjects: ["Biology", "Chemistry", expect.stringMatching(/^Computer/)] });
    // An administrator of one school cannot touch another school's learner.
    expect((await call("POST", `student/school-learners/${solo.id}/subjects`, head, second)).status).toBeGreaterThanOrEqual(400);
    expect(await db.assignment.count({ where: { schoolId: school } })).toBe(work);
  });

  const google = async (sub: string, email: string, extra: object = {}) => {
    const { OAuth2Client } = await import("google-auth-library");
    return jest.spyOn(OAuth2Client.prototype, "verifyIdToken").mockImplementation(async () => ({ getPayload: () => ({ sub, email, email_verified: true, name: "Google Person", iss: "https://accounts.google.com", ...extra }) }) as never);
  };
  const credential = "x".repeat(40);

  it("C. writes a teacher's lesson plan from the exact outcomes they chose", async () => {
    const email = `teacher.${tag}@example.test`;
    await google(`g-teacher-${tag}`, email);
    const registration = { phone: "0712345678", teaching_subjects: [{ grade: 8, subject: science }] };
    const signIn = async () => { const r = await open("POST", "auth/teacher/google", { credential }); return signedIn(await r.json()); };
    expect((await open("POST", "auth/teacher/google", { credential, registration })).status).toBeLessThan(300);
    const me = await signIn();
    const outline = await ok("GET", `academic/outline?${new URLSearchParams({ level: "G8", subject: science })}`, me), part = outline.sub_strands.find((s: any) => s.sub_strand === heat), elsewhere = outline.sub_strands.find((s: any) => s.sub_strand === mix);
    expect(outline.version).toBe(`fixture ${tag}`);
    const chosen = part.outcomes[1], ask = {
      type_code: "LESSON_PLANS", grade: "Grade 8", subject: science, strand: part.strand, sub_strand: heat, outcomes: [chosen.id], version: outline.version, difficulty: "MIXED",
      lesson: { class_name: "8 East", term: "Term 1", week: 3, minutes: 60, date: "2027-01-20" },
    };
    expect((await call("POST", "workspace/personal-resources/generate", me, ask)).status).toBe(403); // generating needs the existing subscription
    await db.teacher_Subscription.create({ data: { teacher_id: me.id, status: "ACTIVE", start_date: new Date(Date.now() - 86_400_000), end_date: new Date(Date.now() + 86_400_000) } });
    const sent = prompts.length;
    for (const wrong of [{ outcomes: [elsewhere.outcomes[0].id] }, { outcomes: ["invented"] }, { subject: "Mathematics" }, { pathway: "STEM" }, { version: "1999" }, { strand: undefined, sub_strand: undefined, outcomes: undefined }])
      expect((await call("POST", "workspace/personal-resources/generate", me, { ...ask, ...wrong })).status).toBeGreaterThanOrEqual(400);
    expect(prompts.length).toBe(sent);
    const plan = await ok("POST", "workspace/personal-resources/generate", me, ask), prompt = prompts[prompts.length - 1];
    expect(prompt).toContain(chosen.text);
    expect(prompt).not.toContain(part.outcomes[0].text);
    expect(prompt).toContain("60-minute");
    // The class name is printed on the plan and is never sent to the provider.
    expect(prompt).not.toContain("8 East");
    expect(plan.body).toMatch(/^Class: 8 East · Term: Term 1 · Week: 3/);
    const again = await signIn(), kept = await ok("GET", `workspace/personal-resources/${plan.id}`, again);
    expect(again.id).toBe(me.id);
    expect(kept.curriculum).toMatchObject({ level: "G8", subject: science, outcomes: [chosen.id] });
    await ok("PATCH", `workspace/personal-resources/${plan.id}`, again, { title: "Heating <b>lesson</b>", body: `${kept.body}\n\n<script>alert(1)</script>` });
    const token = jwt.sign({ sub: me.id, schoolId: me.schoolId, role: me.role }), word = await (await open("GET", `workspace/personal-resources/${plan.id}/word`, undefined, token)).text();
    expect(word).toContain("8 East");
    expect(word).not.toMatch(/<script|<b>lesson/);
    if (process.env.LIBRARY_CHROMIUM_EXECUTABLE) expect((await (await open("GET", `workspace/personal-resources/${plan.id}/pdf`, undefined, token)).text()).slice(0, 4)).toBe("%PDF");
    for (const who of [teacher, admin, trainee]) expect((await call("GET", `workspace/personal-resources/${plan.id}`, who)).status).toBeGreaterThanOrEqual(403);
    // A worksheet becomes class work for a school teacher; another teacher cannot use it.
    const sheet = await ok("POST", "workspace/personal-resources/generate", teacher, { ...ask, type_code: "WORKSHEETS", lesson: undefined, support: "EXTENSION" });
    const work = { title: "Extension sheet", subject: science, grade: "Grade 8", targetStream: "East", purpose: "EXTENSION", libraryResourceId: sheet.id, isPublished: true, questions: [{ questionText: "Do the sheet.", questionType: "ESSAY", points: 5 }] };
    expect((await call("POST", "assignments", stranger, work)).status).toBe(400);
    const given = await ok("POST", "assignments", teacher, work);
    expect(((await ok("GET", "assignments", learner)) as any[]).some((a) => a.id === given.id)).toBe(true);
  });

  it("D. lets a trainee join with Google and combine a diploma method with a class lesson", async () => {
    const email = `trainee.${tag}@example.test`, registration = { phone: "0712345678", institution: "Fixture College", year_of_study: 2 };
    await google(`g-trainee-${tag}`, email);
    const refused = await open("POST", "auth/trainee/google", { credential });
    expect(refused.status).toBe(409);
    const made = await (await open("POST", "auth/trainee/google", { credential, registration })).json(), me = signedIn(made);
    expect(me.role).toBe("TEACHER_TRAINEE");
    // The same identity on the teacher page opens the same account, with no new rights.
    expect(signedIn(await (await open("POST", "auth/teacher/google", { credential, registration: { phone: "0712345678", teaching_subjects: [{ grade: 8, subject: science }] } })).json())).toEqual(me);
    expect(await db.user.count({ where: { email } })).toBe(1);
    // Another Google identity with the same address cannot take the account over.
    await google(`g-thief-${tag}`, email);
    for (const page of ["trainee", "teacher"]) expect((await open("POST", `auth/${page}/google`, { credential, passwordConfirmation: "guess-the-password" })).status).toBe(409);
    // An address that a school manages is never linked.
    await db.user.update({ where: { id: head.id }, data: { email: `head.${tag}@example.test` } });
    await google(`g-head-${tag}`, `head.${tag}@example.test`);
    expect((await open("POST", "auth/trainee/google", { credential, registration })).status).toBe(409);
    await google(`g-trainee-${tag}`, email, { email_verified: false });
    expect((await open("POST", "auth/trainee/google", { credential })).status).toBe(401);
    expect(await ok("GET", "trainee/profile", me)).toMatchObject({ institution: "Fixture College", onboarded: false, signs_in_with: { google: true, password: false } });
    expect(await ok("PUT", "trainee/profile", me, { name: "New Name", year_of_study: 3 })).toMatchObject({ name: "New Name", institution: null, year_of_study: 3 });
    await ok("PUT", "trainee/choices", me, { learning_areas: ["Microteaching"], practice_levels: ["G6"], practice_subjects: ["Mathematics"] });
    const outline = async (level: string, subject: string) => (await ok("GET", `academic/outline?${new URLSearchParams({ level, subject })}`, me)).sub_strands[0];
    const lesson = await outline("G6", "Mathematics"), method = await outline("DTE", "Microteaching");
    const ask = { type_code: "SAMPLE_LESSON_PLANS", grade: "Grade 6", subject: "Mathematics", strand: lesson.strand, sub_strand: lesson.sub_strand, outcomes: [lesson.outcomes[0].id], method_area: "Microteaching", method_strand: method.strand, method_outcomes: [method.outcomes[1].id] };
    const plan = await ok("POST", "workspace/personal-resources/generate", me, ask), prompt = prompts[prompts.length - 1];
    expect(prompt).toContain(lesson.outcomes[0].text);
    expect(prompt).toContain(method.outcomes[1].text);
    expect(prompt).not.toContain(method.outcomes[0].text);
    expect((await call("POST", "workspace/personal-resources/generate", me, { ...ask, method_outcomes: [lesson.outcomes[0].id] })).status).toBeGreaterThanOrEqual(400);
    for (const who of [trainee, teacher, admin]) expect((await call("GET", `workspace/personal-resources/${plan.id}`, who)).status).toBeGreaterThanOrEqual(403);
    for (const path of ["assignments", "users", "teacher/productivity/classes", "platform/library-documents"]) expect((await call("GET", path, me)).status).toBe(403);
  });

  it("G. writes the planner's scheme and records from the chosen part of the curriculum", async () => {
    const outline = await ok("GET", `academic/outline?${new URLSearchParams({ level: "G8", subject: science })}`, teacher);
    const [part, elsewhere] = [heat, mix].map((name) => outline.sub_strands.find((s: any) => s.sub_strand === name));
    const ask = { term: "Term 2", year, subject: science, grade_level: 8, weeks: 2, version: outline.version, strand: part.strand, sub_strand: heat, outcomes: [part.outcomes[0].id] };
    const sent = prompts.length;
    // The route allows a few requests a minute, so most refusals are checked on the service behind it.
    const { SchemeOfWorkService } = await import("../teacher/sow.service"), schemes = app.get(SchemeOfWorkService, { strict: false });
    for (const wrong of [{ outcomes: [elsewhere.outcomes[0].id] }, { outcomes: ["invented"] }, { version: "1999" }, { sub_strand: "Invented" }]) await expect(schemes.generate(teacher.id, { ...ask, ...wrong } as any)).rejects.toThrow();
    expect((await call("POST", "teacher/sow/generate", teacher, { ...ask, weeks: 14 })).status).toBe(400);
    process.env.CURRICULUM_CONTEXT_ENABLED = "false";
    try { await expect(schemes.generate(teacher.id, ask as any)).rejects.toThrow(/not switched on/); } finally { process.env.CURRICULUM_CONTEXT_ENABLED = "true"; }
    expect(prompts.length).toBe(sent);
    const scheme = await ok("POST", "teacher/sow/generate", teacher, ask), prompt = prompts[prompts.length - 1];
    expect(scheme.weeks_json).toHaveLength(2);
    expect(prompt).toContain(part.outcomes[0].text);
    expect(prompt).not.toContain(part.outcomes[1].text);
    // The short scheme can be edited and saved like any other, and keeps its curriculum record.
    await ok("PATCH", `teacher/sow/${scheme.id}`, teacher, { weeks_json: scheme.weeks_json, revision: scheme.revision });
    expect(await db.curriculumResourceProvenance.count({ where: { kind: "scheme", resource_id: scheme.id } })).toBe(1);
    // With nothing chosen the whole subject is used, as before.
    expect((await schemes.generate(teacher.id, { term: "Term 2", year, subject: science, grade_level: 8 })).weeks_json).toHaveLength(13);
    // The outcomes the menus offer are the ones a record of work accepts.
    const [pair] = await ok("GET", "teacher/productivity/classes", teacher);
    const entry = { id: randomUUID(), date: `${year}-05-04`, assignment_id: pair.id, topic: heat, source: "TEACHER_RECORDED", outcomes: part.outcomes.map((o: any) => ({ id: o.id, status: "TAUGHT" })) };
    const saved = await ok("POST", "teacher/records/18", teacher, { term: "Term 2", year, entries_json: [entry] });
    expect(saved.entries_json[0].outcomes.map((o: any) => o.text)).toEqual(part.outcomes.map((o: any) => o.text));
  });

  it("H. gives the platform administrator true totals and an AI status without the key", async () => {
    const t = await ok("GET", "platform/operations/overview", admin);
    expect(t.users).toBe(await db.user.count());
    expect(t.trainees).toBe(await db.user.count({ where: { role: "TEACHER_TRAINEE" } }));
    expect(t.approved_outcomes).toBeGreaterThan(0);
    expect(t.outcomes).toBeGreaterThanOrEqual(t.approved_outcomes);
    process.env.DEEPSEEK_API_KEY = "secret-value-for-test";
    const ai = await ok("GET", "platform/operations/ai-status", admin);
    delete process.env.DEEPSEEK_API_KEY;
    expect(ai.key_present).toBe(true);
    expect(JSON.stringify(ai)).not.toContain("secret-value-for-test");
    const trainees = await ok("GET", "platform/operations/accounts?type=trainees", admin);
    expect(trainees.items.every((u: any) => u.role === "TEACHER_TRAINEE")).toBe(true);
    expect((await call("GET", "platform/operations/accounts?type=other", admin)).status).toBe(400);
    const s = await ok("GET", "platform/academic/placements/structure", admin);
    expect(s.levels).toHaveLength(15);
    expect(s.pathways.length).toBeGreaterThan(0);
    for (const path of ["platform/operations/overview", "platform/operations/ai-status", "platform/academic/placements/structure"])
      expect((await call("GET", path, teacher)).status).toBe(403);
  });

  it("E. takes a platform administrator from selection to the learner's workspace and back", async () => {
    const outline = await ok("GET", `academic/outline?${new URLSearchParams({ level: "G8", subject: science })}`, admin);
    expect(outline.sub_strands.flatMap((s: any) => s.outcomes).every((o: any) => o.blocked === null)).toBe(true);
    const request = { level: "G8", subject: science, subjects: [science], strand: "1.0 Fixture Matter", outcomes: outline.sub_strands[0].outcomes.map((o: any) => o.id), resourceType: "LEARNER_NOTES", difficulty: "HARD", quantity: 1, profile: "LS", budget_usd: 1, again: true };
    const shown = await ok("POST", "platform/curriculum-batches/preview", admin, request), sent = prompts.length;
    expect(shown).toMatchObject({ resources: 1, ai_requests: 1, within_budget: true, coverage: { approved: 2, blocked: {} }, subjects: [{ subject: science }], destination: { component: "learner.study-hub" } });
    expect(shown.model).toBeTruthy();
    expect(prompts.length).toBe(sent);
    await db.curriculumTaxonomy.upsert({ where: { id: "journey-g8-maths" }, create: { id: "journey-g8-maths", level: "Junior", grade: 8, subject: "Mathematics", topics: [] }, update: {} });
    // A whole grade: what is ready goes ahead, and what is not is named with its reason.
    const grade = await ok("POST", "platform/curriculum-batches/preview", admin, { ...request, subjects: [science, "Mathematics"], strand: undefined, outcomes: undefined });
    expect(grade).toMatchObject({ subjects: [{ subject: science }], refused: [{ subject: "Mathematics", reason: expect.any(String) }] });
    expect((await call("POST", "platform/curriculum-batches/preview", admin, { ...request, subjects: [science, "Mathematics"] })).status).toBe(400);
    expect((await call("POST", "platform/curriculum-batches", admin, { ...request, budget_usd: 0.01 })).status).toBe(400);
    expect((await call("POST", "platform/curriculum-batches/preview", head, request)).status).toBe(403);
    const id = (await generate(request)).documentIds[0] as string;
    const find = async (q: object) => ((await ok("GET", `platform/library-documents?${new URLSearchParams({ level: "G8", ...q } as any)}`, admin)).items as any[]).find((d) => d.id === id);
    expect(await find({ stage: "AWAITING_REVIEW", type: "LEARNER_NOTES", component: "learner.study-hub", profile: "LS", difficulty: "HARD" })).toMatchObject({ stage: "AWAITING_REVIEW", cost_usd: expect.any(Number), meant_for: { profile: "LS", component: "learner.study-hub" } });
    expect(await find({ component: "teacher.planner" })).toBeUndefined();
    const reads = async (who: Account) => (await call("GET", `workspace/library/${id}`, who)).status;
    expect(await reads(learner)).toBeGreaterThanOrEqual(400);
    const draft = await ok("GET", `platform/library-documents/${id}`, admin), title = `Edited notes ${tag}`;
    const edited = await ok("PATCH", `platform/library-documents/${id}`, admin, { title, body: draft.body, updated_at: draft.updated_at });
    expect(edited.versions).toEqual([expect.objectContaining({ title: draft.title, body: draft.body })]);
    expect((await call("POST", `platform/library-documents/${id}/publications`, admin, { profile: "LS" })).status).toBe(400);
    await ok("POST", `platform/library-documents/${id}/review`, admin, { decision: "APPROVED", updated_at: edited.updated_at });
    expect(await find({ stage: "APPROVED", search: title.toUpperCase() })).toBeDefined();
    const soon = new Date(Date.now() + 86_400_000).toISOString(), waiting = await ok("POST", `platform/library-documents/${id}/publications`, admin, { profile: "LS", school_id: school, publish_at: soon });
    expect(await find({ stage: "SCHEDULED" })).toBeDefined();
    expect(await reads(learner)).toBeGreaterThanOrEqual(400);
    await ok("DELETE", `platform/library-documents/${id}/publications/${waiting.id}`, admin);
    const now = { profile: "LS", school_id: school };
    await ok("POST", `platform/library-documents/${id}/publications`, admin, now);
    expect((await call("POST", `platform/library-documents/${id}/publications`, admin, now)).status).toBe(409);
    expect(await find({ stage: "PUBLISHED" })).toMatchObject({ places: [{ profile: "LS", component: "learner.study-hub" }] });
    expect(await reads(learner)).toBe(200);
    expect(await reads(solo)).toBeGreaterThanOrEqual(400);
    await ok("PUT", `workspace/library/${id}/progress`, learner, { status: "COMPLETED" });
    // Withdrawn: gone from the workspace, kept in the repository, and the learner's record stays. Then sent out again without writing it again.
    await ok("POST", `platform/library-documents/${id}/withdraw`, admin);
    expect(await find({ stage: "WITHDRAWN" })).toBeDefined();
    expect(await reads(learner)).toBeGreaterThanOrEqual(400);
    expect(await db.personalResourceProgress.count({ where: { resource_id: id, user_id: learner.id, status: "COMPLETED" } })).toBe(1);
    const written = prompts.length;
    await ok("POST", `platform/library-documents/${id}/publications`, admin, { ...now, profile: "LS" });
    expect([await reads(learner), prompts.length]).toEqual([200, written]);
  });

  it("F. records tracks only for an administrator and refuses selections that do not fit", async () => {
    await senior();
    const add = { grade: 10, subject: "Computer Studies", pathway: "STEM", track: "Pure Sciences" };
    for (const who of [head, teacher, learner]) expect((await call("POST", "platform/academic/placements", who, add)).status).toBe(403);
    for (const wrong of [{ track: "Humanities" }, { subject: "Invented Studies" }, { subject: "English" }]) expect((await call("POST", "platform/academic/placements", admin, { ...add, ...wrong })).status).toBeGreaterThanOrEqual(400);
    const before = await ok("GET", "platform/academic/placements/10", admin);
    for (const c of before.configured) await ok("DELETE", `platform/academic/placements/${c.id}`, admin);
    const row = (await ok("POST", "platform/academic/placements", admin, add)).configured[0];
    expect((await call("POST", "platform/academic/placements", admin, add)).status).toBe(409);
    const subjects: any = await (await open("GET", "academic/subjects?level=G10")).json();
    expect(subjects.subjects.find((s: any) => /^Computer/.test(s.subject)).placements).toEqual(expect.arrayContaining([expect.objectContaining({ track: "Pure Sciences" })]));
    await ok("DELETE", `platform/academic/placements/${row.id}`, admin);
    expect((await call("DELETE", "platform/academic/placements/journey-g10-Biology", admin)).status).toBe(404);
    // Text that nobody has approved is counted for a teacher and never shown. An administrator sees it with the reason.
    const form = new FormData(), about = new URLSearchParams({ level: "G8", subject: "Agriculture" }), secret = `unreviewed fixture wording ${tag}`;
    form.append("file", new Blob([designFixture("Agriculture", [{ strand: "1.0 Fixture Soil", title: "1.1 Fixture Beds", outcomes: [secret, "dig a fixture bed"] }])]), "fixture.md");
    for (const [k, v] of Object.entries({ level: "G8", subject: "Agriculture", version: `waiting ${tag}`, publication: "UNCONFIRMED", usageNote: "Invented fixture for a test database." })) form.append(k, v);
    await ok("POST", "platform/curriculum/designs/upload", admin, form);
    for (const who of [teacher, trainee]) {
      const seen = await ok("GET", `academic/outline?${about}`, who);
      expect(seen).toMatchObject({ approved: 0, sub_strands: [] });
      expect(seen.awaiting).toBeGreaterThan(0);
      expect(JSON.stringify(seen)).not.toContain("fixture");
    }
    const all = await ok("GET", `academic/outline?${about}&version=${encodeURIComponent(`waiting ${tag}`)}`, admin);
    expect(all.sub_strands[0].outcomes).toEqual(expect.arrayContaining([expect.objectContaining({ blocked: "RIGHTS_NOT_RECORDED" })]));
    expect((await open("GET", "academic/subjects?level=G13")).status).toBe(400);
    for (const who of [learner, head]) expect((await call("GET", `academic/outline?${new URLSearchParams({ level: "G8", subject: science })}`, who)).status).toBe(403);
  });

  it("gives a reviewer every outcome in full, and changes nothing by showing it", async () => {
    const q = new URLSearchParams({ fingerprint: DESIGN_SNAPSHOT, course: "G8-integrated-science" }), before = await db.curriculumReviewEvent.count();
    const mine = ((await ok("GET", `platform/curriculum/review/sheet?${q}`, admin)) as any[]).filter((o) => o.source.version === `fixture ${tag}`);
    expect(mine).toHaveLength(4);
    expect(mine[0]).toMatchObject({ status: "APPROVED", full: { strand: "1.0 Fixture Matter", subStrand: heat, outcome: expect.any(String), learningExperiences: expect.any(String), assessmentGuidance: "Fixture observation" }, warnings: expect.arrayContaining([expect.stringMatching(/final or a draft/)]) });
    expect((await call("GET", `platform/curriculum/review/sheet?${q}`, teacher)).status).toBe(403);
    // A correction shows on top of what was read, which is kept.
    const one = mine[0], put = (body: object) => ok("POST", "platform/curriculum/review", admin, { type: "CANDIDATE", fingerprint: DESIGN_SNAPSHOT, id: one.id, ...body });
    const { version } = await put({ action: "WITHDRAW", expectedVersion: one.version, reason: "Fixture correction" }) as any;
    const again = await put({ action: "REOPEN", expectedVersion: version, reason: "Fixture correction" }) as any;
    await put({ action: "CORRECT", expectedVersion: again.version, corrections: { outcome: "record a corrected fixture pattern" } });
    const now = ((await ok("GET", `platform/curriculum/review/sheet?${q}`, admin)) as any[]).find((o) => o.id === one.id);
    expect(now).toMatchObject({ status: "PENDING", full: { outcome: "record a corrected fixture pattern" }, extracted: { outcome: one.full.outcome } });
    await put({ action: "APPROVE", expectedVersion: now.version });
    expect(await db.curriculumReviewEvent.count()).toBe(before + 4);
  });

  it("writes a rejected draft again from the reviewer's note", async () => {
    await generate({ resourceType: "LEARNER_NOTES", profile: "LS", subStrand: "Fixture Mixing" });
    const { id } = await db.personalResource.findFirstOrThrow({ where: { review_status: "DRAFT", body: { contains: tag } }, orderBy: { created_at: "desc" } });
    const ask = { kind: "DOCUMENT", id, note: "Use a kitchen example.", budget_usd: 1 };
    expect((await call("POST", "platform/curriculum-batches/regenerate", admin, { ...ask, budget_usd: 0.01 })).status).toBe(400);
    expect((await call("POST", "platform/curriculum-batches/regenerate", teacher, ask)).status).toBe(403);
    expect((await call("POST", "platform/curriculum-batches/regenerate", admin, { ...ask, id: revision })).body.message).toMatch(/Withdraw it first/);
    const { queued } = await ok("POST", "platform/curriculum-batches/regenerate", admin, ask);
    expect((await db.personalResource.findUniqueOrThrow({ where: { id } })).review_status).toBe("REJECTED");
    const { ContentLibraryService } = await import("../question-bank/content-library.service"), worker = app.get(ContentLibraryService, { strict: false }) as any;
    for (let i = 0; i < 50 && (await db.contentLibraryJob.findUniqueOrThrow({ where: { id: queued } })).status !== "COMPLETED"; i++) { await worker.work(); await new Promise((r) => setTimeout(r, 100)); }
    expect(prompts[prompts.length - 1]).toContain("Use a kitchen example.");
    expect(await db.personalResource.count({ where: { generation_job_id: queued, review_status: "DRAFT" } })).toBe(1);
    const pilot = await ok("GET", "platform/curriculum-batches/pilot", admin);
    expect(pilot.totals.asked).toBe(41);
    expect(pilot.items.find((i: any) => i.key === "g8-science-choice")).toMatchObject({ ready: expect.any(Boolean) });
  });
});

import "reflect-metadata";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { PrismaClient, Role } from "@prisma/client";
import * as bcrypt from "bcrypt";
import { createHash, randomUUID } from "crypto";

// Runs the whole application, so every global guard applies. Needs a disposable
// database built by `prisma migrate deploy`.
const DATABASE = process.env.CURRICULUM_REVIEW_TEST_DATABASE_URL;
const suite = DATABASE ? describe : describe.skip;
jest.setTimeout(60000);

suite("Customer profiles, mathematics selection and curriculum mappings", () => {
  let app: INestApplication, db: PrismaClient, base: string;
  const tag = randomUUID().slice(0, 8), jwt = new JwtService({ secret: "workspace-test-only" });
  const saved: Record<string, string | undefined> = {};
  type Account = { id: number; schoolId: number; role: string };
  const users: Record<string, Account> = {};
  const token = (u: Account) => jwt.sign({ sub: u.id, schoolId: u.schoolId, role: u.role });
  const call = async (method: string, path: string, who: Account | string | null, body?: object) => {
    const auth = typeof who === "string" ? who : who && token(who);
    const r = await fetch(`${base}/api/v1/${path}`, {
      method, body: body && JSON.stringify(body),
      headers: { "Content-Type": "application/json", ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
    });
    const text = await r.text();
    return { status: r.status, cache: r.headers.get("cache-control"), body: (text.startsWith("{") || text.startsWith("[") ? JSON.parse(text) : text) as any };
  };
  const ok = async (method: string, path: string, who: Account, body?: object) => {
    const r = await call(method, path, who, body);
    if (r.status >= 300) throw Error(`${method} ${path}: ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  };
  const learner = async (name: string, schoolId: number, pathway: string | null, grade = "Grade 10") => {
    const u = await db.user.create({ data: {
      name, schoolId, role: Role.STUDENT, grade, elective_subjects: grade === "Grade 10" ? ["Biology", "Physics", "Geography"] : [],
      studentProfile: { create: { grade, pathway } } } });
    return (users[name] = { id: u.id, schoolId, role: u.role });
  };

  beforeAll(async () => {
    const url = new URL(DATABASE!);
    if (url.hostname !== "127.0.0.1" || !/^\/curriculum_\w*test$/.test(url.pathname)) throw Error("Use a disposable local curriculum_*test database");
    for (const [k, v] of Object.entries({ DATABASE_URL: DATABASE!, DIRECT_URL: DATABASE!, JWT_SECRET: "workspace-test-only" })) {
      saved[k] = process.env[k];
      process.env[k] = v;
    }
    const { AppModule } = await import("../app.module");
    app = await NestFactory.create(AppModule, { logger: false });
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    base = await app.getUrl();
    db = new PrismaClient({ datasources: { db: { url: DATABASE! } } });
    const [a, b] = await Promise.all(["A", "B"].map((x) => db.school.create({ data: { name: `Workspace ${x}`, code: `WS${x}${tag}`, subscriptionStatus: "ACTIVE" } })));
    const independent = await db.school.upsert({ where: { code: "INDEPENDENT" }, create: { name: "Independent Students", code: "INDEPENDENT" }, update: {} });
    for (const [name, role, schoolId] of [["teacher", "TEACHER", a.id], ["head", "SCHOOL_ADMIN", a.id], ["otherHead", "SCHOOL_ADMIN", b.id], ["platform", "PLATFORM_ADMIN", a.id]] as const)
      users[name] = await db.user.create({ data: { name, role, schoolId }, select: { id: true, schoolId: true, role: true } });
    await learner("social", a.id, "Social Sciences");
    await learner("stem", a.id, "STEM");
    await learner("junior", a.id, null, "Grade 8");
    await learner("solo", independent.id, "Social Sciences");
    await db.curriculumTaxonomy.createMany({ data: ["Biology", "Geography"].map((subject) => ({ id: `${tag}-${subject}`, level: "x", grade: 8, subject, topics: [] })) });
  });
  afterAll(async () => {
    await app?.close();
    await db?.$disconnect();
    for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  });

  describe("teacher trainee", () => {
    const form = { name: "Trainee One", email: `trainee-${tag}@example.test`, password: "a-long-password", phone: "0712345678", institution: "Sample TTC", year_of_study: 2 };
    let account: Account;

    it("registers into a private tenant and signs in the normal way", async () => {
      expect((await call("POST", "auth/trainee/register", null, { ...form, role: "PLATFORM_ADMIN" })).status).toBe(400);
      expect((await call("POST", "auth/trainee/register", null, form)).status).toBe(201);
      expect((await call("POST", "auth/trainee/register", null, { ...form, email: form.email.toUpperCase() })).status).toBe(409);
      const login = await call("POST", "auth/login", null, { identifier: form.email, password: form.password });
      expect(login.status).toBeLessThan(300);
      expect(login.body.user.role).toBe("TEACHER_TRAINEE");
      const row = await db.user.findFirstOrThrow({ where: { email: form.email }, include: { school: true } });
      expect(row.school.code).toMatch(/^TCHR-/);
      expect(row.isIndependentTeacher).toBe(false);
      account = users.trainee = { id: row.id, schoolId: row.schoolId, role: row.role };
      expect((await ok("GET", "workspace/profile", account)).profile).toBe("DT");
      expect(await ok("GET", "trainee/profile", account)).toMatchObject({ institution: "Sample TTC", year_of_study: 2 });
    });

    it("is refused by every other route in the application", async () => {
      const layers = app.getHttpAdapter().getInstance()._router.stack.filter((l: any) => l.route?.path.startsWith("/api/v1/"));
      const open: string[] = [];
      let checked = 0;
      const routes = layers.flatMap((l: any) => Object.keys(l.route.methods).map((m) => [m.toUpperCase(), l.route.path as string]));
      for (let i = 0; i < routes.length; i += 20)
        await Promise.all(routes.slice(i, i + 20).map(async ([method, path]: [string, string]) => {
          const target = path.replace("/api/v1/", "").replace(/:\w+/g, "1");
          // Public routes ignore who is asking; anonymous access shows which they are.
          if (/^(workspace|trainee)\//.test(target) || /^auth\//.test(target)) return;
          // Guards run before validation and handlers, so an empty body is enough.
          const body = method === "GET" ? undefined : {};
          const r = await call(method, target, account, body);
          checked++;
          if (r.status === 403 || target === "academic/outline") return; // approved curriculum, which a trainee writes from
          const anonymous = await call(method, target, null, body);
          if (r.status === 429 || [401, 429].includes(anonymous.status)) open.push(`${method} ${path} ${r.status}`);
        }));
      expect(checked).toBeGreaterThan(450);
      expect(open).toEqual([]);
    });

    it("cannot be created by a school or by other account tools", async () => {
      for (const who of ["head", "platform"])
        expect((await call("POST", "users", users[who], { schoolId: users[who].schoolId, name: "Mole", role: "TEACHER_TRAINEE", email: `m-${tag}-${who}@example.test`, password: "a-long-password" })).status).toBe(400);
    });

    it("keeps private documents and becomes an independent teacher without gaining school access", async () => {
      expect((await call("POST", "workspace/personal-resources", account, { type_code: "MARKING_GUIDES", title: "x", body: "x" })).status).toBe(400);
      const doc = await ok("POST", "workspace/personal-resources", account, { type_code: "REFLECTION_JOURNALS", title: "Week 1", body: "What I learned" });
      expect((await call("GET", `workspace/personal-resources/${doc.id}`, users.teacher)).status).toBe(404);
      expect((await call("DELETE", `workspace/personal-resources/${doc.id}`, users.teacher)).status).toBe(404);
      expect((await call("GET", "workspace/personal-resources", users.social)).status).toBe(403);
      expect((await call("POST", "trainee/transition", users.teacher, { teaching_subjects: [{ grade: 8, subject: "Biology" }] })).status).toBe(403);
      expect((await call("POST", "trainee/transition", account, { teaching_subjects: [{ grade: 8, subject: "Invented" }] })).status).toBe(400);
      const before = token(account);
      const session = await ok("POST", "trainee/transition", account, { teaching_subjects: [{ grade: 8, subject: "Biology" }] });
      expect(session.user).toMatchObject({ id: account.id, role: "TEACHER", isIndependentTeacher: true, schoolId: account.schoolId });
      expect((await call("GET", "workspace/profile", before)).status).toBe(401);
      const now = session.accessToken ?? session.access_token;
      expect((await call("GET", "workspace/profile", now)).body.profile).toBe("TI");
      expect((await call("PATCH", `workspace/personal-resources/${doc.id}`, now, { title: "Week 1", body: "Edited later" })).body.body).toBe("Edited later");
      expect((await call("GET", "users", now)).status).toBe(403);
      expect(await db.teacher_Subscription.count({ where: { teacher_id: account.id } })).toBe(0);
      expect((await call("POST", "trainee/transition", now, { teaching_subjects: [{ grade: 8, subject: "Biology" }] })).status).toBe(403);
    });
  });

  it("derives each profile and gives learners no teacher-only content types", async () => {
    const expected = { social: "LS", solo: "LI", teacher: "TS", platform: null, head: null } as const;
    for (const [who, profile] of Object.entries(expected)) expect((await ok("GET", "workspace/profile", users[who])).profile).toBe(profile);
    expect((await ok("GET", "workspace/resource-types", users.social)).map((t: any) => t.code)).toEqual(["LEARNER_NOTES", "PRACTICE_QUESTIONS", "REVISION_LOOPS", "ASSIGNMENTS", "LABORATORY_ACTIVITY", "PRACTICAL_ACTIVITY"]);
    expect(await ok("GET", "workspace/resource-types", users.teacher)).toHaveLength(13);
    await expect(db.curriculumResourceTypeProfile.create({ data: { type_code: "MARKING_GUIDES", teacher_only: true, profile: "LS" } })).rejects.toThrow(/learner_safe/);
    await expect(db.curriculumResourceTypeProfile.create({ data: { type_code: "MARKING_GUIDES", teacher_only: false, profile: "LS" } })).rejects.toThrow();
    await expect(db.curriculumResourceType.update({ where: { code: "LEARNER_NOTES" }, data: { generation_enabled: true } })).rejects.toThrow(/no_generation/);
  });

  describe("senior mathematics", () => {
    const visible = async (who: string) => {
      const subjects = [...((await ok("GET", "student/content-scope", users[who])).assignment_subjects as string[])];
      const rows = (await ok("GET", "assignments", users[who])) as any[];
      return { listed: subjects.filter((s) => /math/i.test(s)), assignments: rows.map((r) => r.subject).filter((s) => /math/i.test(s)).sort() };
    };
    const choose = (who: string, selection: string, expectedVersion: number) => call("POST", "student/mathematics", users[who], { selection, expectedVersion });
    const forms = ["Core Mathematics", "Essential Mathematics", "Mathematics"];
    const made: Record<string, number> = {};

    beforeAll(async () => {
      for (const subject of forms)
        made[subject] = (await db.assignment.create({ data: { schoolId: users.head.schoolId, title: subject, subject, grade: "Grade 10" } })).id;
    });

    it("starts unresolved and keeps every form open until a choice is recorded", async () => {
      expect(await ok("GET", "student/mathematics", users.social)).toMatchObject({ required: true, selection: "PENDING_SELECTION", version: 0, can_choose: false });
      expect(await visible("social")).toEqual({ listed: ["Core Mathematics"], assignments: ["Core Mathematics", "Essential Mathematics", "Mathematics"] });
      expect((await call("GET", `assignments/${made["Essential Mathematics"]}`, users.social)).status).toBe(200);
      expect(await ok("GET", "student/mathematics", users.junior)).toMatchObject({ required: false });
      expect((await choose("junior", "CORE_MATHEMATICS", 0)).status).toBe(400);
    });

    it("lets schools record it for their learners, and independent learners choose their own", async () => {
      expect((await choose("social", "ESSENTIAL_MATHEMATICS", 0)).status).toBe(403);
      expect(await db.seniorMathematicsSelection.count({ where: { student_id: users.social.id } })).toBe(0);
      expect((await choose("solo", "CORE_MATHEMATICS", 0)).body).toMatchObject({ can_choose: true, selection: "CORE_MATHEMATICS", options: ["CORE_MATHEMATICS", "ESSENTIAL_MATHEMATICS"] });
      expect((await choose("solo", "PENDING_SELECTION", 1)).status).toBe(400);
      expect((await call("POST", `mathematics/learners/${users.solo.id}`, users.head, { selection: "ESSENTIAL_MATHEMATICS", expectedVersion: 1, reason: "Not our learner" })).status).toBe(404);
    });

    it("follows the recorded choice and keeps earlier work open", async () => {
      await db.submission.create({ data: { assignmentId: made["Core Mathematics"], studentId: users.social.id, score: 60, status: "GRADED", resultsReleasedAt: new Date(), completedAt: new Date() } });
      expect(await ok("POST", `mathematics/learners/${users.social.id}`, users.head, { selection: "ESSENTIAL_MATHEMATICS", expectedVersion: 0, reason: "Class allocation" })).toMatchObject({ selection: "ESSENTIAL_MATHEMATICS" });
      expect(await visible("social")).toEqual({ listed: ["Essential Mathematics"], assignments: ["Core Mathematics", "Essential Mathematics", "Mathematics"] });
      expect((await call("GET", `assignments/${made["Core Mathematics"]}`, users.social)).status).toBe(200);
      expect((await ok("GET", "submissions", users.social)) as any[]).toHaveLength(1);
      const recovery = (await ok("GET", "learning-coach/recovery", users.social)).queue.filter((r: any) => /math/i.test(r.subject));
      expect(recovery).toHaveLength(1);
      expect(recovery[0].subject).toBe("Essential Mathematics");
      expect((await call("GET", "learning-coach/lessons/topics", users.social)).status).toBe(200);
      expect(await db.submission.count({ where: { studentId: users.social.id, score: 60, status: "GRADED" } })).toBe(1);
    });

    it("lets only administrators of the school correct a record", async () => {
      const path = `mathematics/learners/${users.social.id}`, body = { selection: "CORE_MATHEMATICS", expectedVersion: 1, reason: "Placed by the school" };
      for (const who of ["teacher", "social"]) expect((await call("POST", path, users[who], body)).status).toBe(403);
      expect((await call("POST", path, users.otherHead, body)).status).toBe(404);
      expect((await call("POST", path, users.head, { ...body, reason: "" })).status).toBe(400);
      expect(await ok("POST", path, users.head, body)).toMatchObject({ selection: "CORE_MATHEMATICS", version: 2 });
      expect((await call("POST", path, users.head, body)).status).toBe(409);
      expect((await choose("social", "ESSENTIAL_MATHEMATICS", 2)).status).toBe(403);
      expect((await ok("GET", `${path}/history`, users.head)).map((e: any) => [e.from_selection, e.to_selection, e.source])).toEqual([
        ["ESSENTIAL_MATHEMATICS", "CORE_MATHEMATICS", "SCHOOL_ADMIN"], ["PENDING_SELECTION", "ESSENTIAL_MATHEMATICS", "SCHOOL_ADMIN"]]);
      await expect(db.seniorMathematicsEvent.updateMany({ where: { student_id: users.social.id }, data: { reason: "x" } })).rejects.toThrow(/append-only/);
      await expect(db.seniorMathematicsEvent.deleteMany({ where: { student_id: users.social.id } })).rejects.toThrow(/append-only/);
    });

    it("updates a class at once and reports every learner it could not change", async () => {
      const a = await learner("bulk1", users.head.schoolId, "STEM"), b = await learner("bulk2", users.head.schoolId, null);
      const body = { selection: "ESSENTIAL_MATHEMATICS", reason: "Class list", learners: [a, b, users.junior, users.solo, users.otherHead].map((u) => ({ student_id: u.id, expectedVersion: 0 })) };
      for (const who of ["teacher", "social", "solo"]) expect((await call("POST", "mathematics/bulk", users[who], body)).status).toBe(403);
      const none = await ok("POST", "mathematics/bulk", users.otherHead, { ...body, learners: body.learners.slice(0, 2) });
      expect(none.updated).toEqual([]);
      // Essential for a STEM learner is recorded and flagged, not refused.
      const done = await ok("POST", "mathematics/bulk", users.head, body);
      expect(done.updated).toEqual([a.id, b.id]);
      expect(done.skipped.map((s: any) => s.student_id)).toEqual([users.junior.id, users.solo.id, users.otherHead.id]);
      expect((await ok("GET", "mathematics/reconciliation?issue=STEM_WITH_ESSENTIAL", users.head)).items.map((r: any) => r.student_id)).toEqual([a.id]);
      const stale = await ok("POST", "mathematics/bulk", users.head, { ...body, selection: "CORE_MATHEMATICS", learners: [{ student_id: a.id, expectedVersion: 0 }, { student_id: b.id, expectedVersion: 1 }] });
      expect(stale).toMatchObject({ updated: [b.id], skipped: [{ student_id: a.id }] });
      expect((await call("POST", "mathematics/bulk", users.head, { ...body, learners: [body.learners[0], body.learners[0]] })).status).toBe(400);
      expect(await db.seniorMathematicsEvent.count({ where: { student_id: { in: [a.id, b.id] } } })).toBe(3);
      await db.user.deleteMany({ where: { id: { in: [a.id, b.id] } } });
    });

    it("lets teachers prepare each form only within the subjects their school gave them", async () => {
      const stream = await db.stream.create({ data: { school_id: users.teacher.schoolId, grade: "Grade 10", name: `M${tag}` } });
      await db.teacherAssignment.create({ data: { teacher_id: users.teacher.id, school_id: users.teacher.schoolId, subject: "Core Mathematics", stream_id: stream.id } });
      const make = (subject: string) => call("POST", "assignments", users.teacher, { title: `Prepared ${subject}`, subject, grade: "Grade 10", targetStream: stream.name });
      expect((await make("Core Mathematics")).status).toBe(201);
      expect((await make("Essential Mathematics")).status).toBe(403);
      await db.teacherAssignment.create({ data: { teacher_id: users.teacher.id, school_id: users.teacher.schoolId, subject: "Essential Mathematics", stream_id: stream.id } });
      expect((await make("Essential Mathematics")).status).toBe(201);
      await db.assignment.deleteMany({ where: { title: { startsWith: "Prepared " }, schoolId: users.teacher.schoolId } });
    });

    it("reports unresolved and conflicting learners without changing them", async () => {
      expect((await choose("solo", "ESSENTIAL_MATHEMATICS", 1)).status).toBe(200);
      await db.studentProfile.update({ where: { userId: users.solo.id }, data: { pathway: "STEM" } });
      const snapshot = async () => JSON.stringify([await db.user.findMany({ orderBy: { id: "asc" } }), await db.seniorMathematicsSelection.findMany({ orderBy: { student_id: "asc" } })]);
      const before = await snapshot();
      const mine = await ok("GET", "mathematics/reconciliation", users.head);
      expect(mine.items.map((r: any) => [r.name, r.selection, r.issue])).toEqual([["social", "CORE_MATHEMATICS", "NONE"], ["stem", "PENDING_SELECTION", "UNRESOLVED"]]);
      expect(mine.assignments).toEqual([{ form: "CORE", assignments: 1 }, { form: "ESSENTIAL", assignments: 1 }, { form: "UNSPECIFIED", assignments: 1 }]);
      const all = await ok("GET", `mathematics/reconciliation?issue=STEM_WITH_ESSENTIAL&schoolId=${users.solo.schoolId}&search=SOLO`, users.platform);
      expect(all.items.map((r: any) => r.student_id)).toContain(users.solo.id);
      expect((await call("GET", `mathematics/reconciliation?schoolId=${users.solo.schoolId}`, users.head)).status).toBe(403);
      expect((await call("GET", "mathematics/reconciliation", users.teacher)).status).toBe(403);
      expect(await snapshot()).toBe(before);
    });

    it("lets a learner's account be deleted with its history", async () => {
      const gone = await learner("leaver", users.head.schoolId, "Social Sciences");
      await ok("POST", `mathematics/learners/${gone.id}`, users.head, { selection: "ESSENTIAL_MATHEMATICS", expectedVersion: 0, reason: "Class allocation" });
      await db.user.delete({ where: { id: gone.id } });
      expect(await db.seniorMathematicsEvent.count({ where: { student_id: gone.id } })).toBe(0);
    });
  });

  describe("curriculum mappings and import history", () => {
    const fp = createHash("sha256").update(tag).digest("hex"), f = { fingerprint: fp };
    beforeAll(async () => {
      await db.curriculumImportSnapshot.create({ data: f });
      await db.curriculumImportLevel.create({ data: { ...f, code: "G10", stage: "Senior", sort_order: 1 } });
      await db.curriculumImportSubject.create({ data: { ...f, id: "s", label: "50%_Biology", domain: "x" } });
      await db.curriculumImportCourse.create({ data: { ...f, id: "G10-s", level: "G10", subject: "s" } });
      await db.curriculumImportDocument.create({ data: { ...f, id: "d", preview_url: "https://example.test" } });
      await db.curriculumImportEdition.create({ data: { ...f, id: "e", document: "d", pages: 1, preview_hash: "h", source_state: "pending" } });
      await db.curriculumImportSourceRange.create({ data: { ...f, course: "G10-s", edition: "e", first_page: 1 } });
      await db.curriculumImportPage.create({ data: { ...f, edition: "e", page_no: 1, kind: "outcomes", text_hash: "h" } });
      for (const [i, id] of ["yes", "no"].entries())
        await db.curriculumImportCandidate.create({ data: { ...f, id, course: "G10-s", edition: "e", page_no: 1, ordinal: i, action_hint: "x", source_fingerprint: "x" } });
      await db.curriculumReview.create({ data: { id: randomUUID(), ...f, entity_type: "CANDIDATE", candidate_id: "yes", status: "APPROVED", version: 1, details: { strand: "Cells", subStrand: "Structure", outcome: "Describe cell structure" }, reviewed_by: users.platform.id, reviewed_at: new Date() } });
    });

    it("links only approved outcomes to existing content, for administrators only", async () => {
      const lab = await db.lab.create({ data: { key: tag, title: "Cells", subject: "Biology", grade: "Grade 10" } });
      const body = { fingerprint: fp, candidate: "yes", target: "lab", target_id: String(lab.id) };
      const labsBefore = JSON.stringify(await ok("GET", "labs", users.stem));
      expect((await call("POST", "platform/curriculum/feature-links", users.head, body)).status).toBe(403);
      expect((await call("POST", "platform/curriculum/feature-links", users.platform, { ...body, candidate: "no" })).status).toBe(400);
      expect((await call("POST", "platform/curriculum/feature-links", users.platform, { ...body, target_id: "999999999" })).status).toBe(404);
      const link = await ok("POST", "platform/curriculum/feature-links", users.platform, body);
      expect((await call("POST", "platform/curriculum/feature-links", users.platform, body)).status).toBe(409);
      expect((await ok("GET", "platform/curriculum/feature-links", users.platform)).items[0]).toMatchObject({ id: link.id, target: "lab", title: "Cells", active: true });
      // Nothing here is usable yet: the subject and source behind this outcome are not approved.
      const judge = (who: string, alignment: string) => call("PATCH", `platform/curriculum/feature-links/${link.id}`, users[who], { alignment, note: "Checked in the test" });
      for (const who of ["teacher", "head", "social"]) expect((await judge(who, "ENRICHMENT")).status).toBe(403);
      expect((await judge("platform", "VERIFIED_ALIGNED")).status).toBe(400);
      expect((await judge("platform", "UNMAPPED")).status).toBe(400);
      expect((await ok("GET", `platform/curriculum/alignment?target=lab&id=${lab.id}`, users.platform))).toMatchObject({ alignment: "REQUIRES_REVIEW", officially_verified: false });
      const readiness = { audience: "SCHOOL", level: "G10", subject: "50%_Biology", resourceType: "LESSON_PLANS", profile: "TS", outcomes: ["yes"] };
      expect((await call("POST", "platform/curriculum/alignment/readiness", users.platform, readiness))).toMatchObject({ status: 422, body: { code: "NO_APPROVED_OUTCOMES" } });
      expect((await call("POST", "platform/curriculum/alignment/readiness", users.teacher, readiness)).status).toBe(403);
      // An unapproved or unmapped lab stays open to the learners who already had it.
      expect(JSON.stringify(await ok("GET", "labs", users.stem))).toBe(labsBefore);
      await expect(db.curriculumFeatureLink.create({ data: { review_id: (await db.curriculumReview.findFirstOrThrow({ where: f })).id, created_by: 1, created_by_name: "x" } })).rejects.toThrow(/one_target/);
      // Deleting content is never blocked by a link.
      await db.lab.delete({ where: { id: lab.id } });
      expect(await db.curriculumFeatureLink.count({ where: { id: link.id } })).toBe(0);
    });

    it("reports coverage, types and import runs with search and paging", async () => {
      const get = (path: string) => ok("GET", `platform/curriculum/${path}`, users.platform);
      expect((await get(`coverage/subjects?fingerprint=${fp}`)).items).toEqual([expect.objectContaining({ subject: "50%_Biology", candidates: 2, approved: 1, rejected: 0, unverified: 1, sources: 1 })]);
      expect((await get(`coverage/subjects?fingerprint=${fp}&area=teacher-education`)).total).toBe(0);
      expect((await get(`courses?fingerprint=${fp}&search=${encodeURIComponent("0%_b")}`)).total).toBe(1);
      expect((await get(`courses?fingerprint=${fp}&search=${encodeURIComponent("%")}`)).total).toBe(1);
      expect((await get(`courses?fingerprint=${fp}&search=physics`)).total).toBe(0);
      expect((await get(`gaps?fingerprint=${fp}&kind=DOCUMENT_NOT_LISTED`)).total).toBe(1);
      const types = await get("resource-types");
      expect(types).toHaveLength(44);
      expect(types.filter((t: any) => t.status === "ACTIVE")).toHaveLength(24);
      expect(types.some((t: any) => t.generation_enabled || (t.teacher_only && t.profiles.some((p: string) => p.startsWith("L"))))).toBe(false);
      await db.curriculumImportRun.create({ data: { ...f, counts: { level: 1 } } });
      expect((await get(`import-runs?fingerprint=${fp}`)).items[0].validation.result).toBe("UNKNOWN_PACKAGE");
      await expect(db.curriculumImportRun.deleteMany({ where: f })).rejects.toThrow(/append-only/);
      const complete = await get(`completeness?fingerprint=${fp}`);
      expect(complete.items[0]).toMatchObject({ hints: 2, outcomes: 1, usable: 0, state: "ENTERED_NOT_USABLE" });
      expect((await get("capabilities")).filter((c: any) => c.area === "Labs")).toHaveLength(13);
      for (const path of ["coverage/subjects", "resource-types", "import-runs", "feature-links"])
        for (const who of ["teacher", "head", "social"]) expect((await call("GET", `platform/curriculum/${path}`, users[who])).status).toBe(403);
    });
  });
});

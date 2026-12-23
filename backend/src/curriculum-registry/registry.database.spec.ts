import "reflect-metadata";
import { INestApplication, Module, ValidationPipe } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { PassportModule, PassportStrategy } from "@nestjs/passport";
import { PrismaClient } from "@prisma/client";
import { createHash, randomUUID } from "crypto";
import { ExtractJwt, Strategy } from "passport-jwt";
import { Injectable, Global } from "@nestjs/common";
import { IndependentTeacherGuard } from "../common/guards/independent-teacher.guard";
import { IndependentTrialGuard } from "../common/guards/independent-trial.guard";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { TenantGuard } from "../common/guards/tenant.guard";
import { PrismaService } from "../prisma/prisma.service";
import { CurriculumRegistryModule } from "./registry.module";

// Needs a database built by `prisma migrate deploy`: checks and triggers are not
// created by `db push`. Review history is append-only, so rows are not cleaned up.
const URL_ENV = process.env.CURRICULUM_REVIEW_TEST_DATABASE_URL;
const suite = URL_ENV ? describe : describe.skip;
const SECRET = "curriculum-registry-test-only";

@Injectable()
class TestStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({ jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), secretOrKey: SECRET });
  }
  validate(payload: any) {
    return payload.user;
  }
}

suite("Curriculum registry over HTTP with PostgreSQL", () => {
  let app: INestApplication, db: PrismaClient, base: string;
  const fp = createHash("sha256").update(randomUUID()).digest("hex");
  const admin = { id: 0, name: "Registry Admin", role: "PLATFORM_ADMIN", schoolId: 0 };
  const token = (user: object) => new JwtService({ secret: SECRET }).sign({ user });
  const call = (path: string, user: object | null = admin, body?: object) =>
    fetch(`${base}/platform/curriculum/${path}`, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", ...(user ? { Authorization: `Bearer ${token(user)}` } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  const get = async (path: string) => {
    const r = await call(path);
    const body: any = await r.json();
    if (r.status !== 200) throw Error(`${path}: ${r.status} ${JSON.stringify(body)}`);
    return body;
  };
  const version = async (type: string, id: string) =>
    (await get(`history?type=${type}&fingerprint=${fp}&id=${id}`)).version;
  const decide = async (type: string, id: string, action: string, extra: object = {}) => {
    const r = await call("review", admin, {
      type, id, action, fingerprint: fp, expectedVersion: await version(type, id), ...extra,
    });
    return { status: r.status, body: (await r.json()) as any };
  };
  const approveEdition = (id: string) =>
    decide("EDITION", id, "APPROVE", { rightsConfirmed: true, reason: "Permission recorded for tests" });
  const complete = { corrections: { strand: "Numbers", subStrand: "Real numbers", outcome: "Classify real numbers correctly" } };
  const eligible = (subject: string, level = "G10", audience = "SCHOOL") =>
    get(`eligible?audience=${audience}&level=${level}&subject=${encodeURIComponent(subject)}`).then((rows: any[]) =>
      rows.filter((r) => r.fingerprint === fp));

  beforeAll(async () => {
    const url = new URL(URL_ENV!);
    if (url.hostname !== "127.0.0.1" || !/^\/curriculum_\w*test$/.test(url.pathname))
      throw Error("A disposable local curriculum_*test database is required");
    db = new PrismaClient({ datasources: { db: { url: url.toString() } } });
    const school = await db.school.create({ data: { name: "Registry test", code: `REG${fp.slice(0, 8)}` } });
    const user = await db.user.create({ data: { name: admin.name, role: "PLATFORM_ADMIN", schoolId: school.id } });
    Object.assign(admin, { id: user.id, schoolId: school.id });

    const f = { fingerprint: fp };
    await db.curriculumImportSnapshot.create({ data: f });
    await db.curriculumImportLevel.createMany({ data: [
      { ...f, code: "G10", stage: "Senior", sort_order: 1 }, { ...f, code: "DTE", stage: "Teacher education", sort_order: 2 } ] });
    await db.curriculumImportSubject.createMany({ data: [
      { ...f, id: "core", label: "Core Mathematics", domain: "x" }, { ...f, id: "ess", label: "Essential Mathematics", domain: "x" },
      { ...f, id: "art", label: "Art", domain: "x" }, { ...f, id: "dmath", label: "Mathematics", domain: "x" } ] });
    await db.curriculumImportCourse.createMany({ data: [
      { ...f, id: "G10-core", level: "G10", subject: "core" }, { ...f, id: "G10-ess", level: "G10", subject: "ess" },
      { ...f, id: "G10-art", level: "G10", subject: "art" }, { ...f, id: "DTE-math", level: "DTE", subject: "dmath" } ] });
    await db.curriculumImportDocument.createMany({ data: ["1", "2", "3", "4"].map((id) => ({ ...f, id, preview_url: `https://example.test/${id}` })) });
    await db.curriculumImportListing.createMany({ data: [
      { ...f, id: "a", source_url: "u", source_label: "Core", category: "senior", document: "1" },
      { ...f, id: "b", source_url: "u", source_label: "Core again", category: "senior", document: "1" },
      { ...f, id: "c", source_url: "u", source_label: "Essential", category: "senior", document: "2" },
      { ...f, id: "d", source_url: "u", source_label: "Blocked", category: "senior", document: "3" } ] });
    await db.curriculumImportEdition.createMany({ data: [
      ...["1", "2", "4"].map((d) => ({ ...f, id: `e${d}`, document: d, drive_title: `Edition ${d}`, pages: 1, preview_hash: "h", source_state: "pending" })),
      { ...f, id: "e3", document: "3", source_state: "blocked" } ] });
    await db.curriculumImportSourceRange.createMany({ data: [
      { ...f, course: "G10-core", edition: "e1", first_page: 1 }, { ...f, course: "G10-ess", edition: "e2", first_page: 1 },
      { ...f, course: "DTE-math", edition: "e4", first_page: 1 } ] });
    await db.curriculumImportPage.createMany({ data: ["e1", "e2", "e4"].map((edition) => ({ ...f, edition, page_no: 1, kind: "outcomes", text_hash: "h" })) });
    await db.curriculumImportCandidate.createMany({ data: [["c-core", "G10-core", "e1"], ["c-core2", "G10-core", "e1"], ["c-ess", "G10-ess", "e2"], ["c-dte", "DTE-math", "e4"]]
      .map(([id, course, edition], ordinal) => ({ ...f, id, course, edition, page_no: 1, ordinal, action_hint: "classify", source_fingerprint: "s" })) });

    @Global()
    @Module({ providers: [{ provide: PrismaService, useValue: db }], exports: [PrismaService] })
    class DbModule {}
    @Module({
      imports: [DbModule, PassportModule, CurriculumRegistryModule],
      providers: [TestStrategy, ...[JwtAuthGuard, RolesGuard, TenantGuard, IndependentTrialGuard, IndependentTeacherGuard]
        .map((useClass) => ({ provide: APP_GUARD, useClass }))],
    })
    class TestModule {}
    app = await NestFactory.create(TestModule, { logger: false });
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.listen(0, "127.0.0.1");
    base = await app.getUrl();
  });
  afterAll(async () => {
    await app?.close();
    await db?.$disconnect();
  });

  const routes = ["overview", "coverage", "documents", "issues", "subjects", "courses", "editions", "candidates", "gaps",
    `history?type=COURSE&fingerprint=${fp}&id=G10-core`, "eligible?audience=SCHOOL&level=G10&subject=Art",
    "completeness", "capabilities", "alignment?target=capability&id=lab.music"];
  // These answer 422 with a reason while the subject has nothing approved.
  const grounded = ["context?", "gaps?", "suggestions?outcome=x&"].map((r) => `alignment/${r}audience=SCHOOL&level=G10&subject=Art`);

  it("refuses everyone except platform administrators on every route, without caching", async () => {
    const people: [string, object | null, number][] = [
      ["visitor", null, 401],
      ["school student", { id: 1, role: "STUDENT", schoolId: 1 }, 403],
      ["independent learner on trial", { id: 2, role: "STUDENT", schoolId: 1, isIndependentTrial: true }, 403],
      ["school teacher", { id: 3, role: "TEACHER", schoolId: 1 }, 403],
      ["independent teacher", { id: 4, role: "TEACHER", schoolId: 1, isIndependentTeacher: true }, 403],
      // Trainees have no role of their own yet; an unknown role must fail closed.
      ["teacher trainee", { id: 5, role: "TEACHER_TRAINEE", schoolId: 1 }, 403],
      ["school administrator", { id: 6, role: "SCHOOL_ADMIN", schoolId: 1 }, 403],
    ];
    const decision = { type: "COURSE", fingerprint: fp, id: "G10-core", action: "REJECT", reason: "no", expectedVersion: 0 };
    for (const [who, user, status] of people)
      for (const [path, body] of [...[...routes, ...grounded].map((r) => [r, undefined] as const), ["review", decision] as const]) {
        const r = await call(path, user, body);
        expect([who, path, r.status]).toEqual([who, path, status]);
        expect(r.headers.get("cache-control")).toBe("private, no-store");
      }
    expect(await db.curriculumReview.count({ where: { fingerprint: fp } })).toBe(0);
  });

  it("lets an administrator read every view, uncached", async () => {
    for (const path of routes) {
      const r = await call(path);
      expect([path, r.status]).toEqual([path, 200]);
      expect(r.headers.get("cache-control")).toBe("private, no-store");
    }
    for (const path of grounded) {
      const r = await call(path);
      expect([path, r.status, ((await r.json()) as any).code]).toEqual([path, 422, "NO_APPROVED_OUTCOMES"]);
    }
    const coverage = (await get("coverage")).filter((r: any) => r.fingerprint === fp);
    expect(coverage).toEqual([
      { fingerprint: fp, level: "G10", stage: "Senior", courses: 3, with_source: 2, approved: 0 },
      { fingerprint: fp, level: "DTE", stage: "Teacher education", courses: 1, with_source: 1, approved: 0 },
    ]);
    expect(await get(`candidates?fingerprint=${fp}&course=G10-ess`)).toMatchObject({
      total: 1, items: [{ id: "c-ess", subject: "Essential Mathematics", status: "PENDING", version: 0 }],
    });
    expect((await get(`courses?fingerprint=${fp}&status=APPROVED`)).total).toBe(0);
  });

  it("reports incomplete records and source discrepancies", async () => {
    const { items } = await get(`gaps?fingerprint=${fp}`);
    expect(items.map((g: any) => `${g.kind}:${g.id}`)).toEqual([
      "COURSE_WITHOUT_SOURCE:G10-art", "DOCUMENT_NOT_LISTED:4", "EDITION_INCOMPLETE:e3", "SHARED_DOCUMENT:1",
    ]);
  });

  it("validates input and treats filters as data", async () => {
    for (const path of ["courses?page=0", "courses?page=x", "courses?status=LIVE", "courses?extra=1", "history?type=USER&fingerprint=x&id=1", "eligible"])
      expect([path, (await call(path)).status]).toEqual([path, 400]);
    expect((await get(`courses?level=${encodeURIComponent("G10' OR '1'='1")}`)).total).toBe(0);
    expect((await call(`history?type=COURSE&fingerprint=${fp}&id=missing`)).status).toBe(404);
  });

  it("requires rights, then edition, then subject, then a complete outcome", async () => {
    expect((await decide("CANDIDATE", "c-core", "APPROVE")).status).toBe(400);
    expect((await decide("COURSE", "G10-core", "APPROVE")).status).toBe(400);
    expect((await decide("EDITION", "e1", "APPROVE")).status).toBe(400);
    expect((await decide("EDITION", "e1", "APPROVE", { rightsConfirmed: true })).status).toBe(400);
    expect((await approveEdition("e3")).body.message).toMatch(/blocked/);
    expect((await approveEdition("e1")).body.status).toBe("APPROVED");
    expect((await decide("COURSE", "G10-core", "APPROVE")).body.status).toBe("APPROVED");
    expect((await decide("CANDIDATE", "c-core", "APPROVE")).body.message).toMatch(/not an outcome/);
    expect(await eligible("Core Mathematics")).toEqual([]);
    expect((await decide("CANDIDATE", "c-core", "CORRECT", complete)).status).toBe(200);
    expect(await eligible("Core Mathematics")).toEqual([]);
    expect((await decide("CANDIDATE", "c-core", "APPROVE")).status).toBe(200);
    expect(await eligible("Core Mathematics")).toMatchObject([{ id: "c-core", outcome: complete.corrections.outcome }]);
  });

  it("keeps mathematics subjects and teacher education apart", async () => {
    expect(await eligible("Essential Mathematics")).toEqual([]);
    expect((await decide("COURSE", "G10-ess", "CORRECT", { corrections: { label: "Core Mathematics" } })).status).toBe(400);
    expect((await decide("COURSE", "G10-core", "CORRECT", { corrections: { label: "Essential Maths" } })).status).toBe(400);
    await approveEdition("e4");
    await decide("COURSE", "DTE-math", "APPROVE");
    await decide("CANDIDATE", "c-dte", "CORRECT", complete);
    await decide("CANDIDATE", "c-dte", "APPROVE");
    expect((await eligible("Mathematics", "DTE", "TEACHER_EDUCATION")).map((r: any) => r.id)).toEqual(["c-dte"]);
    expect(await eligible("Mathematics", "DTE", "SCHOOL")).toEqual([]);
    expect(await eligible("Mathematics", "G10", "TEACHER_EDUCATION")).toEqual([]);
    expect((await eligible("Mathematics")).map((r: any) => r.id)).toEqual(["c-core"]);
  });

  it("requires reasons and valid transitions, and rejects unknown corrections", async () => {
    expect((await decide("CANDIDATE", "c-core2", "REJECT", { reason: "  " })).status).toBe(400);
    expect((await decide("CANDIDATE", "c-core2", "WITHDRAW", { reason: "x" })).status).toBe(409);
    expect((await decide("CANDIDATE", "c-core2", "CORRECT", { corrections: { status: "APPROVED" } })).status).toBe(400);
    expect((await decide("CANDIDATE", "c-core2", "CORRECT", { corrections: { strand: 4 } })).status).toBe(400);
    expect((await decide("CANDIDATE", "c-core2", "REJECT", { reason: "Heading, not an outcome" })).body.status).toBe("REJECTED");
    expect((await decide("CANDIDATE", "c-core2", "APPROVE")).status).toBe(409);
    expect((await decide("CANDIDATE", "c-core2", "REOPEN", { reason: "Check again" })).body.status).toBe("PENDING");
  });

  it("lets only one of two simultaneous decisions win", async () => {
    const body = { type: "EDITION", id: "e2", fingerprint: fp, action: "APPROVE", rightsConfirmed: true, reason: "basis", expectedVersion: 0 };
    const results = await Promise.all([call("review", admin, body), call("review", admin, body)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await get(`history?type=EDITION&fingerprint=${fp}&id=e2`)).events).toHaveLength(1);
  });

  it("sends corrected approved records back for approval and withdraws whole editions", async () => {
    await decide("CANDIDATE", "c-core", "CORRECT", { corrections: { outcome: "Classify and order real numbers" } });
    expect(await eligible("Core Mathematics")).toEqual([]);
    await decide("CANDIDATE", "c-core", "APPROVE");
    expect(await eligible("Core Mathematics")).toHaveLength(1);
    expect((await decide("EDITION", "e1", "WITHDRAW", { reason: "Superseded" })).body.status).toBe("WITHDRAWN");
    expect(await eligible("Core Mathematics")).toEqual([]);
    const edition = await get(`editions?fingerprint=${fp}&edition=e1`);
    expect(edition.items[0]).toMatchObject({ status: "WITHDRAWN", rights_confirmed: false });
  });

  it("records who changed what, and the database refuses to alter that history", async () => {
    const h = await get(`history?type=CANDIDATE&fingerprint=${fp}&id=c-core`);
    expect(h.events.map((e: any) => e.action)).toEqual(["APPROVE", "CORRECT", "APPROVE", "CORRECT"]);
    expect(h.events[1]).toMatchObject({
      actor_id: admin.id, actor_name: admin.name, from_status: "APPROVED", to_status: "PENDING",
      changes: { outcome: { from: complete.corrections.outcome, to: "Classify and order real numbers" } },
    });
    expect(await db.auditLog.count({ where: { userId: admin.id, action: "curriculum.withdraw" } })).toBe(1);
    await expect(db.curriculumReviewEvent.updateMany({ data: { reason: "edited" } })).rejects.toThrow(/append-only/);
    await expect(db.curriculumReviewEvent.deleteMany({})).rejects.toThrow(/append-only/);
  });

  it("enforces rights, reasons and targets in the database itself", async () => {
    const row = { fingerprint: fp, updated_at: new Date() };
    await expect(db.curriculumReview.create({ data: { ...row, entity_type: "EDITION", edition_id: "e3", status: "APPROVED" } })).rejects.toThrow(/rights_check/);
    await expect(db.curriculumReview.create({ data: { ...row, entity_type: "COURSE", course_id: "G10-art", status: "REJECTED" } })).rejects.toThrow(/reason_check/);
    await expect(db.curriculumReview.create({ data: { ...row, entity_type: "COURSE", edition_id: "e3" } })).rejects.toThrow(/target_check/);
    await expect(db.curriculumImportEdition.updateMany({ where: { fingerprint: fp }, data: { rights_ok: true } })).rejects.toThrow(/rights_ok/);
  });
});

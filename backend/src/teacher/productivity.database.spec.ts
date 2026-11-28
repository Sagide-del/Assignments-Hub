import "reflect-metadata";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { ThrottlerModule } from "@nestjs/throttler";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";
import { TeacherModule } from "./teacher.module";
import { PrismaService } from "../prisma/prisma.service";
import { AiProviderRouterService } from "../ai/ai-provider-router.service";
import { IntaSendService } from "../payments/intasend.service";
import { JwtStrategy } from "../auth/strategies/jwt.strategy";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { TenantGuard } from "../common/guards/tenant.guard";
import { SchemeOfWorkService } from "./sow.service";
import { TPADService } from "./tpad.service";
import { TeacherProductivityAccess } from "./productivity-access.service";
import { PdfService } from "../pdf/pdf.service";
import { writeFile, mkdir } from "fs/promises";
const weeks = () =>
  Array.from({ length: 13 }, (_, i) => ({
    week: i + 1,
    strand: "Living things",
    sub_strand: "Respiration",
    learning_outcomes: ["Explain gas exchange"],
    key_inquiry_questions: ["How do lungs work?"],
    learning_experiences: ["Observe a model"],
    resources: ["Lung model"],
    assessment_methods: ["Oral questions"],
  }));
const integration = process.env.TEACHER_SUBSCRIPTION_TEST_DATABASE_URL
  ? describe
  : describe.skip;
integration("Teacher planning API, PostgreSQL and real Chromium PDFs", () => {
  let db: PrismaClient,
    app: INestApplication,
    base: string,
    teacher: any,
    peer: any,
    foreign: any,
    student: any,
    school: any,
    scheme: any,
    portfolio: any;
  const jwt = new JwtService({ secret: "teacher-productivity-test-only" });
  const ai = { generateAssignment: jest.fn() };
  const period = {
    term: "Term 1",
    year: 2026,
    reporting_start: "2026-01-01",
    reporting_end: "2026-04-30",
  };
  const api = (path: string, user = teacher, body?: any) =>
    fetch(base + path, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${jwt.sign({ sub: user.id, schoolId: user.schoolId, role: user.role })}`,
        "Content-Type": "application/json",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  async function cleanup() {
    const schools = await db.school.findMany({
      where: { code: { in: ["PRODUCTIVITY_TEST_A", "PRODUCTIVITY_TEST_B"] } },
    });
    const ids = schools.map((s) => s.id);
    await db.scheme_of_Work.deleteMany({ where: { school_id: { in: ids } } });
    await db.tPAD_Portfolio.deleteMany({
      where: { teacher: { schoolId: { in: ids } } },
    });
    await db.teacher_Subscription.deleteMany({
      where: { teacher: { schoolId: { in: ids } } },
    });
    await db.sBA_Record.deleteMany({ where: { school_id: { in: ids } } });
    await db.cSL_Logbook.deleteMany({ where: { school_id: { in: ids } } });
    await db.school.deleteMany({ where: { id: { in: ids } } });
    await db.curriculumTaxonomy.deleteMany({
      where: { id: "productivity-fixture" },
    });
  }
  beforeAll(async () => {
    const url = new URL(process.env.TEACHER_SUBSCRIPTION_TEST_DATABASE_URL!);
    if (
      url.hostname !== "127.0.0.1" ||
      url.pathname !== "/teacher_subscription_test"
    )
      throw Error("Disposable local teacher_subscription_test required");
    db = new PrismaClient({ datasources: { db: { url: url.toString() } } });
    await cleanup();
    school = await db.school.create({
      data: { name: "Productivity Test School", code: "PRODUCTIVITY_TEST_A" },
    });
    const schoolB = await db.school.create({
      data: { name: "Other School", code: "PRODUCTIVITY_TEST_B" },
    });
    teacher = await db.user.create({
      data: { name: "Planning Teacher", role: "TEACHER", schoolId: school.id },
    });
    peer = await db.user.create({
      data: { name: "Colleague", role: "TEACHER", schoolId: school.id },
    });
    foreign = await db.user.create({
      data: { name: "Foreign Teacher", role: "TEACHER", schoolId: schoolB.id },
    });
    student = await db.user.create({
      data: { name: "Student", role: "STUDENT", schoolId: school.id },
    });
    const stream = await db.stream.create({
      data: { school_id: school.id, grade: "Grade 10", name: "1B" },
    });
    await db.teacherAssignment.create({
      data: {
        teacher_id: teacher.id,
        school_id: school.id,
        subject: "Biology",
        stream_id: stream.id,
      },
    });
    await db.curriculumTaxonomy.create({
      data: {
        id: "productivity-fixture",
        level: "Senior",
        pathway: "STEM",
        track: "Pure Sciences",
        grade: 10,
        subject: "Biology",
        topics: ["Respiration"],
        source: "TEST_FIXTURE",
        verified: false,
      },
    });
    ai.generateAssignment.mockResolvedValue({ content: { weeks: weeks() } });
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
        TeacherModule,
      ],
      providers: [JwtStrategy],
    })
      .overrideProvider(PrismaService)
      .useValue(db)
      .overrideProvider(ConfigService)
      .useValue(
        new ConfigService({
          JWT_SECRET: "teacher-productivity-test-only",
          TEACHER_PDF_CHROMIUM_EXECUTABLE:
            process.env.TEACHER_PDF_TEST_CHROMIUM || "/usr/bin/chromium",
        }),
      )
      .overrideProvider(AiProviderRouterService)
      .useValue(ai)
      .overrideProvider(IntaSendService)
      .useValue({})
      .compile();
    app = module.createNestApplication({ logger: false });
    const reflector = app.get(Reflector);
    app.useGlobalGuards(
      new JwtAuthGuard(reflector),
      new RolesGuard(reflector),
      new TenantGuard(),
    );
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.listen(0, "127.0.0.1");
    base = await app.getUrl();
  }, 30000);
  afterAll(async () => {
    if (app) await app.close();
    if (db) {
      await cleanup();
      await db.$disconnect();
    }
  });
  it("requires teacher authentication and validates generation input", async () => {
    expect((await fetch(base + "/teacher/sow")).status).toBe(401);
    expect((await api("/teacher/sow", student)).status).toBe(403);
    expect(
      (
        await api("/teacher/sow/generate", teacher, {
          subject: "Biology",
          grade_level: 99,
          term: "Term 1",
          year: 2026,
        })
      ).status,
    ).toBe(400);
  });
  it("generates a persisted 13-week draft without requiring a subscription", async () => {
    const res = await api("/teacher/sow/generate", teacher, {
      subject: "Biology",
      grade_level: 10,
      term: "Term 1",
      year: 2026,
      teacher_id: foreign.id,
      school_id: foreign.schoolId,
    });
    expect(res.status).toBe(201);
    scheme = await res.json();
    expect(scheme.teacher_id).toBe(teacher.id);
    expect(scheme.school_id).toBe(school.id);
    expect(scheme.weeks_json).toHaveLength(13);
    expect(scheme.status).toBe("DRAFT");
    expect(await db.scheme_of_Work.count({ where: { id: scheme.id } })).toBe(1);
  });
  it("blocks unassigned subject/grade and does not call AI", async () => {
    ai.generateAssignment.mockClear();
    await expect(
      app.get(SchemeOfWorkService).generate(teacher.id, {
        subject: "Chemistry",
        grade_level: 10,
        term: "Term 1",
        year: 2026,
      }),
    ).rejects.toMatchObject({ status: 403 });
    expect(ai.generateAssignment).not.toHaveBeenCalled();
  });
  it("rejects malformed AI output without saving", async () => {
    const count = await db.scheme_of_Work.count();
    ai.generateAssignment.mockResolvedValueOnce({ content: { weeks: [] } });
    await expect(
      app.get(SchemeOfWorkService).generate(teacher.id, {
        subject: "Biology",
        grade_level: 10,
        term: "Term 1",
        year: 2026,
      }),
    ).rejects.toMatchObject({ status: 422 });
    expect(await db.scheme_of_Work.count()).toBe(count);
  });
  it("blocks unpaid PDFs and scopes lists and direct records to owner and school", async () => {
    const r = await api(`/teacher/sow/${scheme.id}/pdf`);
    expect(r.status).toBe(403);
    expect(await r.json()).toMatchObject({ upgradeUrl: "/teacher/subscribe" });
    for (const user of [peer, foreign]) {
      expect(await (await api("/teacher/sow", user)).json()).toEqual([]);
      expect((await api(`/teacher/sow/${scheme.id}`, user)).status).toBe(404);
    }
  });
  it("creates a TPAD snapshot with approved hours summed, bounded dates and real term records", async () => {
    await db.assignment.createMany({
      data: [
        {
          schoolId: school.id,
          createdById: teacher.id,
          title: "Published",
          subject: "Biology",
          grade: "Grade 10",
          isPublished: true,
          createdAt: new Date("2026-02-01"),
        },
        {
          schoolId: school.id,
          createdById: teacher.id,
          title: "Draft",
          subject: "Biology",
          grade: "Grade 10",
          isPublished: false,
          createdAt: new Date("2026-02-01"),
        },
        {
          schoolId: school.id,
          createdById: teacher.id,
          title: "Other year",
          subject: "Biology",
          grade: "Grade 10",
          createdAt: new Date("2025-02-01"),
        },
      ],
    });
    await db.sBA_Record.createMany({
      data: [
        {
          student_id: student.id,
          school_id: school.id,
          subject: "Biology",
          grade_level: 10,
          term: "Term 1",
          academic_year: 2026,
          score: 70,
          entered_by: teacher.id,
        },
        {
          student_id: student.id,
          school_id: school.id,
          subject: "Biology",
          grade_level: 10,
          term: "Term 2",
          academic_year: 2026,
          score: 80,
          entered_by: teacher.id,
        },
      ],
    });
    for (const [hours, approved, date] of [
      [2.5, true, "2026-02-01"],
      [3, true, "2026-03-01"],
      [10, false, "2026-02-01"],
      [20, true, "2025-02-01"],
    ] as const)
      await db.cSL_Logbook.create({
        data: {
          student_id: student.id,
          school_id: school.id,
          activity_name: "Service",
          description: "Reflection",
          hours_logged: hours,
          activity_date: new Date(date),
          teacher_approved: approved,
          approved_by: approved ? teacher.id : null,
          approved_at: approved ? new Date(date) : null,
          review_status: approved ? "APPROVED" : "PENDING",
          submission_key: randomUUID(),
        },
      });
    const res = await api("/teacher/tpad/generate", teacher, period);
    expect(res.status).toBe(201);
    portfolio = await res.json();
    expect(portfolio.evidence_json).toMatchObject({
      schemes_of_work: 1,
      assignments_published: 1,
      sba_records_entered: 1,
      csl_hours_approved: 5.5,
      csl_activities_approved: 2,
      school_id: school.id,
    });
    expect(await db.tPAD_Portfolio.count({ where: { id: portfolio.id } })).toBe(
      1,
    );
  });
  it("blocks unpaid TPAD PDFs and foreign portfolio reads", async () => {
    expect((await api(`/teacher/tpad/${portfolio.id}/pdf`)).status).toBe(403);
    for (const user of [peer, foreign])
      expect((await api(`/teacher/tpad/${portfolio.id}`, user)).status).toBe(
        404,
      );
  });
  it("paid teachers download real branded PDFs with correct page formats", async () => {
    for (const user of [teacher, peer, foreign])
      await db.teacher_Subscription.create({
        data: {
          teacher_id: user.id,
          status: "ACTIVE",
          start_date: new Date(Date.now() - 1000),
          end_date: new Date(Date.now() + 86400000),
        },
      });
    const pdf = app.get(PdfService);
    const html = await pdf.sowHtml(scheme, { ...teacher, school });
    expect(html).toContain("data:image/png;base64,");
    expect(html).toContain("Learning experiences");
    const unsafe = await pdf.sowHtml(
      { ...scheme, subject: "<script>alert(1)</script>" },
      { ...teacher, school },
    );
    expect(unsafe).not.toContain("<script>");
    await mkdir("/workspace/artifacts/teacher-productivity", {
      recursive: true,
    });
    for (const [kind, id] of [
      ["sow", scheme.id],
      ["tpad", portfolio.id],
    ]) {
      const res = await api(`/teacher/${kind}/${id}/pdf`);
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toContain("application/pdf");
      expect(res.headers.get("cache-control")).toContain("no-store");
      const bytes = Buffer.from(await res.arrayBuffer());
      expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
      expect(bytes.length).toBeGreaterThan(10000);
      await writeFile(
        `/workspace/artifacts/teacher-productivity/${kind}-sample.pdf`,
        bytes,
      );
      expect((await api(`/teacher/${kind}/${id}/pdf`, peer)).status).toBe(404);
      expect((await api(`/teacher/${kind}/${id}/pdf`, foreign)).status).toBe(
        404,
      );
    }
  }, 60000);
  it("fails closed after expiry and school transfer", async () => {
    await db.teacher_Subscription.update({
      where: { teacher_id: teacher.id },
      data: { end_date: new Date(Date.now() - 1000) },
    });
    expect((await api(`/teacher/sow/${scheme.id}/pdf`)).status).toBe(403);
    const access = jest
      .spyOn(app.get(TeacherProductivityAccess), "teacher")
      .mockResolvedValue({ ...teacher, schoolId: foreign.schoolId } as any);
    await expect(
      app.get(SchemeOfWorkService).getById(scheme.id, teacher.id),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      app.get(TPADService).getById(portfolio.id, teacher.id),
    ).rejects.toMatchObject({ status: 404 });
    access.mockRestore();
  });
});

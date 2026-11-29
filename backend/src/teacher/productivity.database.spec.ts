import { IndependentTeacherGuard } from "../common/guards/independent-teacher.guard";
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
import { tmpdir } from "os";
import { join } from "path";
const pdfArtifacts =
  process.env.TEACHER_PDF_TEST_ARTIFACT_DIR ||
  join(tmpdir(), "assignmenthub-teacher-productivity");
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
  const api = (path: string, user = teacher, body?: any, method?: string) =>
    fetch(base + path, {
      method: method || (body ? "POST" : "GET"),
      headers: {
        Authorization: `Bearer ${jwt.sign({ sub: user.id, schoolId: user.schoolId, role: user.role })}`,
        "Content-Type": "application/json",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  async function cleanup() {
    const schools = await db.school.findMany({
      where: { code: { in: ["PRODUCTIVITY_TEST_A", "PRODUCTIVITY_TEST_B", "PRODUCTIVITY_TEST_PERSONAL"] } },
    });
    const ids = schools.map((s) => s.id);
    for (const model of [
      db.conduct_Record,
      db.teacher_Evidence,
      db.lesson_Note,
      db.records_Of_Work,
      db.lesson_Plan,
      db.teacher_Timetable,
    ])
      await (model as any).deleteMany({ where: { school_id: { in: ids } } });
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
    await mkdir(pdfArtifacts, { recursive: true });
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
      new IndependentTeacherGuard(),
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
  it("allows independent teacher generation and preview free, but paywalls downloads", async () => {
    const personalSchool = await db.school.create({data:{name:"Personal workspace",code:"PRODUCTIVITY_TEST_PERSONAL"}});
    const personal = await db.user.create({data:{name:"Independent teacher",email:"personal-productivity@example.test",role:"TEACHER",schoolId:personalSchool.id,isIndependentTeacher:true,
      independentTeacherProfile:{create:{email:"personal-productivity@example.test",phone:"0712345678",teaching_subjects:[{id:"personal-subject-1",grade:10,subject:"Biology"}]}}}});
    const classes = await api("/teacher/productivity/classes",personal);
    expect(classes.status).toBe(200);
    expect((await classes.json())[0].subject).toBe("Biology");
    expect((await api("/teacher/conduct",personal)).status).toBe(403);
    const defaultTimetable={periods:[
      {id:"p1",start_time:"08:00",end_time:"08:40",kind:"LESSON"},
      {id:"p2",start_time:"08:40",end_time:"09:20",kind:"LESSON"},
      {id:"p3",start_time:"09:20",end_time:"09:40",kind:"BREAK"},
      {id:"p4",start_time:"09:40",end_time:"10:20",kind:"LESSON"},
      {id:"p5",start_time:"10:20",end_time:"11:00",kind:"LESSON"},
      {id:"p6",start_time:"11:00",end_time:"11:40",kind:"LESSON"},
      {id:"p7",start_time:"11:40",end_time:"12:20",kind:"LUNCH"}],slots:[]};
    const defaultSave=await api("/teacher/timetable",personal,{term:"Term 1",year:2026,timetable_json:defaultTimetable,revision:null});
    expect(defaultSave.status).toBe(201);
    const savedDefault=await defaultSave.json();expect(savedDefault.timetable_json).toEqual(defaultTimetable);
    expect((await api("/teacher/timetable",personal,{term:"Term 1",year:2026,timetable_json:defaultTimetable,revision:null})).status).toBe(409);
    expect((await (await api("/teacher/timetable?term=Term%201&year=2026",personal)).json()).revision).toBe(0);

    const generated=await api("/teacher/sow/generate",personal,{...period,subject:"Biology",grade_level:10});
    expect(generated.status).toBe(201);
    const personalScheme=(await generated.json()).id;
    expect((await api(`/teacher/sow/${personalScheme}`,personal)).status).toBe(200);
    expect((await api(`/teacher/sow/${personalScheme}/pdf`,personal)).status).toBe(403);
    expect((await api(`/teacher/sow/${personalScheme}/word`,personal)).status).toBe(403);
    ai.generateAssignment.mockResolvedValueOnce({content:{topic:"Cells",outcomes:"Identify a cell",activities:"Observe and discuss",assessment:"Recall questions"}});
    const plan=await api("/teacher/lesson-plan/generate",personal,{scheme_id:personalScheme,week:1});
    expect(plan.status).toBe(201);
    const planId=(await plan.json()).id;
    expect((await api(`/teacher/lesson-plan/${planId}`,personal)).status).toBe(200);
    expect((await api(`/teacher/lesson-plan/${planId}/pdf`,personal)).status).toBe(403);
    const note = await api("/teacher/lesson-note",personal,{assignment_id:"personal-subject-1",topic:"Cells",content_html:"<p>Private lesson</p>"});
    expect(note.status).toBe(201);
    const id=(await note.json()).id;
    expect((await api(`/teacher/lesson-note/${id}/pdf`,personal)).status).toBe(403);
    expect((await api(`/teacher/lesson-note/${id}`,peer,{revision:1,assignment_id:"personal-subject-1",topic:"Forged",content_html:"No"},"PATCH")).status).not.toBe(200);
    expect(await db.teacherAssignment.count({where:{teacher_id:personal.id}})).toBe(0);
    await db.teacher_Subscription.create({data:{teacher_id:personal.id,status:"ACTIVE",start_date:new Date(Date.now()-60000),end_date:new Date(Date.now()+86400000)}});
    const paidPdf=await api(`/teacher/lesson-note/${id}/pdf`,personal);
    expect(paidPdf.status).toBe(200);
    expect(paidPdf.headers.get("content-type")).toContain("application/pdf");
  });
  it("requires teacher authentication and validates generation input", async () => {
    expect((await fetch(base + "/teacher/sow")).status).toBe(401);
    const ready = await fetch(base + "/teacher/productivity/capabilities");
    expect(ready.status).toBe(200);
    expect(await ready.json()).toMatchObject({
      teacherProductivityVersion: 2,
      pdfPaywall: true,
      runtimeCompatible: true,
    });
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
    await mkdir(pdfArtifacts, {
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
      await writeFile(join(pdfArtifacts, `${kind}-sample.pdf`), bytes);
      expect((await api(`/teacher/${kind}/${id}/pdf`, peer)).status).toBe(404);
      expect((await api(`/teacher/${kind}/${id}/pdf`, foreign)).status).toBe(
        404,
      );
    }
  }, 60000);

  it("creates and edits an assigned timetable, rejects overlaps and stale saves", async () => {
    const pair = await db.teacherAssignment.findFirstOrThrow({
      where: { teacher_id: teacher.id },
    });
    const value = {
      periods: [
        { id: "p1", start_time: "08:00", end_time: "08:40", kind: "LESSON" },
        { id: "b1", start_time: "08:40", end_time: "09:00", kind: "BREAK" },
      ],
      slots: [{ day: "Monday", period_id: "p1", assignment_id: pair.id }],
    };
    let res = await api("/teacher/timetable", teacher, {
      ...period,
      timetable_json: value,
      teacher_id: foreign.id,
    });
    expect(res.status).toBe(201);
    const created = await res.json();
    expect(created.teacher_id).toBe(teacher.id);
    res = await api("/teacher/timetable", teacher, {
      ...period,
      timetable_json: value,
      revision: created.revision,
    });
    expect(res.status).toBe(201);
    expect((await res.json()).revision).toBe(1);
    expect(
      (
        await api("/teacher/timetable", teacher, {
          ...period,
          timetable_json: value,
          revision: 0,
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await api("/teacher/timetable", teacher, {
          ...period,
          timetable_json: {
            ...value,
            periods: [
              ...value.periods,
              {
                id: "bad",
                start_time: "08:20",
                end_time: "09:00",
                kind: "LESSON",
              },
            ],
          },
          revision: 1,
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await api("/teacher/timetable", teacher, {
          ...period,
          timetable_json: {
            ...value,
            slots: [
              { day: "Monday", period_id: "p1", assignment_id: randomUUID() },
            ],
          },
          revision: 1,
        })
      ).status,
    ).toBe(400);
    expect(
      await (
        await api("/teacher/timetable?term=Term%201&year=2026", peer)
      ).text(),
    ).toBe("");
  });
  it("edits scheme weeks with revision checks without allowing another teacher to edit", async () => {
    const value = [
      ...scheme.weeks_json,
      { ...scheme.weeks_json[12], week: 14 },
    ];
    const response = await api(
      "/teacher/sow/" + scheme.id,
      teacher,
      { weeks_json: value, revision: scheme.revision },
      "PATCH",
    );
    expect(response.status).toBe(200);
    scheme = await response.json();
    expect(scheme.weeks_json).toHaveLength(14);
    expect(
      (
        await api(
          "/teacher/sow/" + scheme.id,
          peer,
          { weeks_json: value, revision: scheme.revision },
          "PATCH",
        )
      ).status,
    ).toBe(404);
  });
  it("generates a lesson plan from an owned scheme and persists teacher edits", async () => {
    ai.generateAssignment.mockResolvedValueOnce({
      content: {
        topic: "Gas exchange",
        outcomes: "Explain diffusion",
        activities: "Observe model and discuss evidence",
        assessment: "Draw and label an alveolus",
      },
    });
    const r = await api("/teacher/lesson-plan/generate", teacher, {
      scheme_id: scheme.id,
      week: 1,
    });
    expect(r.status).toBe(201);
    const plan = await r.json();
    expect(plan.status).toBe("DRAFT");
    const edit = await api(
      "/teacher/lesson-plan/" + plan.id,
      teacher,
      {
        revision: plan.revision,
        outcomes: "Explain diffusion with an example",
        activities: plan.activities,
        assessment: plan.assessment,
      },
      "PATCH",
    );
    expect(edit.status).toBe(200);
    expect((await edit.json()).outcomes).toContain("with an example");
    expect((await api("/teacher/lesson-plan/" + plan.id, foreign)).status).toBe(
      404,
    );
  });
  it("saves sanitized rich-text notes and blocks cross-owner edits", async () => {
    const pair = await db.teacherAssignment.findFirstOrThrow({
      where: { teacher_id: teacher.id },
    });
    const r = await api("/teacher/lesson-note", teacher, {
      assignment_id: pair.id,
      topic: "Respiration notes",
      content_html:
        '<h2>Gas exchange</h2><p onclick="evil()"><strong>Diffusion</strong></p><script>alert(1)</script><a href="javascript:evil()">bad</a><img src="data:image/png;base64,bad">',
    });
    expect(r.status).toBe(201);
    const note = await r.json();
    expect(note.content_html).toContain("<strong>Diffusion</strong>");
    expect(note.content_html).not.toMatch(
      /script|onclick|javascript|data:image/,
    );
    expect(
      (
        await api(
          "/teacher/lesson-note/" + note.id,
          peer,
          {
            assignment_id: pair.id,
            topic: "Stolen",
            content_html: "<p>x</p>",
            revision: note.revision,
          },
          "PATCH",
        )
      ).status,
    ).toBe(403);
    const pdf = await api("/teacher/lesson-note/" + note.id + "/pdf");
    expect(pdf.status).toBe(200);
    expect(
      Buffer.from(await pdf.arrayBuffer())
        .subarray(0, 5)
        .toString(),
    ).toBe("%PDF-");
  }, 30000);
  it("saves work records and labels HOD review as teacher-reported, clearing it after edits", async () => {
    const pair = await db.teacherAssignment.findFirstOrThrow({
      where: { teacher_id: teacher.id },
    });
    const entries = [
      {
        id: randomUUID(),
        date: "2026-02-02",
        assignment_id: pair.id,
        topic: "Gas exchange experiment",
        checked_by_hod: true,
      },
    ];
    const r = await api("/teacher/records/2", teacher, {
      ...period,
      entries_json: entries,
      hod_review_reported: true,
    });
    expect(r.status).toBe(201);
    let row = await r.json();
    expect(row.hod_review_reported).toBe(false);
    const check = await api(
      "/teacher/records/2/check",
      teacher,
      { ...period, revision: row.revision, reported: true },
      "PATCH",
    );
    expect(check.status).toBe(200);
    row = await check.json();
    expect(row.hod_review_reported).toBe(true);
    const updated = await api("/teacher/records/2", teacher, {
      ...period,
      revision: row.revision,
      entries_json: entries,
    });
    expect(updated.status).toBe(201);
    expect((await updated.json()).hod_review_reported).toBe(false);
    const suggestions = await api(
      "/teacher/records/2/suggestions?start=2026-02-01&end=2026-02-07",
    );
    expect(suggestions.status).toBe(200);
    expect((await suggestions.json())[0]).toMatchObject({
      source: "PLATFORM_SUGGESTION",
    });
  });
  it("creates conduct only for assigned learners and excludes other streams and schools", async () => {
    await db.user.update({
      where: { id: student.id },
      data: { grade: "Grade 10" },
    });
    await db.studentProfile.create({
      data: { userId: student.id, grade: "Grade 10", stream: "1B" },
    });
    const outside = await db.user.create({
      data: {
        name: "Other stream learner",
        role: "STUDENT",
        schoolId: school.id,
        grade: "Grade 10",
        studentProfile: { create: { stream: "1A" } },
      },
    });
    const r = await api("/teacher/conduct", teacher, {
      student_id: student.id,
      date: "2026-02-03",
      incident: "Excellent participation",
      action_taken: "Positive feedback",
    });
    expect(r.status).toBe(201);
    expect(
      (
        await api("/teacher/conduct", teacher, {
          student_id: outside.id,
          date: "2026-02-03",
          incident: "Wrong stream",
          action_taken: "No",
        })
      ).status,
    ).toBe(403);
    const rows = await (await api("/teacher/conduct")).json();
    expect(rows).toHaveLength(1);
    expect(rows[0].student.name).toBe(student.name);
    expect((await api("/teacher/conduct", foreign)).status).toBe(403);
  });
  it("records evidence links without fetching them and compiles actual editable documents", async () => {
    expect(
      (
        await api("/teacher/productivity/evidence", teacher, {
          ...period,
          kind: "TEACHING_AIDS",
          title: "Bad link",
          notes: "x",
          url: "javascript:alert(1)",
        })
      ).status,
    ).toBe(400);
    const r = await api("/teacher/productivity/evidence", teacher, {
      ...period,
      kind: "TEACHING_AIDS",
      title: "Demonstration",
      notes: "Teacher-created lung model",
      url: "https://example.com/my-aid",
    });
    expect(r.status).toBe(201);
    const res = await app.get(TPADService).generate(teacher.id, period);
    const evidence = res.evidence_json as any;
    expect(evidence.checklist).toHaveLength(18);
    expect(
      evidence.checklist.find((e: any) => e.kind === "APPRAISAL").status,
    ).toBe("NOT_RECORDED");
    expect(
      evidence.checklist.find((e: any) => e.kind === "TEACHING_AIDS").status,
    ).toBe("EVIDENCE_REFERENCE_RECORDED");
    expect(
      evidence.documents.some((d: any) => d.title.includes("Lesson plan")),
    ).toBe(true);
    expect(
      evidence.documents.some((d: any) => d.title.includes("conduct")),
    ).toBe(true);
    const pdf = await api("/teacher/tpad/" + res.id + "/pdf");
    expect(pdf.status).toBe(200);
    const bytes = Buffer.from(await pdf.arrayBuffer());
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    await writeFile(join(pdfArtifacts, "compiled-portfolio-sample.pdf"), bytes);
    const assignment = await db.teacherAssignment.findFirstOrThrow({
      where: { teacher_id: teacher.id },
    });
    await db.teacherAssignment.delete({ where: { id: assignment.id } });
    expect((await api("/teacher/tpad/" + res.id)).status).toBe(403);
    const summaries = await (await api("/teacher/tpad")).json();
    expect(summaries.every((row: any) => !row.evidence_json.documents)).toBe(
      true,
    );
    await db.teacherAssignment.create({ data: assignment });
  }, 30000);
  it("exports saved timetable with an active subscription", async () => {
    const r = await api("/teacher/timetable/pdf?term=Term%201&year=2026");
    expect(r.status).toBe(200);
    expect(
      Buffer.from(await r.arrayBuffer())
        .subarray(0, 5)
        .toString(),
    ).toBe("%PDF-");
  });

  it("fills, edits and exports supporting records without fabricating evidence or crossing owners",async()=>{
    const templates=await (await api("/teacher/productivity/evidence/templates",peer)).json();
    expect(templates).toHaveLength(18);
    const value={...period,kind:"MEETINGS",title:"Department meeting minutes",notes:"",applicable:true,document_json:{status:"DRAFT",values:{},rows:[]}};
    const created=await api("/teacher/productivity/evidence",peer,value);
    expect(created.status).toBe(201);const draft=await created.json();
    const workspace=app.get((await import("./editable.service")).TeacherEditableService);
    const summaries=await (await api("/teacher/productivity/evidence?term=Term%201&year=2026",peer)).json();
    expect(summaries.find((r:any)=>r.id===draft.id).document_json).toEqual({status:"DRAFT"});
    expect((await api(`/teacher/productivity/evidence/${draft.id}`,peer)).status).toBe(200);
    expect((await api(`/teacher/productivity/evidence/${draft.id}`,teacher)).status).toBe(404);
    const before=await workspace.portfolio(db,peer.id,peer.schoolId,period);
    expect(before.checklist.find((r:any)=>r.kind==="MEETINGS")?.status).toBe("DRAFT_IN_WORKSPACE");
    expect(before.documents.some((d:any)=>d.title.includes("Department meeting"))).toBe(false);
    expect((await api(`/teacher/productivity/evidence/${draft.id}/pdf`,peer)).status).toBe(400);
    const prepared={...value,revision:draft.revision,document_json:{status:"PREPARED",confirmed:true,values:{date:"2026-03-04",meeting:"Science department",chair:"Chair",attendees:"Teacher A, Teacher B",agenda:"Review practical safety"},rows:[["Prepare safety checklist","Teacher A","2026-03-10","Agreed"]]}};
    expect((await api(`/teacher/productivity/evidence/${draft.id}`,teacher,prepared,"PATCH")).status).toBe(404);
    const saved=await api(`/teacher/productivity/evidence/${draft.id}`,peer,prepared,"PATCH");expect(saved.status).toBe(200);
    expect((await api(`/teacher/productivity/evidence/${draft.id}`,peer,prepared,"PATCH")).status).toBe(409);
    const after=await workspace.portfolio(db,peer.id,peer.schoolId,period);
    expect(after.checklist.find((r:any)=>r.kind==="MEETINGS")?.status).toBe("TEACHER_PREPARED_RECORD");
    expect(after.documents.some((d:any)=>d.lines.some((l:string)=>l.includes("Review practical safety")))).toBe(true);
    expect((await api(`/teacher/productivity/evidence/${draft.id}/pdf`,teacher)).status).toBe(404);
    await db.teacher_Subscription.update({where:{teacher_id:peer.id},data:{end_date:new Date(Date.now()-1000)}});
    expect((await api(`/teacher/productivity/evidence/${draft.id}/pdf`,peer)).status).toBe(403);
    await db.teacher_Subscription.update({where:{teacher_id:peer.id},data:{end_date:new Date(Date.now()+86400000)}});
    const pdf=await api(`/teacher/productivity/evidence/${draft.id}/pdf`,peer);expect(pdf.status).toBe(200);
    const bytes=Buffer.from(await pdf.arrayBuffer());expect(bytes.subarray(0,5).toString()).toBe("%PDF-");
    await writeFile(join(pdfArtifacts,"meeting-minutes-sample.pdf"),bytes);
  },30000);
  it("lets an unassigned teacher save empty lesson times without granting class access",async()=>{
    const empty={periods:[{id:"p1",start_time:"08:00",end_time:"08:40",kind:"LESSON"}],slots:[]};
    const saved=await api("/teacher/timetable",peer,{term:"Term 1",year:2027,revision:null,timetable_json:empty});
    expect(saved.status).toBe(201);const row=await saved.json();
    const assigned=await db.teacherAssignment.findFirstOrThrow({where:{teacher_id:teacher.id}});
    expect((await api("/teacher/timetable",peer,{term:"Term 1",year:2027,revision:row.revision,timetable_json:{...empty,slots:[{day:"Monday",period_id:"p1",assignment_id:assigned.id}]}})).status).toBe(403);
    expect((await (await api("/teacher/timetable?term=Term%201&year=2027",peer)).json()).timetable_json.slots).toEqual([]);
  });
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

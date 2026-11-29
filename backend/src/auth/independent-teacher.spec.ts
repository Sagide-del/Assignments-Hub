import "reflect-metadata";
import { PrismaClient } from "@prisma/client";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { randomUUID } from "crypto";
import { AuthService } from "./auth.service";
import { IndependentTeacherRegistrationService } from "./independent-teacher-registration.service";
import { TeacherProductivityAccess } from "../teacher/productivity-access.service";
import { TeacherEditableService } from "../teacher/editable.service";
import { IndependentTeacherGuard } from "../common/guards/independent-teacher.guard";
import { IndependentGenerationGuard } from "../teacher/independent-generation.guard";
import { validate } from "class-validator";
import { plainToInstance } from "class-transformer";
import { RegisterIndependentTeacherDto } from "./dto/register-independent-teacher.dto";
const context = (user: any, path: string) =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ user, originalUrl: path }) }),
  }) as any;
describe("Independent teacher boundary", () => {
  const guard = new IndependentTeacherGuard();
  it.each([
    "/teacher/students",
    "/teacher/classes",
    "/sba/school/1",
    "/schools/1",
    "/teacher/conduct",
    "/users",
    "/teacher/assignments",
  ])("blocks school operations %s", (path) =>
    expect(() =>
      guard.canActivate(
        context({ isIndependentTeacher: true }, "/api/v1" + path),
      ),
    ).toThrow(),
  );
  it.each([
    "/teacher/productivity/classes",
    "/teacher/lesson-note",
    "/teacher/records/1",
    "/teacher/subscription/initiate",
    "/auth/me",
  ])("retains owner checks for personal operations %s", (path) =>
    expect(
      guard.canActivate(
        context({ isIndependentTeacher: true }, "/api/v1" + path),
      ),
    ).toBe(true),
  );
  it("preserves school-linked permissions", () =>
    expect(guard.canActivate(context({}, "/teacher/students"))).toBe(true));
  it("paywalls personal AI generation without changing school teachers", async () => {
    const paywall = { canActivate: jest.fn().mockResolvedValue(true) },
      guard = new IndependentGenerationGuard(paywall as any);
    expect(
      await guard.canActivate(context({ isIndependentTeacher: true }, "")),
    ).toBe(true);
    expect(paywall.canActivate).toHaveBeenCalledTimes(1);
    expect(await guard.canActivate(context({}, ""))).toBe(true);
    expect(paywall.canActivate).toHaveBeenCalledTimes(1);
  });
  it("validates grade, phone and password", async () => {
    const dto = plainToInstance(RegisterIndependentTeacherDto, {
      name: "Teacher",
      email: "test@example.test",
      phone: "invalid",
      password: "short",
      teaching_subjects: [{ grade: 13, subject: "Math" }],
    });
    expect((await validate(dto)).length).toBeGreaterThanOrEqual(3);
  });
});
const integration = process.env.TEACHER_SUBSCRIPTION_TEST_DATABASE_URL
  ? describe
  : describe.skip;
integration("Personal teacher PostgreSQL isolation", () => {
  let db: PrismaClient,
    registration: IndependentTeacherRegistrationService,
    auth: AuthService,
    access: TeacherProductivityAccess;
  const sms={sendAndLog:jest.fn().mockResolvedValue(undefined)};
  const tag = randomUUID();
  const users: any[] = [];
  const dto = (suffix: string) => ({
    name: "Personal Teacher",
    email: `teacher-${tag}-${suffix}@example.test`,
    phone: "0712345678",
    password: "Test-only-password-123!",
    school_name: "Demo Academy",
    teaching_subjects: [{ grade: 10, subject: "IndependentTestBiology" }],
  });
  beforeAll(async () => {
    const url = new URL(process.env.TEACHER_SUBSCRIPTION_TEST_DATABASE_URL!);
    if (
      url.hostname !== "127.0.0.1" ||
      url.pathname !== "/teacher_subscription_test"
    )
      throw Error("Disposable teacher DB required");
    db = new PrismaClient({ datasources: { db: { url: url.toString() } } });
    await db.curriculumTaxonomy.create({
      data: {
        id: tag,
        level: "Senior",
        pathway: "STEM",
        track: "Pure Sciences",
        grade: 10,
        subject: "IndependentTestBiology",
        topics: ["Cells"],
      },
    });
    registration = new IndependentTeacherRegistrationService(db as any);
    access = new TeacherProductivityAccess(db as any);
    auth = new AuthService(
      db as any,
      new JwtService({ secret: "test-only" }),
      { record: jest.fn() } as any,
      new ConfigService(),
      sms as any,
    );
  });
  afterAll(async () => {
    const profiles = await db.independentTeacherProfile.findMany({
      where: { email: { startsWith: `teacher-${tag}` } },
      include: { teacher: true },
    });
    const ids = profiles.map((p) => p.teacher_id),
      schools = profiles.map((p) => p.teacher.schoolId);
    await db.lesson_Note.deleteMany({ where: { teacher_id: { in: ids } } });
    await db.school.deleteMany({ where: { id: { in: schools } } });
    await db.curriculumTaxonomy.deleteMany({ where: { id: tag } });
    await db.$disconnect();
  });
  it("creates separate tenants without school stream assignments or automatic subscriptions", async () => {
    for (const suffix of ["a", "b"]) {
      expect((await registration.register(dto(suffix))).requiresPayment).toBe(
        false,
      );
      const user = await db.user.findFirstOrThrow({
        where: { email: dto(suffix).email },
      });
      users.push(user);
      expect(user.isIndependentTeacher).toBe(true);
      expect(user.role).toBe("TEACHER");
      expect(
        await db.teacherAssignment.count({ where: { teacher_id: user.id } }),
      ).toBe(0);
      expect(
        await db.teacher_Subscription.count({ where: { teacher_id: user.id } }),
      ).toBe(0);
    }
    expect(users[0].schoolId).not.toBe(users[1].schoolId);
  });
  it("supports unified login without school code and preserves account type on refresh", async () => {
    const pair = await auth.loginUnified({
      identifier: dto("a").email,
      password: dto("a").password,
    });
    expect(pair.user.isIndependentTeacher).toBe(true);
    expect(pair.user.role).toBe("TEACHER");
    expect(
      (await auth.refresh(pair.refreshToken)).user.isIndependentTeacher,
    ).toBe(true);
    await expect(
      auth.loginUnified({ identifier: dto("a").email, password: "wrong" }),
    ).rejects.toThrow();
  });
  it("recovers the personal teacher password using a mocked SMS and revokes old refresh tokens", async()=>{
    const old=await auth.loginUnified({identifier:dto("a").email,password:dto("a").password});
    await auth.requestIndependentPasswordRecovery(dto("a").email);
    const payload=sms.sendAndLog.mock.calls[0][0];
    expect(payload.recipients[0].phone).toBe(dto("a").phone);
    const code=/code: (\d{6})/.exec(payload.message)![1];
    await auth.confirmIndependentPasswordRecovery({identifier:dto("a").email,code,password:"Changed-test-password-123!"});
    await expect(auth.refresh(old.refreshToken)).rejects.toThrow();
    expect((await auth.loginUnified({identifier:dto("a").email,password:"Changed-test-password-123!"})).user.isIndependentTeacher).toBe(true);
    const result=await auth.requestIndependentPasswordRecovery("missing@example.test");
    expect(result.message).toContain("If an eligible account");
    expect(sms.sendAndLog).toHaveBeenCalledTimes(1);
  });
  it("rejects duplicates and curriculum mismatches", async () => {
    await expect(registration.register(dto("a"))).rejects.toThrow(
      "already uses",
    );
    await expect(
      registration.register({
        ...dto("invalid"),
        teaching_subjects: [{ grade: 8, subject: "IndependentTestBiology" }],
      }),
    ).rejects.toThrow("curriculum");
  });
  it("supports private lesson notes but no learner conduct", async () => {
    expect((await access.teacher(users[0].id)).school.name).toBe("Demo Academy (teacher-provided)");
    const pairs = await access.classes(users[0].id);
    expect(pairs[0].stream.grade).toBe("Grade 10");
    const docs = new TeacherEditableService(
      db as any,
      access,
      {} as any,
      {} as any,
    );
    const row = await docs.saveNote(users[0].id, {
      assignment_id: pairs[0].id,
      topic: "Cells",
      content_html: "<p>A cell lesson</p>",
    });
    expect((await docs.list(users[0].id, "notes")).length).toBe(1);
    expect((await docs.list(users[1].id, "notes")).length).toBe(0);
    await expect(
      docs.owned(db.lesson_Note, row.id, users[1].id),
    ).rejects.toThrow("not found");
    expect(await docs.list(users[0].id, "conduct")).toEqual([]);
  });
});

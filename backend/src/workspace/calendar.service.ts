import { BadRequestException, Body, ConflictException, Controller, Delete, Get, Header, Injectable, NotFoundException, Param, ParseIntPipe, Patch, Post } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { Transform } from "class-transformer";
import { IsIn, IsInt, IsOptional, IsString, Matches, MaxLength, Min, MinLength } from "class-validator";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { PrismaService } from "../prisma/prisma.service";
import { StudentScopeService } from "../student/student-scope.service";
import { openToLearner } from "../teacher-scope/scope";
import { periodWindow } from "./publication-schedule";
import { schoolPeriods } from "./school-periods";

export class AcademicPeriodDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value)) @IsString() @MinLength(3) @MaxLength(80) name!: string;
  @IsIn(["TERM", "HOLIDAY", "EXAM"]) kind!: "TERM" | "HOLIDAY" | "EXAM";
  @Matches(/^20\d\d-\d\d-\d\d$/) starts_on!: string;
  @Matches(/^20\d\d-\d\d-\d\d$/) ends_on!: string;
  /** For a school: the platform period these dates stand in for. */
  @IsOptional() @IsInt() @Min(1) replaces_id?: number;
}
const day = (d: Date) => d.toISOString().slice(0, 10);

type Period = { id: number; name: string; kind: string; starts_on: Date; ends_on: Date; school_id: number | null; replaces_id: number | null };
const show = (p: Period) => ({ id: p.id, name: p.name, kind: p.kind, starts_on: day(p.starts_on), ends_on: day(p.ends_on), own: p.school_id !== null, replaces_id: p.replaces_id });
/** Examinations happen inside a term. Terms and holidays never overlap each other. */
const group = (kind: string) => (kind === "EXAM" ? ["EXAM"] : ["TERM", "HOLIDAY"]);

/** Terms, holidays and examination periods, exactly as an administrator enters them. A school may give its own dates. */
@Injectable()
export class AcademicCalendarService {
  constructor(private readonly db: PrismaService, private readonly students: StudentScopeService) {}

  /** The platform calendar, or the calendar one school follows. */
  async list(schoolId: number | null = null) {
    return (await schoolPeriods(this.db, schoolId)).map(show);
  }

  /** Changing a period also moves the publications that follow its dates. */
  async save(dto: AcademicPeriodDto, actor: AuthenticatedUser, id?: number, school_id: number | null = null) {
    const starts_on = new Date(`${dto.starts_on}T00:00:00Z`), ends_on = new Date(`${dto.ends_on}T00:00:00Z`);
    if ([starts_on, ends_on].some((d, i) => Number.isNaN(d.getTime()) || day(d) !== [dto.starts_on, dto.ends_on][i])) throw new BadRequestException("Enter real calendar dates.");
    if (ends_on < starts_on) throw new BadRequestException("The last day must not be before the first day.");
    await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('academic-calendar'))`;
      const old = id ? await tx.academicPeriod.findFirst({ where: { id, school_id } }) : null;
      if (id && !old) throw new NotFoundException("Period not found.");
      const now = await schoolPeriods(tx, school_id), replaces_id = old ? old.replaces_id : dto.replaces_id ?? null;
      const replaced = replaces_id && !old ? now.find((p) => p.id === replaces_id && p.school_id === null) : null;
      if (replaces_id && !old && (!school_id || replaced?.kind !== dto.kind)) throw new BadRequestException("Choose a platform period of the same kind that your school still follows.");
      const other = now.find((p) => p.id !== id && p.id !== replaces_id && group(dto.kind).includes(p.kind) && p.starts_on <= ends_on && p.ends_on >= starts_on);
      if (other) throw new ConflictException(`These dates overlap ${other.name}.`);
      const data = { name: dto.name, kind: dto.kind, starts_on, ends_on };
      if (!old) return void (await tx.academicPeriod.create({ data: { ...data, school_id, replaces_id, created_by: actor.id } }));
      if (old.replaces_id && old.kind !== dto.kind) throw new BadRequestException("Dates that replace a platform period keep its kind.");
      await tx.academicPeriod.update({ where: { id }, data });
      const was = periodWindow(old), next = periodWindow(data);
      const whole: Prisma.PersonalResourcePublicationWhereInput = { period_id: id, publish_at: was.start, expires_at: was.end };
      await tx.personalResourcePublication.updateMany({ where: whole, data: { publish_at: next.start, expires_at: next.end } });
    });
    return this.list(school_id);
  }

  async remove(id: number, school_id: number | null = null) {
    const row = await this.db.academicPeriod.findFirst({ where: { id, school_id }, select: { id: true } });
    if (!row) throw new NotFoundException("Period not found.");
    if (await this.db.personalResourcePublication.count({ where: { period_id: id } })) throw new ConflictException("Publications use this period. Remove them first.");
    if (!school_id && (await this.db.academicPeriod.count({ where: { replaces_id: id } }))) throw new ConflictException("A school has its own dates for this period.");
    await this.db.academicPeriod.delete({ where: { id } });
    return this.list(school_id);
  }

  /** Dates that matter to one account: its school's periods, and when assignments are due. */
  async mine(actor: AuthenticatedUser) {
    const periods = await this.list(actor.schoolId ?? null), from = new Date(Date.now() - 86_400_000);
    if (actor.role === Role.TEACHER_TRAINEE || !actor.schoolId || actor.isIndependentTrial) return { periods, deadlines: [] };
    const select = { id: true, title: true, subject: true, grade: true, dueDate: true, rawJson: true } as const;
    const where: Prisma.AssignmentWhereInput = { schoolId: actor.schoolId, dueDate: { gte: from } };
    const page = { orderBy: [{ dueDate: "asc" as const }, { id: "asc" as const }], take: 50 };
    let rows;
    if (actor.role === Role.STUDENT) {
      const [scope, own] = await Promise.all([this.students.getStudentScope(actor.id, actor.schoolId), this.db.studentProfile.findUnique({ where: { userId: actor.id }, select: { className: true, stream: true } })]);
      const found = await this.db.assignment.findMany({
        where: { ...where, grade: `Grade ${scope.grade}`, isPublished: true, AND: [
          openToLearner(actor.id), { OR: [{ publishDate: null }, { publishDate: { lte: new Date() } }] },
          { OR: [{ targetClass: null }, ...(own?.className ? [{ targetClass: own.className }] : [])] }, { OR: [{ targetStream: null }, ...(own?.stream ? [{ targetStream: own.stream }] : [])] },
          { submissions: { none: { studentId: actor.id, status: { not: "DRAFT" } } } },
        ] }, select, ...page,
      });
      rows = (await this.students.filterAssignments(scope, found)).filter((a) => !a.rawJson?.cms_mastery || a.rawJson.cms_student_id === actor.id);
    } else rows = await this.db.assignment.findMany({ where: { ...where, ...(actor.role === Role.TEACHER ? { createdById: actor.id } : {}) }, select, ...page });
    return { periods, deadlines: rows.map((a) => ({ id: a.id as number, title: a.title as string, subject: a.subject as string, grade: a.grade as string, due: (a.dueDate as Date).toISOString() })) };
  }

  /** What will be published in the next 90 days, for the platform team. */
  async upcoming() {
    const rows = await this.db.personalResourcePublication.findMany({
      where: { publish_at: { gt: new Date(), lt: new Date(Date.now() + 90 * 86_400_000) } }, orderBy: [{ publish_at: "asc" }, { id: "asc" }], take: 200,
      select: { publish_at: true, profile: true, component: true, resource: { select: { id: true, title: true, level: true, subject: true } } },
    });
    return rows.map(({ resource, ...p }) => ({ ...resource, ...p }));
  }
}

@Controller("platform/academic-calendar")
@Roles(Role.PLATFORM_ADMIN)
export class PlatformCalendarController {
  constructor(private readonly calendar: AcademicCalendarService) {}
  @Get() list() { return this.calendar.list(); }
  @Get("upcoming") upcoming() { return this.calendar.upcoming(); }
  @Post() add(@Body() dto: AcademicPeriodDto, @CurrentUser() actor: AuthenticatedUser) { return this.calendar.save(dto, actor); }
  @Patch(":id") change(@Param("id", ParseIntPipe) id: number, @Body() dto: AcademicPeriodDto, @CurrentUser() actor: AuthenticatedUser) { return this.calendar.save(dto, actor, id); }
  @Delete(":id") remove(@Param("id", ParseIntPipe) id: number) { return this.calendar.remove(id); }
}
@Controller("workspace/academic-calendar")
export class WorkspaceCalendarController {
  constructor(private readonly calendar: AcademicCalendarService) {}
  @Get() @Roles(Role.SCHOOL_ADMIN, Role.TEACHER, Role.STUDENT, Role.TEACHER_TRAINEE) list(@CurrentUser() actor: AuthenticatedUser) { return this.calendar.list(actor.schoolId ?? null); }
  @Get("mine") @Roles(Role.SCHOOL_ADMIN, Role.TEACHER, Role.STUDENT, Role.TEACHER_TRAINEE) @Header("Cache-Control", "private, no-store") mine(@CurrentUser() actor: AuthenticatedUser) { return this.calendar.mine(actor); }
}
/** A school's own dates. The school always comes from the account, never from the request. */
@Controller("school/academic-calendar")
@Roles(Role.SCHOOL_ADMIN)
export class SchoolCalendarController {
  constructor(private readonly calendar: AcademicCalendarService) {}
  @Post() add(@Body() dto: AcademicPeriodDto, @CurrentUser() actor: AuthenticatedUser) { return this.calendar.save(dto, actor, undefined, actor.schoolId); }
  @Patch(":id") change(@Param("id", ParseIntPipe) id: number, @Body() dto: AcademicPeriodDto, @CurrentUser() actor: AuthenticatedUser) { return this.calendar.save(dto, actor, id, actor.schoolId); }
  @Delete(":id") remove(@Param("id", ParseIntPipe) id: number, @CurrentUser() actor: AuthenticatedUser) { return this.calendar.remove(id, actor.schoolId); }
}

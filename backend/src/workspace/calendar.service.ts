import { BadRequestException, Body, ConflictException, Controller, Delete, Get, Injectable, NotFoundException, Param, ParseIntPipe, Patch, Post } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { Transform } from "class-transformer";
import { IsIn, IsString, Matches, MaxLength, MinLength } from "class-validator";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { PrismaService } from "../prisma/prisma.service";
import { periodWindow } from "./publication-schedule";

export class AcademicPeriodDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value)) @IsString() @MinLength(3) @MaxLength(80) name!: string;
  @IsIn(["TERM", "HOLIDAY"]) kind!: "TERM" | "HOLIDAY";
  @Matches(/^20\d\d-\d\d-\d\d$/) starts_on!: string;
  @Matches(/^20\d\d-\d\d-\d\d$/) ends_on!: string;
}
const day = (d: Date) => d.toISOString().slice(0, 10);

/** School terms and holidays, exactly as an administrator enters them. */
@Injectable()
export class AcademicCalendarService {
  constructor(private readonly db: PrismaService) {}

  async list() {
    return (await this.db.academicPeriod.findMany({ orderBy: { starts_on: "asc" } })).map((p) => ({ id: p.id, name: p.name, kind: p.kind, starts_on: day(p.starts_on), ends_on: day(p.ends_on) }));
  }

  /** Changing a period also moves the publications that follow its dates. */
  async save(dto: AcademicPeriodDto, actor: AuthenticatedUser, id?: number) {
    const starts_on = new Date(`${dto.starts_on}T00:00:00Z`), ends_on = new Date(`${dto.ends_on}T00:00:00Z`);
    if ([starts_on, ends_on].some((d, i) => Number.isNaN(d.getTime()) || day(d) !== [dto.starts_on, dto.ends_on][i])) throw new BadRequestException("Enter real calendar dates.");
    if (ends_on < starts_on) throw new BadRequestException("The last day must not be before the first day.");
    await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('academic-calendar'))`;
      const old = id ? await tx.academicPeriod.findUnique({ where: { id } }) : null;
      if (id && !old) throw new NotFoundException("Period not found.");
      const other = await tx.academicPeriod.findFirst({ where: { starts_on: { lte: ends_on }, ends_on: { gte: starts_on }, ...(id ? { NOT: { id } } : {}) } });
      if (other) throw new ConflictException(`These dates overlap ${other.name}.`);
      const data = { name: dto.name, kind: dto.kind, starts_on, ends_on };
      if (!old) return void (await tx.academicPeriod.create({ data: { ...data, created_by: actor.id } }));
      await tx.academicPeriod.update({ where: { id }, data });
      const was = periodWindow(old), now = periodWindow(data);
      const whole: Prisma.PersonalResourcePublicationWhereInput = { period_id: id, publish_at: was.start, expires_at: was.end };
      await tx.personalResourcePublication.updateMany({ where: whole, data: { publish_at: now.start, expires_at: now.end } });
    });
    return this.list();
  }

  async remove(id: number) {
    if (await this.db.personalResourcePublication.count({ where: { period_id: id } })) throw new ConflictException("Publications use this period. Remove them first.");
    const { count } = await this.db.academicPeriod.deleteMany({ where: { id } });
    if (!count) throw new NotFoundException("Period not found.");
    return this.list();
  }
}

@Controller("platform/academic-calendar")
@Roles(Role.PLATFORM_ADMIN)
export class PlatformCalendarController {
  constructor(private readonly calendar: AcademicCalendarService) {}
  @Get() list() { return this.calendar.list(); }
  @Post() add(@Body() dto: AcademicPeriodDto, @CurrentUser() actor: AuthenticatedUser) { return this.calendar.save(dto, actor); }
  @Patch(":id") change(@Param("id", ParseIntPipe) id: number, @Body() dto: AcademicPeriodDto, @CurrentUser() actor: AuthenticatedUser) { return this.calendar.save(dto, actor, id); }
  @Delete(":id") remove(@Param("id", ParseIntPipe) id: number) { return this.calendar.remove(id); }
}
@Controller("workspace/academic-calendar")
export class WorkspaceCalendarController {
  constructor(private readonly calendar: AcademicCalendarService) {}
  @Get() @Roles(Role.SCHOOL_ADMIN, Role.TEACHER, Role.STUDENT, Role.TEACHER_TRAINEE) list() { return this.calendar.list(); }
}

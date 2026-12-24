import { BadRequestException, Body, Controller, Get, Header, Injectable, Put, Query } from "@nestjs/common";
import { Role } from "@prisma/client";
import { ArrayMaxSize, IsArray, IsIn, IsNotEmpty, IsString, Matches, MaxLength } from "class-validator";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { CurriculumGroundingService, levelCode } from "../curriculum-registry/grounding.service";
import { PrismaService } from "../prisma/prisma.service";
import { subjectKey } from "../student/student-scope.policy";
import { TeacherProductivityAccess } from "../teacher/productivity-access.service";

export const PRACTICE_LEVELS = ["PP1", "PP2", "G1", "G2", "G3", "G4", "G5", "G6"] as const;
class ExploreDto {
  @IsString() @Matches(/^(PP[12]|G([1-9]|1[0-2])|DTE)$/) level!: string;
  @IsString() @IsNotEmpty() @MaxLength(300) subject!: string;
}
export class TraineeChoicesDto {
  @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) @MaxLength(300, { each: true }) learning_areas!: string[];
  @IsArray() @ArrayMaxSize(8) @IsIn(PRACTICE_LEVELS, { each: true }) practice_levels!: string[];
  @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @MaxLength(300, { each: true }) practice_subjects!: string[];
}

/** Confirmed curriculum for teachers and trainees to browse. It holds no learner information. */
@Injectable()
export class CurriculumExplorerService {
  constructor(private readonly db: PrismaService, private readonly curriculum: CurriculumGroundingService, private readonly teachers: TeacherProductivityAccess) {}

  /** The person's own subjects first, then every other subject with confirmed outcomes. */
  async subjects(actor: AuthenticatedUser) {
    const open = await this.curriculum.approvedSubjects(), ready = (level: string, subject: string) => open.some((o) => o.level === level && (level === "DTE" ? o.subject === subject : subjectKey(o.subject) === subjectKey(subject)));
    let chosen: { level: string; subject: string; use?: "COURSE" | "PRACTICE" }[] = [];
    if (actor.role === Role.TEACHER) {
      const classes = await this.teachers.classes(actor.id).catch(() => []);
      chosen = classes.flatMap((c) => { const level = levelCode(c.stream.grade); return level ? [{ level, subject: c.subject }] : []; });
    } else {
      const t = await this.db.teacherTraineeProfile.findUniqueOrThrow({ where: { user_id: actor.id } }), offered = await this.curriculum.courses([...t.practice_levels]);
      chosen = [
        ...t.learning_areas.map((subject) => ({ level: "DTE", subject, use: "COURSE" as const })),
        ...offered.filter((o) => t.practice_subjects.includes(o.subject)).map((o) => ({ ...o, use: "PRACTICE" as const })),
      ];
    }
    const mine = [...new Map(chosen.map((c) => [`${c.level}|${subjectKey(c.subject)}|${c.level === "DTE" ? c.subject : ""}`, { ...c, ready: ready(c.level, c.subject) }])).values()];
    return { mine, others: open.filter((o) => !mine.some((m) => m.level === o.level && (o.level === "DTE" ? m.subject === o.subject : subjectKey(m.subject) === subjectKey(o.subject)))) };
  }

  browse(q: ExploreDto) { return this.curriculum.browse(q.level, q.subject); }

  /** What a trainee may choose: every diploma learning area, and the subjects of the classes they practise in. */
  async choices(actor: AuthenticatedUser) {
    const [t, areas, offered] = await Promise.all([this.db.teacherTraineeProfile.findUniqueOrThrow({ where: { user_id: actor.id } }), this.curriculum.courses(["DTE"]), this.curriculum.courses([...PRACTICE_LEVELS])]);
    return {
      learning_areas: areas.map((a) => a.subject), practice_levels: PRACTICE_LEVELS, practice_subjects: offered,
      chosen: { learning_areas: t.learning_areas, practice_levels: t.practice_levels, practice_subjects: t.practice_subjects },
    };
  }

  async choose(dto: TraineeChoicesDto, actor: AuthenticatedUser) {
    const { learning_areas, practice_subjects } = await this.choices(actor);
    const areas = [...new Set(dto.learning_areas)], subjects = [...new Set(dto.practice_subjects)];
    if (areas.some((a) => !learning_areas.includes(a)) || subjects.some((s) => !practice_subjects.some((o) => o.subject === s)))
      throw new BadRequestException("Choose from the listed learning areas and subjects.");
    const chosen = { learning_areas: areas, practice_levels: [...new Set(dto.practice_levels)], practice_subjects: subjects };
    await this.db.teacherTraineeProfile.update({ where: { user_id: actor.id }, data: chosen });
    return chosen;
  }
}

@Controller()
export class CurriculumExplorerController {
  constructor(private readonly explorer: CurriculumExplorerService) {}
  @Get("workspace/curriculum") @Roles(Role.TEACHER, Role.TEACHER_TRAINEE) @Header("Cache-Control", "private, no-store")
  subjects(@CurrentUser() actor: AuthenticatedUser) { return this.explorer.subjects(actor); }
  @Get("workspace/curriculum/subject") @Roles(Role.TEACHER, Role.TEACHER_TRAINEE) @Header("Cache-Control", "private, no-store")
  browse(@Query() q: ExploreDto) { return this.explorer.browse(q); }
  @Get("trainee/choices") @Roles(Role.TEACHER_TRAINEE) @Header("Cache-Control", "private, no-store")
  choices(@CurrentUser() actor: AuthenticatedUser) { return this.explorer.choices(actor); }
  @Put("trainee/choices") @Roles(Role.TEACHER_TRAINEE)
  choose(@Body() dto: TraineeChoicesDto, @CurrentUser() actor: AuthenticatedUser) { return this.explorer.choose(dto, actor); }
}

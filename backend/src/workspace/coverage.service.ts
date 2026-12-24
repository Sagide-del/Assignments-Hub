import { teachingGrade } from "../common/utils/teaching-grade";
import { Controller, Get, Header, Injectable, NotFoundException, Query } from "@nestjs/common";
import { Role } from "@prisma/client";
import { Type } from "class-transformer";
import { IsInt, IsString, Max, MaxLength, Min } from "class-validator";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { CurriculumGroundingService, GeneratedKind, levelCode } from "../curriculum-registry/grounding.service";
import { PrismaService } from "../prisma/prisma.service";
import { subjectKey } from "../student/student-scope.policy";
import { TeacherProductivityAccess } from "../teacher/productivity-access.service";
import { LearningProgressService, SubStrandProgress } from "./learning.service";

export type Teaching = "NOT_TAUGHT" | "PARTIAL" | "TAUGHT" | "RETEACH";
export interface RecordEntry { date: string; assignment_id: string; outcomes?: { id: string; status: "PLANNED" | "PARTIAL" | "TAUGHT" | "RETEACH" }[] }
/** The latest thing the teacher recorded about each outcome. A plan is not teaching. */
export function teachingRecord(entries: RecordEntry[]) {
  const taught = new Map<string, { teaching: Teaching; date: string }>(), planned = new Set<string>();
  for (const e of [...entries].sort((a, b) => a.date.localeCompare(b.date)))
    for (const o of e.outcomes ?? []) o.status === "PLANNED" ? planned.add(o.id) : taught.set(o.id, { teaching: o.status, date: e.date });
  return { taught, planned };
}

class CoverageDto {
  @IsString() @MaxLength(80) class_id!: string;
  @Type(() => Number) @IsInt() @Min(2020) @Max(2100) year!: number;
}

/** How much of the confirmed curriculum one class has been taught. What learners have mastered is shown beside it, never mixed in. */
@Injectable()
export class CoverageService {
  constructor(private readonly db: PrismaService, private readonly curriculum: CurriculumGroundingService, private readonly teachers: TeacherProductivityAccess, private readonly learning: LearningProgressService) {}

  async forClass(actor: AuthenticatedUser, q: CoverageDto) {
    const pair = (await this.teachers.classes(actor.id)).find((c) => c.id === q.class_id);
    if (!pair) throw new NotFoundException("Choose one of your classes.");
    const { grade, name: stream } = pair.stream, level = levelCode(grade) ?? "", own = { teacher_id: actor.id, school_id: actor.schoolId, year: q.year };
    const found = await this.curriculum.browse(level, pair.subject);
    const base = { subject: pair.subject, grade, stream: actor.isIndependentTeacher ? null : stream, year: q.year, version: found.version };
    if (!found.sub_strands.length) return { ...base, summary: null, sub_strands: [] };
    const taughtHere = { subject: pair.subject, grade_level: teachingGrade(grade) };
    const [records, plans, schemes, documents, questions, mastery] = await Promise.all([
      this.db.records_Of_Work.findMany({ where: own, select: { entries_json: true }, orderBy: [{ week: "asc" }, { id: "asc" }] }),
      this.db.lesson_Plan.findMany({ where: { ...own, ...taughtHere }, select: { id: true } }),
      this.db.scheme_of_Work.findMany({ where: { ...own, ...taughtHere }, select: { id: true } }),
      // Plans the teacher wrote in their own documents.
      this.db.personalResource.findMany({ where: { owner_id: actor.id, review_status: null, type_code: { in: ["LESSON_PLANS", "SCHEMES_OF_WORK"] }, created_at: { gte: new Date(Date.UTC(q.year, 0, 1)), lt: new Date(Date.UTC(q.year + 1, 0, 1)) } }, select: { id: true } }),
      this.db.question.findMany({
        where: { assignment: {
          schoolId: actor.schoolId, createdById: actor.id, isPublished: true, grade, subject: { equals: pair.subject, mode: "insensitive" }, OR: [{ targetStream: null }, { targetStream: stream }],
          createdAt: { gte: new Date(Date.UTC(q.year, 0, 1)), lt: new Date(Date.UTC(q.year + 1, 0, 1)) }, AND: [{ OR: [{ setting: { is: null } }, { setting: { is: { individual: false } } }] }],
        } }, select: { id: true }, take: 5000,
      }),
      actor.isIndependentTeacher ? ([] as SubStrandProgress[]) : this.learning.progress({
        assignment: { schoolId: actor.schoolId, subject: { equals: pair.subject, mode: "insensitive" } }, createdAt: { gte: new Date(Date.UTC(q.year, 0, 1)), lt: new Date(Date.UTC(q.year + 1, 0, 1)) },
        student: { is: { schoolId: actor.schoolId, role: Role.STUDENT, grade, studentProfile: { is: { stream } } } },
      }),
    ]);
    const { taught, planned } = teachingRecord(records.flatMap((r) => r.entries_json as unknown as RecordEntry[]).filter((e) => e.assignment_id === pair.id));
    const ids = async (kind: GeneratedKind, rows: { id: string | number }[]) => [...(await this.curriculum.traces(kind, rows.map((r) => String(r.id)))).values()].flatMap((t) => t.outcomes.map((o) => o.id));
    for (const id of [...(await ids("lesson_plan", plans)), ...(await ids("scheme", schemes)), ...(await ids("document", documents))]) planned.add(id);
    const assessed = new Set(await ids("assignment_question", questions));
    const sub_strands = found.sub_strands.map((s) => {
      const outcomes = s.ids.map((id, i) => ({ id, text: s.outcomes[i], teaching: taught.get(id)?.teaching ?? ("NOT_TAUGHT" as Teaching), date: taught.get(id)?.date ?? null, planned: planned.has(id), assessed: assessed.has(id) }));
      const m = mastery.find((x) => x.level === level && subjectKey(x.subject) === subjectKey(found.subject) && x.strand === s.strand && x.sub_strand === s.sub_strand);
      return {
        strand: s.strand, sub_strand: s.sub_strand, outcomes, mastery: m ? { state: m.state, percent: m.percent, answers: m.answers, learners: m.learners } : null,
        // Only a suggestion: the teacher decides, and records it.
        suggest_reteach: m?.state === "NEEDS_WORK" && outcomes.some((o) => o.teaching === "TAUGHT"),
      };
    });
    const all = sub_strands.flatMap((s) => s.outcomes), count = (t: Teaching) => all.filter((o) => o.teaching === t).length;
    return {
      ...base, sub_strands,
      summary: { outcomes: all.length, planned: all.filter((o) => o.planned).length, taught: count("TAUGHT"), partial: count("PARTIAL"), reteach: count("RETEACH"), outstanding: count("NOT_TAUGHT"), assessed: all.filter((o) => o.assessed).length },
    };
  }
}

@Controller("teacher/coverage")
@Roles(Role.TEACHER)
export class CoverageController {
  constructor(private readonly coverage: CoverageService) {}
  @Get() @Header("Cache-Control", "private, no-store") get(@Query() q: CoverageDto, @CurrentUser() actor: AuthenticatedUser) { return this.coverage.forClass(actor, q); }
}

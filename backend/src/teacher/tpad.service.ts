import { published, studentScope } from "../teacher-scope/scope";
import { TeacherEditableService } from "./editable.service";
import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { TeacherProductivityAccess } from "./productivity-access.service";
import { GenerateTpadDto } from "./dto/productivity.dto";
export function reportingWindow(dto: GenerateTpadDto) {
  const start = new Date(dto.reporting_start + "T00:00:00.000Z");
  const last = new Date(dto.reporting_end + "T00:00:00.000Z");
  if (
    !Number.isFinite(+start) ||
    !Number.isFinite(+last) ||
    start.toISOString().slice(0, 10) !== dto.reporting_start ||
    last.toISOString().slice(0, 10) !== dto.reporting_end ||
    start > last ||
    start.getUTCFullYear() !== dto.year ||
    last.getUTCFullYear() !== dto.year
  )
    throw new BadRequestException(
      "Provide valid reporting dates within the selected year.",
    );
  return { gte: start, lt: new Date(+last + 86400000) };
}
@Injectable()
export class TPADService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: TeacherProductivityAccess,
    private readonly workspace: TeacherEditableService,
  ) {}
  async generate(teacherId: number, dto: GenerateTpadDto) {
    const teacher = await this.access.teacher(teacherId);
    const dates = reportingWindow(dto);
    return this.prisma.$transaction(
      async (tx) => {
        const schemes = await tx.scheme_of_Work.count({
          where: {
            teacher_id: teacherId,
            school_id: teacher.schoolId,
            term: dto.term,
            year: dto.year,
          },
        });
        const assignments = await tx.assignment.count({
          where: {
            createdById: teacherId,
            schoolId: teacher.schoolId,
            AND: [published],
            createdAt: dates,
            OR: [{ publishDate: null }, { publishDate: { lte: new Date() } }],
          },
        });
        const sba = await tx.sBA_Record.count({
          where: {
            entered_by: teacherId,
            school_id: teacher.schoolId,
            term: dto.term,
            academic_year: dto.year,
          },
        });
        const marks = await tx.assessment_Record.count({
          where: {
            entered_by: teacherId,
            school_id: teacher.schoolId,
            assessment: { period: { term: dto.term, year: dto.year } },
          },
        });
        const csl = await tx.cSL_Logbook.aggregate({
          where: {
            approved_by: teacherId,
            school_id: teacher.schoolId,
            teacher_approved: true,
            approved_at: dates,
          },
          _sum: { hours_logged: true },
          _count: { id: true },
        });
        const workspace = await this.workspace.portfolio(
          tx,
          teacherId,
          teacher.schoolId,
          {
            term: dto.term,
            year: dto.year,
            reporting_start: dto.reporting_start,
            reporting_end: dto.reporting_end,
          },
        );
        for (const row of workspace.checklist) {
          if (row.kind === "ASSESSMENTS" && sba + marks > 0)
            row.status = "AVAILABLE_IN_WORKSPACE";
          if (row.kind === "COMMUNITY" && (csl._sum.hours_logged ?? 0) > 0)
            row.status = "AVAILABLE_IN_WORKSPACE";
        }
        const evidence = {
          ...workspace,
          school_id: teacher.schoolId,
          school_name: teacher.school?.name ?? "",
          teacher_name: teacher.name,
          schemes_of_work: schemes,
          assignments_published: assignments,
          sba_records_entered: sba,
          report_book_marks_entered: marks,
          csl_hours_approved: csl._sum.hours_logged ?? 0,
          csl_activities_approved: csl._count.id,
          reporting_start: dto.reporting_start,
          reporting_end: dto.reporting_end,
          generated_at: new Date().toISOString(),
          note: "Platform evidence summary, not an official TSC appraisal or TPAD submission. Schemes and marks use the selected term/year. Assignments use creation dates; CSL uses approval dates in the selected reporting window.",
        };
        return tx.tPAD_Portfolio.create({
          data: {
            teacher_id: teacherId,
            term: dto.term,
            year: dto.year,
            evidence_json: evidence,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }
  async getById(id: string, teacherId: number) {
    const teacher = await this.access.teacher(teacherId);
    const row = await this.prisma.tPAD_Portfolio.findFirst({
      where: { id, teacher_id: teacherId },
    });
    if (!row || (row.evidence_json as any)?.school_id !== teacher.schoolId)
      throw new NotFoundException("Portfolio not found.");
    for (const document of (row.evidence_json as any)?.documents ?? []) {
      if (document.title !== "Confidential learner conduct records") continue;
      const ids = document.student_ids;
      if (!Array.isArray(ids) || !ids.length)
        throw new ForbiddenException(
          "Regenerate this portfolio to refresh learner evidence permissions.",
        );
      const scope = await studentScope(this.prisma, teacher as any);
      const visible = await this.prisma.user.count({
        where: { AND: [scope, { id: { in: [...new Set<number>(ids)] } }] },
      });
      if (visible !== new Set(ids).size)
        throw new ForbiddenException(
          "This portfolio contains learner evidence outside your current assigned streams. Generate a new portfolio.",
        );
    }
    return row;
  }
  async listForTeacher(teacherId: number) {
    const teacher = await this.access.teacher(teacherId);
    const rows = await this.prisma.tPAD_Portfolio.findMany({
      where: {
        teacher_id: teacherId,
        evidence_json: { path: ["school_id"], equals: teacher.schoolId },
      },
      orderBy: { created_at: "desc" },
      take: 100,
    });
    // Lists expose summaries; detailed snapshots require the current scope check above.
    return rows.map((row) => {
      const { documents, ...summary } = row.evidence_json as any;
      return { ...row, evidence_json: summary };
    });
  }
}

import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, Optional } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { Role } from "../common/enums/role.enum";
import { CurriculumGroundingService } from "../curriculum-registry/grounding.service";
import { PrismaService } from "../prisma/prisma.service";
import { assertStudentScope, studentScope } from "../teacher-scope/scope";
import { CSL_DESIGNS, CSL_STEPS, CslStep, cslName, gradeNumber } from "./csl-design";
import { SaveCslProjectDto } from "./csl.dto";

type Answers = Partial<Record<CslStep["key"], string>>;
const PART: Record<string, CslStep["part"]> = { PLANNING: "PLAN", ACTIVE: "REPORT" };
const SENT: Record<string, string> = { PLANNING: "PLAN_SENT", ACTIVE: "REPORT_SENT" };
const ACCEPT: Record<string, string> = { PLAN_SENT: "ACTIVE", REPORT_SENT: "COMPLETE" };
const RETURN: Record<string, string> = { PLAN_SENT: "PLANNING", REPORT_SENT: "ACTIVE" };
const LEAST = 20;

@Injectable()
export class CslProjectService {
  constructor(private readonly db: PrismaService, @Optional() private readonly curriculum?: CurriculumGroundingService) {}

  private async learner(actor: AuthenticatedUser) {
    const s = await this.db.user.findFirst({ where: { id: actor.id, schoolId: actor.schoolId, role: "STUDENT" }, select: { grade: true, studentProfile: { select: { stream: true } } } });
    const grade = gradeNumber(s?.grade);
    if (actor.role !== Role.STUDENT || !s || !grade) throw new ForbiddenException("Community Service Learning is for Grades 10 to 12.");
    return { grade, gradeName: s.grade!, stream: s.studentProfile?.stream ?? "" };
  }

  /** The learner's strands and sub-strands. Outcomes are shown only when the curriculum records hold them. */
  async design(actor: AuthenticatedUser) {
    const { grade } = await this.learner(actor), design = CSL_DESIGNS[grade];
    const held = await this.curriculum?.browse(`G${grade}`, "Community Service Learning").catch(() => null);
    return {
      grade, source: { title: design.title, url: design.url },
      strands: design.strands.map((s) => ({
        title: s.title,
        subStrands: s.subStrands.map((x) => ({ ...x, outcomes: held?.sub_strands.find((h) => cslName(h.sub_strand) === cslName(x.title))?.outcomes ?? [] })),
      })),
    };
  }

  async mine(actor: AuthenticatedUser) {
    const { grade, gradeName, stream } = await this.learner(actor);
    const [current, earlier, reviewer] = await Promise.all([
      this.db.cSL_Project.findUnique({ where: { student_id_grade: { student_id: actor.id, grade } } }),
      this.db.cSL_Project.findMany({ where: { student_id: actor.id, school_id: actor.schoolId, grade: { lt: grade } }, orderBy: { grade: "desc" } }),
      this.db.teacherAssignment.count({ where: { school_id: actor.schoolId, stream: { school_id: actor.schoolId, grade: gradeName, name: stream }, teacher: { isActive: true, role: "TEACHER" } } }),
    ]);
    return {
      grade, steps: CSL_STEPS[grade], has_reviewer: reviewer > 0,
      project: current && this.present(current),
      earlier: earlier.map((p) => ({ ...this.present(p), steps: CSL_STEPS[p.grade] })),
    };
  }

  async save(dto: SaveCslProjectDto, actor: AuthenticatedUser) {
    const { grade } = await this.learner(actor), steps = CSL_STEPS[grade];
    const row = await this.db.cSL_Project.findUnique({ where: { student_id_grade: { student_id: actor.id, grade } } });
    const part = PART[row?.status ?? "PLANNING"];
    if (!part) throw new ConflictException(row?.status === "COMPLETE" ? "This project is finished." : "Your teacher has this now. You can change it if your teacher sends it back.");
    const answers: Answers = { ...((row?.answers as Answers) ?? {}) };
    // Only the open half changes: the plan stays as the teacher approved it.
    for (const s of steps) if (s.part === part && typeof dto.answers[s.key] === "string") answers[s.key] = dto.answers[s.key]!.trim();
    const title = part === "PLAN" ? dto.title : row!.title;
    if (!row) {
      try {
        return this.present(await this.db.cSL_Project.create({ data: { student_id: actor.id, school_id: actor.schoolId, grade, title, answers } }));
      } catch (e) {
        if ((e as Prisma.PrismaClientKnownRequestError).code === "P2002") throw this.changed();
        throw e;
      }
    }
    const { count } = await this.db.cSL_Project.updateMany({ where: { id: row.id, status: row.status, revision: dto.revision ?? 0 }, data: { title, answers, revision: { increment: 1 } } });
    if (!count) throw this.changed();
    return this.present(await this.db.cSL_Project.findUniqueOrThrow({ where: { id: row.id } }));
  }

  async send(actor: AuthenticatedUser) {
    const { grade } = await this.learner(actor), key = { student_id_grade: { student_id: actor.id, grade } };
    const row = await this.db.cSL_Project.findUnique({ where: key });
    if (!row) throw new BadRequestException("Save your project first.");
    if (!SENT[row.status]) throw new ConflictException("Your teacher already has this.");
    if (!(await this.mine(actor)).has_reviewer) throw new BadRequestException("No teacher is linked to your class yet, so there is nobody to send it to. Your work is saved, and you can print it.");
    const answers = row.answers as Answers, short = CSL_STEPS[grade].filter((s) => s.part === PART[row.status] && (answers[s.key]?.length ?? 0) < LEAST);
    if (row.title.length < 3) throw new BadRequestException("Give your project a title.");
    if (short.length) throw new BadRequestException(`Write a little more in: ${short.map((s) => s.title).join(", ")}.`);
    await this.move(row, SENT[row.status], { feedback: null, sent_at: new Date() }, actor, "csl.project.sent");
    return this.present(await this.db.cSL_Project.findUniqueOrThrow({ where: key }));
  }

  async waiting(actor: AuthenticatedUser) {
    if (actor.role !== Role.TEACHER) throw new ForbiddenException();
    const rows = await this.db.cSL_Project.findMany({
      where: { school_id: actor.schoolId, status: { in: Object.keys(ACCEPT) }, student: { is: await studentScope(this.db, actor) } },
      include: { student: { select: { id: true, name: true, admissionNumber: true, grade: true, studentProfile: { select: { stream: true } } } } },
      orderBy: { sent_at: "asc" }, take: 200,
    });
    return { projects: rows.map((r) => ({ ...this.present(r), steps: CSL_STEPS[r.grade], student: r.student })) };
  }

  async review(id: string, accept: boolean, comment: string | undefined, actor: AuthenticatedUser) {
    if (actor.role !== Role.TEACHER) throw new ForbiddenException();
    const row = await this.db.cSL_Project.findFirst({ where: { id, school_id: actor.schoolId } });
    if (!row) throw new NotFoundException("Project not found.");
    await assertStudentScope(this.db, actor, row.student_id);
    const to = (accept ? ACCEPT : RETURN)[row.status];
    if (!to) throw new ConflictException("This project has already been reviewed.");
    await this.move(row, to, { feedback: comment?.trim() || null, reviewed_by: actor.id, reviewed_at: new Date() }, actor, accept ? "csl.project.accepted" : "csl.project.returned");
    return this.present(await this.db.cSL_Project.findUniqueOrThrow({ where: { id } }));
  }

  /** Changes the status only from the status that was read, so two people cannot act on the same step. */
  private async move(row: { id: string; status: string; revision: number; student_id: number }, status: string, data: Prisma.CSL_ProjectUpdateManyMutationInput & { reviewed_by?: number }, actor: AuthenticatedUser, action: string) {
    await this.db.$transaction(async (tx) => {
      const { count } = await tx.cSL_Project.updateMany({ where: { id: row.id, status: row.status, revision: row.revision }, data: { ...data, status, revision: { increment: 1 } } });
      if (!count) throw this.changed();
      await tx.auditLog.create({ data: { schoolId: actor.schoolId, userId: actor.id, action, resource: `CSL_Project:${row.id}`, metadata: { studentId: row.student_id, from: row.status, to: status } } });
    });
  }
  private changed() { return new ConflictException("This project was changed somewhere else. Reload the page to see the latest copy."); }
  private present(r: { id: string; grade: number; title: string; answers: Prisma.JsonValue; status: string; feedback: string | null; sent_at: Date | null; reviewed_at: Date | null; revision: number; updated_at: Date }) {
    return { id: r.id, grade: r.grade, title: r.title, answers: r.answers as Answers, status: r.status, feedback: r.feedback, sent_at: r.sent_at, reviewed_at: r.reviewed_at, revision: r.revision, updated_at: r.updated_at };
  }
}

import { BadRequestException, ConflictException, ForbiddenException, HttpException, Injectable, NotFoundException } from "@nestjs/common";
import { Language_Activity, Prisma } from "@prisma/client";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurriculumGroundingService } from "../curriculum-registry/grounding.service";
import { PrismaService } from "../prisma/prisma.service";
import { teacherPairs } from "../teacher-scope/scope";
import { Body, forLearner, isLanguageSubject, mark, problems } from "./language-lab.engine";
import { ActivityDto, DecisionDto, TeacherReviewDto } from "./language-lab.dto";
import { ACTIVITY_KIND, LanguageLabService } from "./language-lab.service";
import { gradeNumber, subjectKey } from "./student-scope.policy";

const flat = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const GRADES = Array.from({ length: 12 }, (_, i) => i + 1);

/** Teachers: worksheets with answers, and their own learners' writing. Platform administrators: writing and reviewing activities. */
@Injectable()
export class LanguageLabStaffService {
  constructor(private readonly db: PrismaService, private readonly curriculum: CurriculumGroundingService, private readonly lab: LanguageLabService) {}

  // Teachers

  private async classes(actor: AuthenticatedUser) {
    const pairs = (await teacherPairs(this.db, actor)).filter((p) => isLanguageSubject(p.subject));
    if (!pairs.length) throw new ForbiddenException("You have no assigned language classes.");
    return pairs;
  }
  private async activeSchool(actor: AuthenticatedUser) {
    const school = await this.db.school.findUnique({ where: { id: actor.schoolId }, select: { subscriptionStatus: true } });
    if (school?.subscriptionStatus !== "ACTIVE") throw new ForbiddenException("Your school needs an active subscription for the Language Lab.");
  }
  async forTeacher(actor: AuthenticatedUser) {
    await this.activeSchool(actor);
    const pairs = await this.classes(actor), grades = [...new Set(pairs.flatMap((p) => gradeNumber(p.stream.grade) ?? []))];
    const rows = (await this.lab.live({ grade: { in: grades } })).filter(({ row }) => pairs.some((p) => gradeNumber(p.stream.grade) === row.grade && subjectKey(p.subject) === subjectKey(row.subject)));
    return rows.map(({ row, source }) => ({ id: row.id, grade: row.grade, subject: row.subject, skill: row.skill, title: row.title, source, body: row.body }));
  }
  /** Finished writing from this teacher's own streams and subjects only. */
  private async reviewable(actor: AuthenticatedUser): Promise<Prisma.Language_WorkWhereInput> {
    const pairs = await this.classes(actor), stored = await this.db.language_Activity.findMany({ select: { subject: true }, distinct: ["subject"] });
    return {
      school_id: actor.schoolId, status: { in: ["AWAITING_REVIEW", "REVIEWED"] },
      OR: pairs.map((p) => ({
        activity: { grade: gradeNumber(p.stream.grade) ?? 0, subject: { in: stored.map((s) => s.subject).filter((s) => subjectKey(s) === subjectKey(p.subject)) } },
        student: { is: { schoolId: actor.schoolId, role: "STUDENT" as const, isActive: true, grade: p.stream.grade, studentProfile: { is: { stream: p.stream.name } } } },
      })),
    };
  }
  async submissions(actor: AuthenticatedUser) {
    await this.activeSchool(actor);
    const rows = await this.db.language_Work.findMany({
      where: await this.reviewable(actor), orderBy: [{ status: "asc" }, { submitted_at: "asc" }], take: 100,
      include: { activity: { select: { title: true, subject: true, grade: true } }, student: { select: { name: true, admissionNumber: true } } },
    });
    return rows.map((w) => {
      const body = w.snapshot as unknown as Body, answers = w.answers as Record<string, any>;
      return {
        id: w.id, status: w.status, attempt: w.attempt, submittedAt: w.submitted_at, title: w.activity.title, subject: w.activity.subject, grade: w.activity.grade, learner: w.student.name, admissionNumber: w.student.admissionNumber,
        score: w.score, maxScore: w.max_score, teacherLevel: w.teacher_level, teacherComment: w.teacher_comment,
        writing: body.items.flatMap((q) => (q.type === "WRITE" ? [{ prompt: q.prompt, text: answers[q.id]?.text ?? "", checklist: q.checklist, checks: answers[q.id]?.checks ?? [] }] : [])),
      };
    });
  }
  async review(id: string, dto: TeacherReviewDto, actor: AuthenticatedUser) {
    await this.activeSchool(actor);
    const { count } = await this.db.language_Work.updateMany({ where: { AND: [{ id }, await this.reviewable(actor)] }, data: { status: "REVIEWED", teacher_level: dto.level, teacher_comment: dto.comment.trim(), reviewed_by: actor.id, reviewed_at: new Date() } });
    if (!count) throw new ForbiddenException("This work is outside your language classes.");
    return { id, status: "REVIEWED" };
  }

  // Platform administrators

  /** What each grade has: the curriculum's language subjects, approved outcomes, and activities by status. */
  async coverage() {
    const [listed, approved, rows] = await Promise.all([this.curriculum.courses(GRADES.map((g) => `G${g}`)), this.curriculum.approvedSubjects(), this.db.language_Activity.groupBy({ by: ["grade", "subject", "status"], _count: true })]);
    return listed.filter((c) => isLanguageSubject(c.subject)).map((c) => {
      const grade = Number(c.level.slice(1)), same = (s: string) => subjectKey(s) === subjectKey(c.subject);
      const count = (status: string) => rows.filter((r) => r.grade === grade && same(r.subject) && r.status === status).reduce((n, r) => n + r._count, 0);
      return { grade, subject: c.subject, outcomes: approved.filter((a) => a.level === c.level && same(a.subject)).reduce((n, a) => n + a.outcomes, 0), approved: count("APPROVED"), drafts: count("DRAFT"), withdrawn: count("WITHDRAWN") };
    }).sort((a, b) => a.grade - b.grade || a.subject.localeCompare(b.subject));
  }
  outcomes(grade: number, subject: string) {
    if (!isLanguageSubject(subject)) throw new BadRequestException("This is not a language subject.");
    return this.curriculum.browse(`G${grade}`, subject);
  }
  async list(grade: number, subject?: string) {
    const rows = (await this.db.language_Activity.findMany({ where: { grade }, orderBy: [{ subject: "asc" }, { created_at: "asc" }] })).filter((r) => !subject || subjectKey(r.subject) === subjectKey(subject));
    const ids = rows.map((r) => r.id), [stale, sources] = await Promise.all([this.curriculum.outdated(ACTIVITY_KIND, ids), this.lab.sources(ids)]);
    return rows.map((r) => ({ ...r, source: sources.get(r.id) ?? null, outdated: stale.has(r.id) || !sources.has(r.id) }));
  }

  private async resolve(dto: ActivityDto) {
    const wrong = problems(dto.grade, dto.subject, dto.skill, dto.body);
    if (wrong.length) throw new BadRequestException(wrong.join(" "));
    const { sub_strands } = await this.curriculum.browse(`G${dto.grade}`, dto.subject);
    const all = sub_strands.flatMap((s) => s.ids.map((id, i) => ({ id, text: s.outcomes[i], subStrand: s.sub_strand })));
    if (!all.length) throw new BadRequestException(`No learning outcome is approved for Grade ${dto.grade} ${dto.subject} yet.`);
    // The outcome must be named exactly. A near match is refused, because it could be the wrong outcome.
    const found = dto.outcomeId ? all.filter((o) => o.id === dto.outcomeId)
      : all.filter((o) => flat(o.text) === flat(dto.outcome ?? "") && (!dto.subStrand || flat(o.subStrand) === flat(dto.subStrand)));
    if (found.length !== 1) throw new BadRequestException(found.length ? "Several approved outcomes have this wording. Name the sub-strand." : "This learning outcome is not approved for the grade and subject.");
    return this.curriculum.source(`G${dto.grade}`, dto.subject, found[0].id, "WORKSHEETS", "LS");
  }
  private fields = (dto: ActivityDto) => ({ grade: dto.grade, subject: dto.subject.trim(), skill: dto.skill, title: dto.title.trim(), body: dto.body as Prisma.InputJsonObject });
  private audit = (tx: Prisma.TransactionClient, action: string, id: string, actor: AuthenticatedUser, metadata: Prisma.InputJsonObject = {}) =>
    tx.auditLog.create({ data: { action: `language_lab.${action}`, userId: actor.id, resource: `LanguageActivity:${id}`, metadata } });

  /** New activities are always drafts. */
  async create(dto: ActivityDto, actor: AuthenticatedUser): Promise<Language_Activity> {
    const source = await this.resolve(dto);
    return this.db.$transaction(async (tx) => {
      const row = await tx.language_Activity.create({ data: { ...this.fields(dto), created_by: actor.id } });
      await this.curriculum.record(ACTIVITY_KIND, [row.id], source, actor.id, tx);
      await this.audit(tx, "created", row.id, actor);
      return row;
    });
  }
  /** Adds the good rows as drafts and says why each other row was left out. The same file twice adds nothing. */
  async importAll(rows: ActivityDto[], actor: AuthenticatedUser) {
    const results: { title: string; added: boolean; reason?: string }[] = [];
    for (const dto of rows) {
      try {
        const existing = await this.db.language_Activity.findMany({ where: { grade: dto.grade, title: dto.title.trim() }, select: { subject: true } });
        if (existing.some((e) => subjectKey(e.subject) === subjectKey(dto.subject))) { results.push({ title: dto.title, added: false, reason: "Already here." }); continue; }
        await this.create(dto, actor);
        results.push({ title: dto.title, added: true });
      } catch (e) {
        if (!(e instanceof HttpException)) throw e;
        results.push({ title: dto.title, added: false, reason: e.message });
      }
    }
    return { added: results.filter((r) => r.added).length, results };
  }
  /** Any change sends an activity back to draft, so learners never see unreviewed wording. */
  async update(id: string, version: number, dto: ActivityDto, actor: AuthenticatedUser) {
    const source = await this.resolve(dto);
    return this.db.$transaction(async (tx) => {
      await this.move(tx, id, version, { ...this.fields(dto), status: "DRAFT", version: { increment: 1 }, reviewed_by: null, reviewed_by_name: null, reviewed_at: null, review_note: null });
      await this.curriculum.record(ACTIVITY_KIND, [id], source, actor.id, tx);
      await this.audit(tx, "edited", id, actor);
      return tx.language_Activity.findUniqueOrThrow({ where: { id } });
    });
  }
  async decide(id: string, dto: DecisionDto, actor: AuthenticatedUser) {
    const row = await this.db.language_Activity.findUnique({ where: { id } });
    if (!row) throw new NotFoundException("This activity was not found.");
    if (dto.action === "APPROVE") {
      if (dto.checked !== true || !dto.reviewer?.trim()) throw new BadRequestException("Say who checked the language, the answers and the outcome.");
      const wrong = problems(row.grade, row.subject, row.skill, row.body);
      if (wrong.length) throw new BadRequestException(wrong.join(" "));
      if (!(await this.curriculum.assertCurrent(ACTIVITY_KIND, id))) throw new BadRequestException("Choose the learning outcome first.");
    } else if (!dto.note?.trim()) throw new BadRequestException("Give the reason.");
    return this.db.$transaction(async (tx) => {
      await this.move(tx, id, dto.version, dto.action === "APPROVE"
        ? { status: "APPROVED", reviewed_by: actor.id, reviewed_by_name: dto.reviewer!.trim(), reviewed_at: new Date(), review_note: dto.note?.trim() || null }
        : { status: "WITHDRAWN", review_note: dto.note!.trim() });
      await this.audit(tx, dto.action === "APPROVE" ? "approved" : "withdrawn", id, actor, { version: dto.version });
      return tx.language_Activity.findUniqueOrThrow({ where: { id } });
    });
  }
  private async move(tx: Prisma.TransactionClient, id: string, version: number, data: Prisma.Language_ActivityUpdateManyMutationInput) {
    const { count } = await tx.language_Activity.updateMany({ where: { id, version }, data });
    if (!count) throw new ConflictException("This activity changed since you opened it. Reload it first.");
  }
  /** What a learner would see, and what would be marked, without saving anything. */
  preview(dto: ActivityDto) {
    const wrong = problems(dto.grade, dto.subject, dto.skill, dto.body);
    return { problems: wrong, content: wrong.length ? null : forLearner(dto.body as unknown as Body), marks: wrong.length ? 0 : mark(dto.body as unknown as Body, {}).max };
  }
}

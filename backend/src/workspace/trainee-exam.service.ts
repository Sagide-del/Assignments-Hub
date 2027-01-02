import { BadRequestException, Body, Controller, Get, Header, Injectable, NotFoundException, Param, ParseIntPipe, Patch, Post, Put, Query } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { KjseaMockAttempt, Prisma, Role } from "@prisma/client";
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsObject, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { AuditAction } from "../common/decorators/audit.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { highestCost } from "../ai/ai-cost.service";
import { CurriculumGroundingService } from "../curriculum-registry/grounding.service";
import { PrismaService } from "../prisma/prisma.service";
import { Answer, Answers, ExamQuestion, LEVELS, Mark, PaperKind, SURE, advise, answered, buildPaper, confidence, fits, marks, mastery, minutesFor } from "./trainee-exam.policy";
import { PRIVATE, coversOf, questionOf } from "./trainee-exam.rows";
import { ENOUGH, EXAM_JOB, EXAM_SOLVER_TOKENS, EXAM_WRITER_TOKENS, FULL_PAPER, examBudget, examLimit, tidyTopic, topicKey } from "./trainee-exam.writer.policy";

const SOURCE = "TRAINEE_EXAM", VERSION = "trainee-exam-v1";
/** Late answers are kept for this long after the time ends, to allow for a slow connection. */
const GRACE = 30_000;

export class StartExamDto {
  @IsString() @IsNotEmpty() @MaxLength(300) subject!: string;
  @IsIn(["FULL", "FOCUS"]) kind!: PaperKind;
  @IsOptional() @IsArray() @ArrayMaxSize(40) @IsString({ each: true }) @MaxLength(200, { each: true }) topics?: string[];
  @IsOptional() @IsBoolean() extra_time?: boolean;
}
export class SaveExamDto { @IsObject() answers!: Record<string, unknown>; }
export class TickDto { @IsArray() @ArrayMaxSize(8) @IsInt({ each: true }) @Min(0, { each: true }) @Max(7, { each: true }) ticks!: number[]; }
export class SubjectDto { @IsString() @IsNotEmpty() @MaxLength(300) subject!: string; }
export class WriteExamDto extends SubjectDto { @IsOptional() @IsBoolean() more?: boolean; }
export class LiveDto { @IsBoolean() live!: boolean; }

interface Cover { kind: PaperKind; topics: string[]; extra: boolean; ticks: number[] }
const paperOf = (a: KjseaMockAttempt) => a.questions as unknown as ExamQuestion[];
const answersOf = (a: KjseaMockAttempt) => (a.answers ?? {}) as Answers;
const coverOf = (a: KjseaMockAttempt) => a.coverage as unknown as Cover;
const ends = (a: KjseaMockAttempt) => (a.timeLimitMinutes ? a.createdAt.getTime() + a.timeLimitMinutes * 60_000 : null);
/** The most one topic can cost when the writer needs its second attempt. */
const MOST = () => 2 * (highestCost(16_000, EXAM_WRITER_TOKENS) + highestCost(9_000, EXAM_SOLVER_TOKENS));

@Injectable()
export class TraineeExamService {
  constructor(private readonly db: PrismaService, private readonly curriculum: CurriculumGroundingService) {}

  /** The subjects with an exam, and for one subject its topics, past results and mastery so far. */
  async overview(subject: string | undefined, actor: AuthenticatedUser) {
    const subjects = (await this.db.questionBank.groupBy({ by: ["subject"], where: { ...PRIVATE, status: "APPROVED" }, _count: { _all: true }, orderBy: { subject: "asc" } })).map((s) => ({ subject: s.subject, questions: s._count._all }));
    const chosen = subject && subjects.some((s) => s.subject === subject) ? subject : subjects[0]?.subject;
    if (!chosen) return { subjects, chosen: null };
    const attempts = await this.attempts(chosen, actor), done = attempts.filter((a) => a.status === "SUBMITTED"), active = attempts.find((a) => a.status === "DRAFT");
    const topics = new Map<string, { topic: string; strand: string; questions: number }>();
    for (const q of await this.pool(chosen)) { const t = topics.get(q.topic) ?? { topic: q.topic, strand: q.strand, questions: 0 }; t.questions++; topics.set(q.topic, t); }
    // The newest answer to each question is what the trainee knows now.
    const latest = new Map<string, Mark>();
    for (const a of done) for (const m of marks(paperOf(a), answersOf(a))) if (!latest.has(m.code)) latest.set(m.code, m);
    return {
      subjects, chosen, topics: [...topics.values()].sort((a, b) => a.strand.localeCompare(b.strand, "en", { numeric: true })),
      active: active ? { id: active.id, kind: coverOf(active).kind, answered: paperOf(active).filter((q) => answered(q, answersOf(active)[q.code])).length, questions: paperOf(active).length, ends_at: ends(active) } : null,
      history: done.slice(0, 20).map((a) => ({ id: a.id, kind: coverOf(a).kind, percent: a.score, questions: paperOf(a).length, finished_at: a.completedAt })),
      mastery: mastery([...latest.values()]),
    };
  }

  async start(dto: StartExamDto, actor: AuthenticatedUser) {
    const pool = await this.pool(dto.subject);
    if (!pool.length) throw new NotFoundException("There is no exam for this subject yet.");
    const attempts = await this.attempts(dto.subject, actor), active = attempts.find((a) => a.status === "DRAFT");
    if (active) return this.present(active);
    const topics = [...new Set(dto.topics ?? [])], own = topics.length ? pool.filter((q) => topics.includes(q.topic)) : pool;
    if (dto.kind === "FOCUS" && !topics.length) throw new BadRequestException("Choose at least one topic to practise.");
    if (own.filter((q) => q.kind !== "WRITTEN").length < 3) throw new BadRequestException("There are too few questions on these topics. Choose another topic as well.");
    const seen = new Map<string, number>();
    for (const a of attempts) for (const q of paperOf(a)) seen.set(q.code, (seen.get(q.code) ?? 0) + 1);
    const paper = buildPaper(dto.kind === "FULL" ? pool : own, seen, dto.kind, Math.random);
    const made = await this.db.$transaction(async (tx) => {
      // Two quick taps must not start two papers.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`trainee-exam:${actor.id}`}))`;
      return (await tx.kjseaMockAttempt.findFirst({ where: { ...this.own(actor), subject: dto.subject, status: "DRAFT" } }))
        ?? tx.kjseaMockAttempt.create({ data: {
          schoolId: actor.schoolId, studentId: actor.id, subject: dto.subject, source: SOURCE, version: VERSION, seed: 0,
          questions: paper as unknown as Prisma.InputJsonValue, timeLimitMinutes: dto.kind === "FULL" ? minutesFor(paper, !!dto.extra_time) : null,
          coverage: { kind: dto.kind, topics: dto.kind === "FULL" ? [] : topics, extra: !!dto.extra_time, ticks: [] } satisfies Cover,
        } });
    });
    return this.present(made);
  }

  async get(id: string, actor: AuthenticatedUser) { return this.present(await this.one(id, actor)); }

  async save(id: string, dto: SaveExamDto, actor: AuthenticatedUser) {
    const a = await this.one(id, actor);
    if (a.status !== "DRAFT") return { saved: false, finished: true };
    await this.db.kjseaMockAttempt.updateMany({ where: { id, ...this.own(actor), status: "DRAFT" }, data: { answers: this.merge(a, dto.answers) } });
    return { saved: true, finished: false };
  }

  async submit(id: string, dto: SaveExamDto, actor: AuthenticatedUser) {
    const a = await this.one(id, actor);
    if (a.status !== "DRAFT") return this.present(a);
    return this.present(await this.finish(a, this.merge(a, dto.answers) as unknown as Answers, new Date()));
  }

  /** The trainee compares their own writing with the guide. It is shown as their own marking and never added to the score. */
  async tick(id: string, dto: TickDto, actor: AuthenticatedUser) {
    const a = await this.one(id, actor), q = paperOf(a).find((x) => x.kind === "WRITTEN");
    if (a.status !== "SUBMITTED" || !q || !answered(q, answersOf(a)[q.code])) throw new BadRequestException("There is no written answer to mark.");
    const ticks = [...new Set(dto.ticks)].filter((n) => n < q.points!.length);
    return this.present(await this.db.kjseaMockAttempt.update({ where: { id: a.id }, data: { coverage: { ...coverOf(a), ticks } } }));
  }

  // --- Administrator ---------------------------------------------------------------------------------------------
  /** Every diploma subject with approved outcomes, what is saved for it, and the writer's spending this month. */
  async bank(subject?: string) {
    const [rows, approved, jobs, spent] = await Promise.all([
      this.db.questionBank.findMany({ where: PRIVATE, select: { id: true, subject: true, status: true, config: true }, orderBy: { id: "asc" } }), this.curriculum.approvedSubjects(),
      this.db.contentLibraryJob.findMany({ where: { kind: EXAM_JOB }, select: { status: true, input: true, error: true, updatedAt: true }, orderBy: { updatedAt: "desc" }, take: 400 }), this.spent(),
    ]);
    const ready = new Set(approved.filter((a) => a.level === "DTE" && a.outcomes > 0).map((a) => a.subject)), about = (name: string) => jobs.filter((j) => (j.input as { subject?: string }).subject === name);
    const subjects = [...new Set([...ready, ...rows.map((r) => r.subject)])].sort().map((name) => {
      const own = rows.filter((r) => r.subject === name), count = (status: string) => own.filter((r) => r.status === status).length, mine = about(name);
      return {
        subject: name, live: count("APPROVED"), drafts: count("GENERATED"), hidden: count("REJECTED"), can_write: ready.has(name), waiting: mine.filter((j) => j.status === "QUEUED" || j.status === "RUNNING").length,
        // Only a problem that is still the latest news.
        problem: mine[0]?.status === "FAILED" ? mine[0].error : null,
        levels: LEVELS.map((level) => ({ level, count: own.filter((r) => r.status !== "REJECTED" && questionOf(r).level === level).length })),
      };
    });
    return {
      subjects, writer: { on: this.writing, limit_usd: examLimit(), spent_usd: spent }, full_paper: FULL_PAPER,
      topics: subject ? (await this.topics(subject)).map(({ topic, strand, questions }) => ({ topic, strand, questions, enough: questions >= ENOUGH })) : [],
      questions: subject ? rows.filter((r) => r.subject === subject).map((r) => ({ id: r.id, status: r.status, ...questionOf(r) })) : [],
    };
  }
  private get writing() { return this.curriculum.flag("CURRICULUM_GENERATION_ENABLED") && examLimit() > 0; }
  private async spent() { return (await this.db.aiGenerationCost.findMany({ where: { budget_key: examBudget() }, select: { actual_usd: true, estimated_usd: true } })).reduce((n, c) => n + Number(c.actual_usd ?? c.estimated_usd), 0); }
  /** The subject's curriculum topics, and how many questions the computer can mark each has. Hidden ones count, so the same idea is not paid for twice. */
  private async topics(subject: string) {
    const [{ sub_strands }, rows] = await Promise.all([this.curriculum.browse("DTE", subject), this.db.questionBank.findMany({ where: { ...PRIVATE, subject }, select: { config: true } })]);
    const have = new Map<string, number>();
    for (const r of rows) if (questionOf(r).kind !== "WRITTEN") have.set(topicKey(coversOf(r)), (have.get(topicKey(coversOf(r))) ?? 0) + 1);
    return sub_strands.map((s) => ({ name: s.sub_strand, topic: tidyTopic(s.sub_strand), strand: s.strand, outcomes: s.ids, questions: have.get(topicKey(s.sub_strand)) ?? 0 }));
  }
  /** Queues the writer for topics without enough questions or, when asked for more, for every topic. Only a person starts it. */
  async write(dto: WriteExamDto, actor: AuthenticatedUser) {
    if (!this.writing) throw new BadRequestException("The exam writer is switched off.");
    const topics = (await this.topics(dto.subject)).filter((t) => dto.more || t.questions < ENOUGH).sort((a, b) => a.questions - b.questions);
    if (!topics.length) throw new BadRequestException("Every topic already has questions.");
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('trainee-exam-writer'))`;
      const waiting = (await tx.contentLibraryJob.findMany({ where: { kind: EXAM_JOB, status: { in: ["QUEUED", "RUNNING"] } }, select: { input: true } })).map((j) => j.input as { subject: string; topic: string });
      if (waiting.some((w) => w.subject === dto.subject)) throw new BadRequestException("Questions for this subject are already being written.");
      const room = Math.floor((examLimit() - (await this.spent())) / MOST() - waiting.length + 1e-9), jobs = topics.slice(0, Math.max(0, room));
      if (!jobs.length) throw new BadRequestException("This month's AI limit for exams has been reached. Everything already written is saved.");
      await tx.contentLibraryJob.createMany({ data: jobs.map((t) => ({ kind: EXAM_JOB, createdById: actor.id, input: { subject: dto.subject, strand: t.strand, topic: t.name, outcomes: t.outcomes } satisfies Prisma.InputJsonObject })) });
      return { queued: jobs.length, left: topics.length - jobs.length };
    });
  }
  /** Makes every draft of the subject live. Drafts whose outcomes were withdrawn or changed stay behind. */
  async publish(dto: SubjectDto, actor: AuthenticatedUser) {
    const rows = await this.db.questionBank.findMany({ where: { ...PRIVATE, subject: dto.subject, status: { in: ["APPROVED", "GENERATED"] } }, select: { id: true, status: true, config: true } });
    const drafts = rows.filter((r) => r.status === "GENERATED").map((r) => r.id), stale = await this.curriculum.outdated("question", drafts), ids = drafts.filter((id) => !stale.has(String(id)));
    if (!ids.length) throw new BadRequestException("There are no drafts to publish.");
    const marked = rows.filter((r) => (r.status === "APPROVED" || ids.includes(r.id)) && questionOf(r).kind !== "WRITTEN").length;
    if (marked < FULL_PAPER) throw new BadRequestException(`A full exam needs ${FULL_PAPER} marked questions, and this subject has ${marked}. Create more first.`);
    const { count } = await this.db.questionBank.updateMany({ where: { id: { in: ids }, ...PRIVATE, status: "GENERATED" }, data: { status: "APPROVED", reviewedById: actor.id, reviewedAt: new Date() } });
    return { published: count, left: drafts.length - ids.length };
  }
  /** Leaves a question out of new papers, or puts it back among the drafts. */
  async setLive(id: number, live: boolean, actor: AuthenticatedUser) {
    const { count } = await this.db.questionBank.updateMany({ where: { id, ...PRIVATE }, data: { status: live ? "GENERATED" : "REJECTED", reviewedById: actor.id, reviewedAt: new Date() } });
    if (!count) throw new NotFoundException("Question not found.");
    return { id, live };
  }

  // ---------------------------------------------------------------------------------------------------------------
  private own(actor: AuthenticatedUser) { return { schoolId: actor.schoolId, studentId: actor.id, source: SOURCE }; }
  private async pool(subject: string) { return (await this.db.questionBank.findMany({ where: { ...PRIVATE, subject, status: "APPROVED" }, select: { config: true }, orderBy: { id: "asc" } })).map(questionOf); }
  private async attempts(subject: string, actor: AuthenticatedUser) {
    const rows = await this.db.kjseaMockAttempt.findMany({ where: { ...this.own(actor), subject }, orderBy: { createdAt: "desc" }, take: 60 });
    return Promise.all(rows.map((a) => this.settle(a)));
  }
  private async one(id: string, actor: AuthenticatedUser) {
    const a = await this.db.kjseaMockAttempt.findFirst({ where: { id, ...this.own(actor) } });
    if (!a) throw new NotFoundException("This paper was not found.");
    return this.settle(a);
  }
  /** A paper whose time has passed is finished with the answers already saved. */
  private settle(a: KjseaMockAttempt) {
    const end = ends(a);
    return a.status === "DRAFT" && end && Date.now() > end + GRACE ? this.finish(a, answersOf(a), new Date(end)) : Promise.resolve(a);
  }
  private async finish(a: KjseaMockAttempt, answers: Answers, at: Date) {
    const list = marks(paperOf(a), answers), score = Math.round((list.reduce((n, m) => n + m.share, 0) / Math.max(1, list.length)) * 100);
    await this.db.kjseaMockAttempt.updateMany({ where: { id: a.id, status: "DRAFT" }, data: { answers: answers as unknown as Prisma.InputJsonValue, score, status: "SUBMITTED", completedAt: at } });
    return this.db.kjseaMockAttempt.findUniqueOrThrow({ where: { id: a.id } });
  }
  private merge(a: KjseaMockAttempt, sent: Record<string, unknown>) {
    const out: Answers = { ...answersOf(a) }, paper = new Map(paperOf(a).map((q) => [q.code, q]));
    for (const [code, raw] of Object.entries(sent)) {
      const q = paper.get(code), r = (raw ?? {}) as Record<string, unknown>;
      if (!q || (r.value !== undefined && !Array.isArray(r.value)) || (r.text !== undefined && typeof r.text !== "string")) throw new BadRequestException("This answer does not belong to the paper.");
      const next: Answer = { ...(r.value !== undefined ? { value: r.value as number[] } : {}), ...(r.text !== undefined ? { text: r.text as string } : {}), ...(SURE.includes(r.sure as never) ? { sure: r.sure as Answer["sure"] } : {}), ...(r.flag === true ? { flag: true } : {}) };
      if (!fits(q, next)) throw new BadRequestException("This answer does not fit the question.");
      out[code] = next;
    }
    return out as unknown as Prisma.InputJsonObject;
  }
  /** While the paper is open, nothing that gives away an answer, a topic or a level leaves the server. */
  private present(a: KjseaMockAttempt) {
    const paper = paperOf(a), answers = answersOf(a), cover = coverOf(a), open = a.status === "DRAFT";
    const head = { id: a.id, subject: a.subject, kind: cover.kind, finished: !open, extra_time: cover.extra, minutes: a.timeLimitMinutes, ends_at: ends(a), now: Date.now(), answers };
    if (open) return { ...head, questions: paper.map((q) => ({ code: q.code, kind: q.kind, case: q.case, text: q.text, options: q.options, left: q.left, choose: q.kind === "MANY" ? q.key.length : undefined })) };
    const list = marks(paper, answers), by = new Map(list.map((m) => [m.code, m]));
    return {
      ...head, percent: a.score, started_at: a.createdAt, finished_at: a.completedAt, ticks: cover.ticks,
      questions: paper.map((q) => ({ ...q, share: by.get(q.code)?.share ?? null, verdict: by.get(q.code)?.verdict ?? null })),
      mastery: mastery(list), confidence: confidence(list), advice: advise(list),
    };
  }
}

@Controller("trainee/exams")
@Roles(Role.TEACHER_TRAINEE)
export class TraineeExamController {
  constructor(private readonly exams: TraineeExamService) {}
  @Get() @Header("Cache-Control", "private, no-store") overview(@Query("subject") subject: string | undefined, @CurrentUser() actor: AuthenticatedUser) { return this.exams.overview(typeof subject === "string" ? subject : undefined, actor); }
  @Post() @Throttle({ default: { limit: 30, ttl: 3_600_000 } }) start(@Body() dto: StartExamDto, @CurrentUser() actor: AuthenticatedUser) { return this.exams.start(dto, actor); }
  @Get(":id") @Header("Cache-Control", "private, no-store") get(@Param("id") id: string, @CurrentUser() actor: AuthenticatedUser) { return this.exams.get(id, actor); }
  @Put(":id/answers") save(@Param("id") id: string, @Body() dto: SaveExamDto, @CurrentUser() actor: AuthenticatedUser) { return this.exams.save(id, dto, actor); }
  @Post(":id/submit") submit(@Param("id") id: string, @Body() dto: SaveExamDto, @CurrentUser() actor: AuthenticatedUser) { return this.exams.submit(id, dto, actor); }
  @Put(":id/self-mark") tick(@Param("id") id: string, @Body() dto: TickDto, @CurrentUser() actor: AuthenticatedUser) { return this.exams.tick(id, dto, actor); }
}

@Controller("admin/trainee-exams")
@Roles(Role.PLATFORM_ADMIN)
export class TraineeExamAdminController {
  constructor(private readonly exams: TraineeExamService) {}
  @Get() @Header("Cache-Control", "private, no-store") bank(@Query("subject") subject?: string) { return this.exams.bank(typeof subject === "string" ? subject : undefined); }
  @Post("write") @AuditAction("trainee_exam.write") write(@Body() dto: WriteExamDto, @CurrentUser() actor: AuthenticatedUser) { return this.exams.write(dto, actor); }
  @Post("publish") @AuditAction("trainee_exam.publish") publish(@Body() dto: SubjectDto, @CurrentUser() actor: AuthenticatedUser) { return this.exams.publish(dto, actor); }
  @Patch(":id") @AuditAction("trainee_exam.visibility") live(@Param("id", ParseIntPipe) id: number, @Body() dto: LiveDto, @CurrentUser() actor: AuthenticatedUser) { return this.exams.setLive(id, dto.live, actor); }
}

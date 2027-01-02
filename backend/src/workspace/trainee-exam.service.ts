import { BadRequestException, Body, Controller, Get, Header, Injectable, NotFoundException, Param, ParseIntPipe, Patch, Post, Put, Query } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { KjseaMockAttempt, Prisma, QuestionType, Role } from "@prisma/client";
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsObject, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { AuditAction } from "../common/decorators/audit.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { PrismaService } from "../prisma/prisma.service";
import { Answer, Answers, ExamQuestion, Kind, LEVELS, Mark, PaperKind, SURE, advise, answered, buildPaper, confidence, fits, marks, mastery, minutesFor, readQuestion } from "./trainee-exam.policy";

const SOURCE = "TRAINEE_EXAM", VERSION = "trainee-exam-v1";
/** Trainee questions are never global, so no school, teacher or learner screen can list, select or publish them. */
const PRIVATE = { isGlobal: false, schoolId: null, grade: "DTE", source: "PLATFORM" } as const satisfies Prisma.QuestionBankWhereInput;
const TYPES: Record<Kind, QuestionType> = { ONE: "MULTIPLE_CHOICE", MANY: "MULTIPLE_CHOICE", ORDER: "ORDERING", MATCH: "MATCHING", WRITTEN: "ESSAY" };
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
export class ImportExamDto {
  @IsString() @IsNotEmpty() @MaxLength(300) subject!: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @IsObject({ each: true }) questions!: object[];
}
export class LiveDto { @IsBoolean() live!: boolean; }

interface Cover { kind: PaperKind; topics: string[]; extra: boolean; ticks: number[] }
const paperOf = (a: KjseaMockAttempt) => a.questions as unknown as ExamQuestion[];
const answersOf = (a: KjseaMockAttempt) => (a.answers ?? {}) as Answers;
const coverOf = (a: KjseaMockAttempt) => a.coverage as unknown as Cover;
const ends = (a: KjseaMockAttempt) => (a.timeLimitMinutes ? a.createdAt.getTime() + a.timeLimitMinutes * 60_000 : null);
const questionOf = (row: { config: Prisma.JsonValue }) => (row.config as unknown as { exam: ExamQuestion }).exam;

@Injectable()
export class TraineeExamService {
  constructor(private readonly db: PrismaService) {}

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
  async bank(subject?: string) {
    const rows = await this.db.questionBank.findMany({ where: { ...PRIVATE, ...(subject ? { subject } : {}) }, select: { id: true, subject: true, status: true, config: true }, orderBy: { id: "asc" } });
    const subjects = [...new Set(rows.map((r) => r.subject))].sort().map((name) => {
      const own = rows.filter((r) => r.subject === name && r.status === "APPROVED").map(questionOf);
      return { subject: name, live: own.length, hidden: rows.filter((r) => r.subject === name).length - own.length, levels: LEVELS.map((level) => ({ level, count: own.filter((q) => q.level === level).length })) };
    });
    return { subjects, questions: subject ? rows.map((r) => ({ id: r.id, live: r.status === "APPROVED", ...questionOf(r) })) : [] };
  }
  /** Adds questions, or updates the trainee question with the same code. Finished papers keep the wording they were taken with. */
  async importAll(dto: ImportExamDto, actor: AuthenticatedUser) {
    const subject = dto.subject.trim(), results: { code: string; added: boolean; updated?: boolean; reason?: string }[] = [], used = new Set<string>();
    const rows = new Map((await this.db.questionBank.findMany({ where: { ...PRIVATE, subject }, select: { id: true, config: true } })).map((r) => [questionOf(r).code, r.id]));
    for (const raw of dto.questions) {
      const q = readQuestion(raw), code = String((raw as { code?: unknown }).code ?? "No code").slice(0, 20);
      if (typeof q === "string") { results.push({ code, added: false, reason: q }); continue; }
      if (used.has(q.code)) { results.push({ code, added: false, reason: "This code is in the file twice." }); continue; }
      used.add(q.code);
      const data = {
        topic: q.topic, questionText: q.text, questionType: TYPES[q.kind], options: (q.kind === "MATCH" ? { left: q.left, right: q.options } : q.options) as Prisma.InputJsonValue,
        config: { exam: q } as unknown as Prisma.InputJsonValue, correctAnswer: JSON.stringify(q.key), explanation: q.why, points: 1, bloomLevel: q.level,
      }, id = rows.get(q.code);
      if (id) await this.db.questionBank.update({ where: { id }, data });
      else await this.db.questionBank.create({ data: { ...data, ...PRIVATE, subject, status: "APPROVED", createdById: actor.id, reviewedById: actor.id, reviewedAt: new Date() } });
      results.push({ code, added: !id, updated: !!id });
    }
    return { results };
  }
  async setLive(id: number, live: boolean, actor: AuthenticatedUser) {
    const { count } = await this.db.questionBank.updateMany({ where: { id, ...PRIVATE }, data: { status: live ? "APPROVED" : "REJECTED", reviewedById: actor.id, reviewedAt: new Date() } });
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
  @Post("import") @AuditAction("trainee_exam.import") importAll(@Body() dto: ImportExamDto, @CurrentUser() actor: AuthenticatedUser) { return this.exams.importAll(dto, actor); }
  @Patch(":id") @AuditAction("trainee_exam.visibility") live(@Param("id", ParseIntPipe) id: number, @Body() dto: LiveDto, @CurrentUser() actor: AuthenticatedUser) { return this.exams.setLive(id, dto.live, actor); }
}

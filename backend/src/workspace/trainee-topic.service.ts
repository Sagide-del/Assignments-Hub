import { BadRequestException, Body, Controller, Get, Header, Injectable, NotFoundException, Param, ParseIntPipe, Patch, Post, Put, Query } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { Prisma, Role } from "@prisma/client";
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsObject, IsOptional, IsString, Max, MaxLength, Min, MinLength } from "class-validator";
import { highestCost } from "../ai/ai-cost.service";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { AuditAction } from "../common/decorators/audit.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { CurriculumGroundingService } from "../curriculum-registry/grounding.service";
import { PrismaService } from "../prisma/prisma.service";
import { PRIVATE, coversOf, questionOf } from "./trainee-exam.rows";
import { examBudget, examLimit, tidyTopic, topicKey } from "./trainee-exam.writer.policy";
import { RECALL, SPECIALITIES, Speciality, TOPIC_CHECK_TOKENS, TOPIC_JOB, TOPIC_WRITER_TOKENS, Topic, Work, checkAnswer, emptyWork, focusOf, forTrainee, inStrandOrder, isSpeciality, review, stagesDone, weakSpots } from "./trainee-topic.policy";

/** A topic is one private row beside the exam questions. Its own grade keeps it out of every exam, school and learner screen. */
export const TOPIC_ROWS = { isGlobal: false, schoolId: null, grade: "DTE-TOPIC", source: "PLATFORM" } as const satisfies Prisma.QuestionBankWhereInput;
interface Saved { lesson: Topic; strand: string; covers: string }
export const topicOf = (row: { config: Prisma.JsonValue }) => row.config as unknown as Saved;
export const topicRow = (subject: string, strand: string, covers: string, lesson: Topic) => ({ ...TOPIC_ROWS, subject, topic: tidyTopic(covers), questionText: lesson.aim, config: { lesson, strand: tidyTopic(strand), covers } as unknown as Prisma.InputJsonValue, points: 1 });
/** Kept with the trainee's own ratings. No curriculum topic starts with "#", so it can never clash with one. */
const SPECIALITY = "#speciality", SOURCE = "TRAINEE_TOPIC";
const MOST = () => 2 * (highestCost(16_000, TOPIC_WRITER_TOKENS) + highestCost(6_000, TOPIC_CHECK_TOKENS));

export class SpecialityDto { @IsIn(Object.keys(SPECIALITIES)) speciality!: Speciality; }
export class SeenDto { @IsIn(["UNDERSTAND", "SEE"]) stage!: "UNDERSTAND" | "SEE"; }
export class CaseDto { @IsInt() @Min(0) @Max(9) index!: number; @IsArray() @ArrayMaxSize(7) @IsInt({ each: true }) @Min(0, { each: true }) @Max(9, { each: true }) picked!: number[]; }
export class ClinicDto { @IsInt() @Min(0) @Max(9) index!: number; @IsString() @MinLength(1) @MaxLength(4000) text!: string; }
export class RecallDto { @IsObject() answers!: Record<string, string>; }
export class WriteTopicDto { @IsString() @IsNotEmpty() @MaxLength(300) subject!: string; @IsOptional() @IsString() @MaxLength(300) topic?: string; }
export class PublishTopicDto { @IsString() @IsNotEmpty() @MaxLength(300) subject!: string; }
export class TopicLiveDto { @IsBoolean() live!: boolean; }

@Injectable()
export class TraineeTopicService {
  constructor(private readonly db: PrismaService, private readonly curriculum: CurriculumGroundingService) {}

  // --- Trainee ---------------------------------------------------------------------------------------------------------
  /** Everything the workspace opens with: the speciality, its subjects, every ready topic with the trainee's progress, and one subject's full list. */
  async home(asked: string | undefined, actor: AuthenticatedUser) {
    const [profile, approved, rows, mine, exams] = await Promise.all([
      this.db.teacherTraineeProfile.findUniqueOrThrow({ where: { user_id: actor.id }, select: { self_ratings: true } }), this.subjects(),
      this.db.questionBank.findMany({ where: { ...TOPIC_ROWS, status: "APPROVED" }, select: { id: true, subject: true, topic: true, config: true }, orderBy: { id: "asc" } }),
      this.db.kjseaMockAttempt.findMany({ where: this.own(actor), select: { version: true, answers: true, updatedAt: true } }),
      this.db.questionBank.groupBy({ by: ["subject"], where: { ...PRIVATE, status: "APPROVED" }, _count: { _all: true } }),
    ]);
    const chosen = (profile.self_ratings as Record<string, unknown>)[SPECIALITY], speciality = isSpeciality(chosen) ? chosen : null;
    const offered = [...new Set([...approved, ...rows.map((r) => r.subject)])].sort(), focus = speciality ? focusOf(speciality, offered) : [], work = new Map(mine.map((m) => [m.version, m]));
    const topics = rows.map((r) => {
      const { lesson, strand, covers } = topicOf(r), m = work.get(String(r.id)), w = (m?.answers as unknown as Work) ?? emptyWork();
      return { covers, id: r.id, subject: r.subject, topic: r.topic, strand, aim: lesson.aim, done: stagesDone(lesson, w), started: !!m, touched: m?.updatedAt ?? null, due: w.due, cases: lesson.cases.length, clinic: lesson.clinic.length, exercises: lesson.sheet.length, ideas: lesson.cards.length };
    });
    const ordered = [...focus, ...offered.filter((s) => !focus.includes(s))], subject = asked && ordered.includes(asked) ? asked : focus.find((s) => topics.some((t) => t.subject === s)) ?? ordered[0] ?? null;
    const course = subject ? (await this.curriculum.browse("DTE", subject)).sub_strands : [], listed = new Set<number>();
    const ready = (name: string) => { const t = topics.find((x) => x.subject === subject && topicKey(x.covers) === topicKey(name)); if (t) listed.add(t.id); return t; };
    return {
      speciality, topics: topics.map(({ covers: _, ...t }) => t), subject,
      subjects: ordered.map((s) => ({ subject: s, focus: focus.includes(s), ready: topics.filter((t) => t.subject === s).length, questions: exams.find((e) => e.subject === s)?._count._all ?? 0 })),
      course: inStrandOrder(course.map((c) => { const t = ready(c.sub_strand); return { strand: tidyTopic(c.strand), topic: t?.topic ?? tidyTopic(c.sub_strand), id: t?.id ?? null }; }), topics.filter((t) => t.subject === subject && !listed.has(t.id)).map((t) => ({ strand: t.strand, topic: t.topic, id: t.id })), topicKey),
    };
  }
  /** Changes what comes first. It gives and takes away no access. */
  async choose(speciality: Speciality, actor: AuthenticatedUser) {
    await this.db.$executeRaw`UPDATE teacher_trainee_profile SET self_ratings = self_ratings || jsonb_build_object(${SPECIALITY}::text, ${speciality}::text), updated_at = now() WHERE user_id = ${actor.id}`;
    // A trainee who has chosen no learning areas yet starts with the ones for the speciality.
    const areas = focusOf(speciality, await this.subjects());
    if (areas.length) await this.db.teacherTraineeProfile.updateMany({ where: { user_id: actor.id, learning_areas: { isEmpty: true } }, data: { learning_areas: areas } });
    return { speciality };
  }
  async open(id: number, actor: AuthenticatedUser) {
    const row = await this.live(id), saved = await this.db.kjseaMockAttempt.findFirst({ where: { ...this.own(actor), version: String(id) }, select: { answers: true } });
    return this.present(row, (saved?.answers as unknown as Work) ?? emptyWork());
  }
  seen(id: number, dto: SeenDto, actor: AuthenticatedUser) { return this.change(id, actor, (_, w) => ({ ...w, seen: [...new Set([...w.seen, dto.stage])] })); }
  decide(id: number, dto: CaseDto, actor: AuthenticatedUser) {
    return this.change(id, actor, (t, w) => {
      const c = t.cases[dto.index], picked = [...new Set(dto.picked)].sort();
      if (!c || !picked.length || picked.some((n) => !c.choices[n])) throw new BadRequestException("Choose at least one action from the list.");
      return { ...w, cases: { ...w.cases, [dto.index]: picked } };
    });
  }
  answer(id: number, dto: ClinicDto, actor: AuthenticatedUser) {
    return this.change(id, actor, (t, w) => {
      const q = t.clinic[dto.index], feedback = q && checkAnswer(dto.text, q);
      if (!feedback || feedback.words < 5) throw new BadRequestException("Write at least one full sentence first.");
      return { ...w, clinic: { ...w.clinic, [dto.index]: { text: dto.text, tries: (w.clinic[dto.index]?.tries ?? 0) + 1, feedback } } };
    });
  }
  recall(id: number, dto: RecallDto, actor: AuthenticatedUser) {
    return this.change(id, actor, (t, w) => {
      const answers = Object.fromEntries(t.recall.map((_, i) => [i, dto.answers[i]]));
      if (Object.values(answers).some((a) => !RECALL.includes(a as never))) throw new BadRequestException("Answer every recall question first.");
      return review(w, answers as Work["recall"], new Date());
    });
  }

  private own(actor: AuthenticatedUser) { return { schoolId: actor.schoolId, studentId: actor.id, source: SOURCE }; }
  private async subjects() { return (await this.curriculum.approvedSubjects()).filter((a) => a.level === "DTE" && a.outcomes > 0).map((a) => a.subject); }
  private async live(id: number) {
    const row = await this.db.questionBank.findFirst({ where: { id, ...TOPIC_ROWS, status: "APPROVED" } });
    if (!row) throw new NotFoundException("This topic is not available.");
    return row;
  }
  private async change(id: number, actor: AuthenticatedUser, next: (t: Topic, w: Work) => Work) {
    const row = await this.live(id), { lesson } = topicOf(row), key = String(id);
    const work = await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`trainee-topic:${actor.id}:${key}`}))`;
      const now = await tx.kjseaMockAttempt.findFirst({ where: { ...this.own(actor), version: key }, select: { id: true, answers: true } });
      const w = next(lesson, { ...emptyWork(), ...((now?.answers as object) ?? {}) }), answers = w as unknown as Prisma.InputJsonValue;
      if (now) await tx.kjseaMockAttempt.update({ where: { id: now.id }, data: { answers } });
      else await tx.kjseaMockAttempt.create({ data: { ...this.own(actor), version: key, subject: row.subject, seed: 0, questions: [], answers, status: "OPEN" } });
      return w;
    });
    return this.present(row, work);
  }
  private async present(row: { id: number; subject: string; topic: string; config: Prisma.JsonValue }, w: Work) {
    const { lesson, strand, covers } = topicOf(row);
    const exam = (await this.db.questionBank.findMany({ where: { ...PRIVATE, subject: row.subject, status: "APPROVED" }, select: { config: true } })).filter((q) => topicKey(coversOf(q)) === topicKey(covers) && questionOf(q).kind !== "WRITTEN");
    return { id: row.id, subject: row.subject, topic: row.topic, strand, ...forTrainee(lesson, w), done: stagesDone(lesson, w), due: w.due, weak: weakSpots(lesson, w), exam_topics: exam.length >= 3 ? [...new Set(exam.map((q) => questionOf(q).topic))] : [] };
  }

  // --- Administrator -----------------------------------------------------------------------------------------------------
  async bank(subject?: string) {
    const [rows, approved, jobs, costs] = await Promise.all([
      this.db.questionBank.findMany({ where: TOPIC_ROWS, select: { id: true, subject: true, topic: true, status: true, config: true }, orderBy: { id: "asc" } }), this.subjects(),
      this.db.contentLibraryJob.findMany({ where: { kind: TOPIC_JOB }, select: { status: true, input: true, error: true }, orderBy: { updatedAt: "desc" }, take: 400 }), this.spent(),
    ]);
    const input = (j: { input: Prisma.JsonValue }) => j.input as { subject: string; topic: string }, waiting = jobs.filter((j) => j.status === "QUEUED" || j.status === "RUNNING");
    const own = rows.filter((r) => r.subject === subject), course = subject ? (await this.curriculum.browse("DTE", subject)).sub_strands : [], used = new Set<number>();
    const view = (r: (typeof rows)[number]) => { used.add(r.id); return { id: r.id, status: r.status, lesson: topicOf(r).lesson }; };
    const list = course.map((c) => {
      const row = own.find((r) => topicKey(topicOf(r).covers) === topicKey(c.sub_strand)), last = jobs.find((j) => input(j).subject === subject && input(j).topic === c.sub_strand);
      return { name: c.sub_strand, topic: tidyTopic(c.sub_strand), strand: tidyTopic(c.strand), can_write: true, writing: !!last && waiting.includes(last), problem: !row && last?.status === "FAILED" ? last.error : null, saved: row ? view(row) : null };
    });
    return {
      writer: { on: this.writing, limit_usd: examLimit(), spent_usd: costs },
      subjects: [...new Set([...approved, ...rows.map((r) => r.subject)])].sort().map((name) => ({ subject: name, live: rows.filter((r) => r.subject === name && r.status === "APPROVED").length, drafts: rows.filter((r) => r.subject === name && r.status === "GENERATED").length, writing: waiting.filter((j) => input(j).subject === name).length })),
      topics: [...list, ...own.filter((r) => !used.has(r.id)).map((r) => ({ name: topicOf(r).covers, topic: r.topic, strand: topicOf(r).strand, can_write: false, writing: false, problem: null, saved: view(r) }))],
    };
  }
  private get writing() { return this.curriculum.flag("CURRICULUM_GENERATION_ENABLED") && examLimit() > 0; }
  /** Topics and exam questions share one monthly limit. */
  private async spent() { return (await this.db.aiGenerationCost.findMany({ where: { budget_key: examBudget() }, select: { actual_usd: true, estimated_usd: true } })).reduce((n, c) => n + Number(c.actual_usd ?? c.estimated_usd), 0); }
  /** Queues one topic, or every topic of the subject that has nothing saved. Only a person starts it. */
  async write(dto: WriteTopicDto, actor: AuthenticatedUser) {
    if (!this.writing) throw new BadRequestException("The topic writer is switched off.");
    const [{ sub_strands }, rows] = await Promise.all([this.curriculum.browse("DTE", dto.subject), this.db.questionBank.findMany({ where: { ...TOPIC_ROWS, subject: dto.subject }, select: { config: true } })]);
    const have = new Set(rows.map((r) => topicKey(topicOf(r).covers)));
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('trainee-exam-writer'))`;
      const waiting = (await tx.contentLibraryJob.findMany({ where: { kind: TOPIC_JOB, status: { in: ["QUEUED", "RUNNING"] } }, select: { input: true } })).map((j) => j.input as { subject: string; topic: string });
      const wanted = sub_strands.filter((s) => (!dto.topic || s.sub_strand === dto.topic) && !have.has(topicKey(s.sub_strand)) && !waiting.some((w) => w.subject === dto.subject && w.topic === s.sub_strand));
      if (!wanted.length) throw new BadRequestException("There is nothing left to write here.");
      const room = Math.floor((examLimit() - (await this.spent())) / MOST() - waiting.length + 1e-9), jobs = wanted.slice(0, Math.max(0, room));
      if (!jobs.length) throw new BadRequestException("This month's AI limit for trainee content has been reached. Everything already written is saved.");
      await tx.contentLibraryJob.createMany({ data: jobs.map((t) => ({ kind: TOPIC_JOB, createdById: actor.id, input: { subject: dto.subject, strand: t.strand, topic: t.sub_strand, outcomes: t.ids } satisfies Prisma.InputJsonObject })) });
      return { queued: jobs.length, left: wanted.length - jobs.length };
    });
  }
  async publish(dto: PublishTopicDto, actor: AuthenticatedUser) {
    const ids = (await this.db.questionBank.findMany({ where: { ...TOPIC_ROWS, subject: dto.subject, status: "GENERATED" }, select: { id: true } })).map((r) => r.id), stale = await this.curriculum.outdated("question", ids), good = ids.filter((id) => !stale.has(String(id)));
    if (!good.length) throw new BadRequestException("There are no drafts to publish.");
    const { count } = await this.db.questionBank.updateMany({ where: { id: { in: good }, ...TOPIC_ROWS, status: "GENERATED" }, data: { status: "APPROVED", reviewedById: actor.id, reviewedAt: new Date() } });
    return { published: count, left: ids.length - good.length };
  }
  /** Publishes one topic, or takes it back to the drafts. Trainees keep their own work on it. */
  async setLive(id: number, live: boolean, actor: AuthenticatedUser) {
    if (live && (await this.curriculum.outdated("question", [id])).size) throw new BadRequestException("The curriculum behind this topic has changed, so it cannot be published.");
    const { count } = await this.db.questionBank.updateMany({ where: { id, ...TOPIC_ROWS }, data: { status: live ? "APPROVED" : "GENERATED", reviewedById: actor.id, reviewedAt: new Date() } });
    if (!count) throw new NotFoundException("Topic not found.");
    return { id, live };
  }
}

@Controller("trainee/topics")
@Roles(Role.TEACHER_TRAINEE)
export class TraineeTopicController {
  constructor(private readonly topics: TraineeTopicService) {}
  @Get() @Header("Cache-Control", "private, no-store") home(@Query("subject") subject: string | undefined, @CurrentUser() actor: AuthenticatedUser) { return this.topics.home(typeof subject === "string" ? subject : undefined, actor); }
  @Put("speciality") choose(@Body() dto: SpecialityDto, @CurrentUser() actor: AuthenticatedUser) { return this.topics.choose(dto.speciality, actor); }
  @Get(":id") @Header("Cache-Control", "private, no-store") open(@Param("id", ParseIntPipe) id: number, @CurrentUser() actor: AuthenticatedUser) { return this.topics.open(id, actor); }
  @Put(":id/seen") seen(@Param("id", ParseIntPipe) id: number, @Body() dto: SeenDto, @CurrentUser() actor: AuthenticatedUser) { return this.topics.seen(id, dto, actor); }
  @Put(":id/decision") decide(@Param("id", ParseIntPipe) id: number, @Body() dto: CaseDto, @CurrentUser() actor: AuthenticatedUser) { return this.topics.decide(id, dto, actor); }
  @Put(":id/answer") @Throttle({ default: { limit: 60, ttl: 600_000 } }) answer(@Param("id", ParseIntPipe) id: number, @Body() dto: ClinicDto, @CurrentUser() actor: AuthenticatedUser) { return this.topics.answer(id, dto, actor); }
  @Put(":id/recall") recall(@Param("id", ParseIntPipe) id: number, @Body() dto: RecallDto, @CurrentUser() actor: AuthenticatedUser) { return this.topics.recall(id, dto, actor); }
}

@Controller("admin/trainee-topics")
@Roles(Role.PLATFORM_ADMIN)
export class TraineeTopicAdminController {
  constructor(private readonly topics: TraineeTopicService) {}
  @Get() @Header("Cache-Control", "private, no-store") bank(@Query("subject") subject?: string) { return this.topics.bank(typeof subject === "string" ? subject : undefined); }
  @Post("write") @AuditAction("trainee_topic.write") write(@Body() dto: WriteTopicDto, @CurrentUser() actor: AuthenticatedUser) { return this.topics.write(dto, actor); }
  @Post("publish") @AuditAction("trainee_topic.publish") publish(@Body() dto: PublishTopicDto, @CurrentUser() actor: AuthenticatedUser) { return this.topics.publish(dto, actor); }
  @Patch(":id") @AuditAction("trainee_topic.visibility") live(@Param("id", ParseIntPipe) id: number, @Body() dto: TopicLiveDto, @CurrentUser() actor: AuthenticatedUser) { return this.topics.setLive(id, dto.live, actor); }
}

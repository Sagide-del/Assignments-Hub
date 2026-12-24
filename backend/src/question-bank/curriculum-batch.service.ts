import { BadRequestException, Body, Controller, Get, HttpCode, Injectable, Post, ServiceUnavailableException } from "@nestjs/common";
import { Prisma, QuestionType, WorkspaceProfile } from "@prisma/client";
import { ArrayMaxSize, IsArray, IsBoolean, IsEnum, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from "class-validator";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { DIFFICULTIES, Difficulty, DocumentWriterService, DOCUMENTS } from "../curriculum-registry/document-writer.service";
import { CurriculumGroundingService } from "../curriculum-registry/grounding.service";
import { PrismaService } from "../prisma/prisma.service";
import { QuestionBankService } from "./question-bank.service";

export const CURRICULUM_RESOURCE = "CURRICULUM_RESOURCE";
/** These become rows in the existing question bank; every other type is a written document. */
const QUESTION_TYPES = ["PRACTICE_QUESTIONS", "ASSIGNMENTS"];
export const BATCH_TYPES = [...QUESTION_TYPES, ...Object.keys(DOCUMENTS)];
/** A scheme covers its whole selection; other resources are written for one sub-strand. */
const WHOLE_SELECTION = "SCHEMES_OF_WORK";
const MAX_JOBS = 100;

export class CurriculumBatchDto {
  @IsString() @Matches(/^(PP[12]|G([1-9]|1[0-2])|DTE)$/) level!: string;
  @IsString() @MinLength(2) @MaxLength(120) subject!: string;
  @IsOptional() @IsString() @MaxLength(300) strand?: string;
  @IsOptional() @IsString() @MaxLength(300) subStrand?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(200) @IsString({ each: true }) @MaxLength(200, { each: true }) outcomes?: string[];
  @IsIn(BATCH_TYPES) resourceType!: string;
  @IsIn(DIFFICULTIES) difficulty!: Difficulty;
  /** For each sub-strand: questions, or documents. */
  @IsInt() @Min(1) @Max(60) quantity!: number;
  @IsEnum(WorkspaceProfile) profile!: WorkspaceProfile;
  /** Generate again even if the same request was completed before. */
  @IsOptional() @IsBoolean() again?: boolean;
}
type Input = Omit<CurriculumBatchDto, "again" | "outcomes"> & { strand: string; subStrand: string; outcomes: string[] };

@Injectable()
export class CurriculumBatchService {
  constructor(
    private readonly db: PrismaService,
    private readonly curriculum: CurriculumGroundingService,
    private readonly bank: QuestionBankService,
    private readonly writer: DocumentWriterService,
  ) {}

  /** What a request would do. It uses no AI and stores nothing. */
  async preview(dto: CurriculumBatchDto) {
    const questions = QUESTION_TYPES.includes(dto.resourceType);
    if (!questions && dto.quantity > 10) throw new BadRequestException("Choose at most 10 documents for each sub-strand.");
    const plan = await this.curriculum.plan({ ...dto, grade: dto.level });
    const ready = plan.subStrands.filter((s) => !s.missing.length), skipped = plan.subStrands.filter((s) => s.missing.length);
    const base = { level: dto.level, subject: dto.subject.trim(), resourceType: dto.resourceType, difficulty: dto.difficulty, quantity: dto.quantity, profile: dto.profile };
    const jobs: Input[] = dto.resourceType === WHOLE_SELECTION
      ? ready.length ? [{ ...base, strand: dto.strand ?? "", subStrand: dto.subStrand ?? "", outcomes: ready.flatMap((s) => s.outcomes) }] : []
      : ready.map((s) => ({ ...base, strand: s.strand, subStrand: s.subStrand, outcomes: s.outcomes }));
    if (jobs.length) // The content type must suit this audience and curriculum.
      await this.curriculum.require({ grade: dto.level, subject: dto.subject, outcomes: jobs[0].outcomes, resourceType: dto.resourceType, profile: dto.profile });
    if (jobs.length > MAX_JOBS) throw new BadRequestException(`This covers ${jobs.length} sub-strands. Choose a strand; one batch may cover at most ${MAX_JOBS}.`);
    return {
      enabled: this.curriculum.flag("CURRICULUM_GENERATION_ENABLED"),
      jobs, skipped, resources: jobs.length * dto.quantity,
      ai_requests: jobs.length * (questions ? Math.ceil(dto.quantity / 15) : dto.quantity),
    };
  }

  async start(dto: CurriculumBatchDto, actor: AuthenticatedUser) {
    this.assertEnabled();
    const { jobs, skipped } = await this.preview(dto);
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('content-generation-queue'))`;
      const queued: string[] = [];
      for (const input of jobs) {
        const json = input as unknown as Prisma.InputJsonObject;
        const same = await tx.contentLibraryJob.findFirst({
          where: { kind: CURRICULUM_RESOURCE, input: { equals: json }, status: { in: ["QUEUED", "RUNNING", ...(dto.again ? [] : ["COMPLETED"])] } },
          select: { id: true },
        });
        if (!same) queued.push((await tx.contentLibraryJob.create({ data: { kind: CURRICULUM_RESOURCE, input: json, createdById: actor.id } })).id);
      }
      return { queued, reused: jobs.length - queued.length, skipped };
    }, { timeout: 30_000 });
  }

  jobs() {
    return this.db.contentLibraryJob.findMany({
      where: { kind: CURRICULUM_RESOURCE }, orderBy: { createdAt: "desc" }, take: 100,
      select: { id: true, status: true, input: true, result: true, error: true, createdAt: true },
    });
  }

  /** Runs one queued job. Restarting continues after what was already saved. Everything is stored as an unreviewed draft. */
  async process(job: { id: string; input: unknown }, actor: AuthenticatedUser) {
    this.assertEnabled();
    const input = job.input as Input;
    // Read again now: approval may have been withdrawn since the job was queued.
    const grounding = await this.curriculum.require({
      grade: input.level, subject: input.subject, outcomes: input.outcomes, resourceType: input.resourceType, profile: input.profile,
      detail: input.resourceType === WHOLE_SELECTION ? "OUTLINE" : "FULL",
    });
    if (QUESTION_TYPES.includes(input.resourceType)) {
      const ids: number[] = [];
      for (let offset = 0; offset < input.quantity; offset += 15) {
        const rows = await this.bank.generate(undefined, {
          inputType: "KNOWLEDGE", subject: input.subject, grade: input.level.replace(/^G(?=\d)/, "Grade "), topic: input.subStrand,
          questionCount: Math.min(15, input.quantity - offset), difficulty: input.difficulty, autoTagTopic: false,
          questionTypes: input.resourceType === "ASSIGNMENTS"
            ? [QuestionType.MULTIPLE_CHOICE, QuestionType.SHORT_ANSWER, QuestionType.NUMERIC, QuestionType.ESSAY] : [QuestionType.MULTIPLE_CHOICE],
        }, actor, `${job.id}:${offset}`, undefined, grounding);
        ids.push(...rows.map((r) => r.id));
      }
      return { count: ids.length, questionIds: ids };
    }
    const saved = await this.db.personalResource.findMany({ where: { generation_job_id: job.id }, select: { id: true } });
    const ids = saved.map((r) => r.id);
    let duplicates = 0;
    for (let i = ids.length; i < input.quantity; i++) {
      const doc = await this.writer.write(input.resourceType, grounding, { profile: input.profile, difficulty: input.difficulty, variant: i + 1 }, { userId: actor.id });
      if (await this.db.personalResource.findFirst({ where: { content_hash: doc.hash, review_status: { not: null } }, select: { id: true } })) { duplicates++; continue; }
      ids.push(await this.db.$transaction(async (tx) => {
        const row = await tx.personalResource.create({
          data: {
            owner_id: actor.id, type_code: input.resourceType, title: doc.title, body: doc.body, review_status: "DRAFT", level: grounding.provenance.level,
            subject: grounding.provenance.subject, strand: input.strand || null, difficulty: input.difficulty, content_hash: doc.hash, generation_job_id: job.id,
          },
        });
        await this.curriculum.record("document", [row.id], grounding, actor.id, tx);
        return row.id;
      }));
    }
    return { count: ids.length, documentIds: ids, duplicates };
  }

  private assertEnabled() {
    if (!this.curriculum.flag("CURRICULUM_GENERATION_ENABLED"))
      throw new ServiceUnavailableException("Curriculum batch generation is switched off.");
  }
}

@Controller("platform/curriculum-batches")
@Roles(Role.PLATFORM_ADMIN)
export class CurriculumBatchController {
  constructor(private readonly batches: CurriculumBatchService) {}
  @Get() list() { return this.batches.jobs(); }
  @Post("preview") @HttpCode(200) preview(@Body() dto: CurriculumBatchDto) { return this.batches.preview(dto); }
  @Post() start(@Body() dto: CurriculumBatchDto, @CurrentUser() actor: AuthenticatedUser) { return this.batches.start(dto, actor); }
}

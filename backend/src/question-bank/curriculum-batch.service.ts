import { BadRequestException, Body, Controller, Get, HttpCode, Injectable, Post, ServiceUnavailableException } from "@nestjs/common";
import { Prisma, QuestionType, WorkspaceProfile } from "@prisma/client";
import { ArrayMaxSize, IsArray, IsBoolean, IsEnum, IsIn, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from "class-validator";
import { createHash, randomUUID } from "crypto";
import { AiCostContext } from "../ai/ai-cost.service";
import { addSpend, aiCost, aiPrices, AiSpend, NO_SPEND, spendOf, tokensIn } from "../ai/ai-cost";
import { AiGenerationResult } from "../ai/interfaces/ai-provider.interface";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { DIFFICULTIES, Difficulty, DocumentWriterService, DOCUMENTS, MAX_OUTPUT_TOKENS } from "../curriculum-registry/document-writer.service";
import { Destination, destination } from "../curriculum-registry/destinations";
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
/** Planning figures until real usage is known: instructions around the curriculum text, and the usual length of an answer. */
const PROMPT_TOKENS = 1300, QUESTION_TOKENS = 350, DOCUMENT_TOKENS = 3000, LONG_DOCUMENT_TOKENS = 6000;
const LONG = [WHOLE_SELECTION, "EXAMINATIONS", "MOCK_EXAMINATIONS"];
const PER_REQUEST = 15;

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
  /** The most this request may cost, in US dollars. Needed to start; a job stops once the request has spent it. */
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) @Max(1000) budget_usd?: number;
  /** Where the finished resource is meant to appear. Without it, the usual place for its type and audience. */
  @IsOptional() @IsString() @MaxLength(60) component?: string;
  @IsOptional() @IsString() @MaxLength(60) lab?: string;
  @IsOptional() @IsString() @MaxLength(60) tool?: string;
  /** Generate again even if the repository already holds enough. */
  @IsOptional() @IsBoolean() again?: boolean;
}
type Job = Omit<CurriculumBatchDto, "again" | "outcomes" | "budget_usd" | "component" | "lab" | "tool"> & { strand: string; subStrand: string; outcomes: string[]; destination: Destination };
type Input = Job & { key: string; request: string; budget_usd: number };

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
    const place = destination(dto, dto.resourceType, dto.profile, dto.level, plan.subject);
    const base = { destination: place, level: dto.level, subject: dto.subject.trim(), resourceType: dto.resourceType, difficulty: dto.difficulty, quantity: dto.quantity, profile: dto.profile };
    const wanted = dto.resourceType === WHOLE_SELECTION
      ? ready.length ? [{ strand: dto.strand ?? "", subStrand: dto.subStrand ?? "", outcomes: ready.flatMap((s) => s.outcomes), versions: ready.flatMap((s) => s.versions), characters: plan.outline }] : []
      : ready;
    // Only the shortfall is generated: what the repository already holds for the same outcomes counts first.
    const jobs: Job[] = [];
    let already_saved = 0, input_tokens = 0, output_tokens = 0, ai_requests = 0;
    for (const w of wanted) {
      const held = dto.again ? 0 : Math.min(dto.quantity, await this.held(questions, plan.subject, dto, w.versions));
      const quantity = dto.quantity - held;
      already_saved += held;
      if (!quantity) continue;
      jobs.push({ ...base, quantity, strand: w.strand, subStrand: w.subStrand, outcomes: w.outcomes });
      const requests = questions ? Math.ceil(quantity / PER_REQUEST) : quantity;
      ai_requests += requests;
      input_tokens += requests * (PROMPT_TOKENS + tokensIn(w.characters));
      output_tokens += questions ? quantity * QUESTION_TOKENS : quantity * (LONG.includes(dto.resourceType) ? LONG_DOCUMENT_TOKENS : DOCUMENT_TOKENS);
    }
    if (jobs.length) // The content type must suit this audience and curriculum.
      await this.curriculum.require({ grade: dto.level, subject: dto.subject, outcomes: jobs[0].outcomes, resourceType: dto.resourceType, profile: dto.profile });
    if (jobs.length > MAX_JOBS) throw new BadRequestException(`This covers ${jobs.length} sub-strands. Choose a strand; one batch may cover at most ${MAX_JOBS}.`);
    const cost_usd = aiCost(input_tokens, output_tokens);
    // Room for the last request to be as long as it is allowed to be, which it rarely is.
    const reserve_usd = jobs.length ? aiCost(0, MAX_OUTPUT_TOKENS) : 0, budget_needed_usd = Math.ceil((cost_usd + reserve_usd) * 100) / 100;
    return {
      enabled: this.curriculum.flag("CURRICULUM_GENERATION_ENABLED"),
      destination: place, jobs, skipped: skipped.map(({ strand, subStrand, missing }) => ({ strand, subStrand, missing })),
      resources: jobs.reduce((n, j) => n + j.quantity, 0), already_saved, ai_requests,
      estimate: { input_tokens, output_tokens, cost_usd, budget_needed_usd, prices: aiPrices() },
      within_budget: dto.budget_usd === undefined ? null : budget_needed_usd <= dto.budget_usd,
    };
  }

  /** Unrejected resources written from the current version of these outcomes, for the same content, difficulty and audience. */
  private async held(questions: boolean, subject: string, dto: CurriculumBatchDto, versions: string[]) {
    const covers = Prisma.sql`NOT EXISTS (SELECT 1 FROM jsonb_array_elements(p.provenance->'outcomes') o WHERE NOT (o->>'id' || ':' || (o->>'version')) = ANY(${versions}))`;
    const same = Prisma.sql`p.level = ${dto.level} AND p.subject = ${subject} AND p.provenance->>'resource_type' = ${dto.resourceType} AND p.provenance->>'intended_profile' = ${dto.profile}`;
    const [row] = questions
      ? await this.db.$queryRaw<{ n: number }[]>`SELECT count(*)::integer AS n FROM curriculum_resource_provenance p JOIN question_bank q ON p.kind = 'question' AND q.id::text = p.resource_id
          WHERE ${same} AND q.status <> 'REJECTED' AND q.difficulty = ${dto.difficulty} AND ${covers}`
      : await this.db.$queryRaw<{ n: number }[]>`SELECT count(*)::integer AS n FROM curriculum_resource_provenance p JOIN personal_resource r ON p.kind = 'document' AND r.id = p.resource_id
          WHERE ${same} AND r.review_status IN ('DRAFT', 'APPROVED') AND r.difficulty = ${dto.difficulty} AND jsonb_array_length(p.provenance->'outcomes') = ${versions.length} AND ${covers}`;
    return row.n;
  }

  async start(dto: CurriculumBatchDto, actor: AuthenticatedUser) {
    this.assertEnabled();
    if (dto.budget_usd === undefined) throw new BadRequestException("Set a budget before starting generation.");
    const { jobs, skipped, already_saved, estimate, within_budget } = await this.preview(dto);
    if (!within_budget) throw new BadRequestException(`This needs a budget of $${estimate.budget_needed_usd.toFixed(2)}, above the budget of $${dto.budget_usd.toFixed(2)}. Choose less, or raise the budget.`);
    const request = randomUUID(), budget_usd = dto.budget_usd;
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('content-generation-queue'))`;
      const queued: string[] = [];
      for (const job of jobs) {
        const input: Input = { ...job, key: createHash("sha256").update(JSON.stringify(job)).digest("hex"), request, budget_usd };
        const json = input as unknown as Prisma.InputJsonObject;
        const same = await tx.contentLibraryJob.findFirst({
          where: { kind: CURRICULUM_RESOURCE, input: { path: ["key"], equals: input.key }, status: { in: ["QUEUED", "RUNNING", ...(dto.again ? [] : ["COMPLETED"])] } },
          select: { id: true },
        });
        if (!same) queued.push((await tx.contentLibraryJob.create({ data: { kind: CURRICULUM_RESOURCE, input: json, createdById: actor.id } })).id);
      }
      return { queued, reused: jobs.length - queued.length, already_saved, skipped };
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
    // The AI router holds each request's highest possible cost against this budget before sending it.
    const cost = (item: string, resources: number): AiCostContext => ({
      purpose: "CURRICULUM_BATCH", destination: { ...input.destination, profile: input.profile, resource_type: input.resourceType },
      item: `${job.id}:${item}`, budget: { key: input.request, limit_usd: input.budget_usd }, resources,
    });
    // Kept after every answer, including one that turns out to be unusable, because it was paid for.
    let spend = { ...NO_SPEND, ...((await this.db.contentLibraryJob.findUnique({ where: { id: job.id }, select: { result: true } }))?.result as object | null) } as AiSpend;
    const paid = async (r: AiGenerationResult) => {
      const { requests, input_tokens, output_tokens, cost_usd } = addSpend(spend, spendOf(r));
      spend = { requests, input_tokens, output_tokens, cost_usd };
      await this.db.contentLibraryJob.update({ where: { id: job.id }, data: { result: { ...spend, model: r.model } } });
    };
    // Read again now: approval may have been withdrawn since the job was queued.
    const grounding = await this.curriculum.require({
      grade: input.level, subject: input.subject, outcomes: input.outcomes, resourceType: input.resourceType, profile: input.profile,
      detail: input.resourceType === WHOLE_SELECTION ? "OUTLINE" : "FULL",
    });
    if (QUESTION_TYPES.includes(input.resourceType)) {
      const ids: number[] = [];
      for (let offset = 0; offset < input.quantity; offset += PER_REQUEST) {
        const rows = await this.bank.generate(undefined, {
          inputType: "KNOWLEDGE", subject: input.subject, grade: input.level.replace(/^G(?=\d)/, "Grade "), topic: input.subStrand,
          questionCount: Math.min(PER_REQUEST, input.quantity - offset), difficulty: input.difficulty, autoTagTopic: false,
          questionTypes: input.resourceType === "ASSIGNMENTS"
            ? [QuestionType.MULTIPLE_CHOICE, QuestionType.SHORT_ANSWER, QuestionType.NUMERIC, QuestionType.ESSAY] : [QuestionType.MULTIPLE_CHOICE],
        }, actor, `${job.id}:${offset}`, undefined, grounding, paid, { destination: input.destination, cost: cost(String(offset), Math.min(PER_REQUEST, input.quantity - offset)) });
        ids.push(...rows.map((r) => r.id));
      }
      return { ...spend, count: ids.length, questionIds: ids };
    }
    const saved = await this.db.personalResource.findMany({ where: { generation_job_id: job.id }, select: { id: true } });
    const ids = saved.map((r) => r.id);
    let duplicates = 0;
    for (let i = ids.length; i < input.quantity; i++) {
      const doc = await this.writer.write(input.resourceType, grounding, { profile: input.profile, difficulty: input.difficulty, variant: i + 1 }, { userId: actor.id, cost: cost(String(i), 1) }, paid);
      if (await this.db.personalResource.findFirst({ where: { content_hash: doc.hash, review_status: { not: null } }, select: { id: true } })) { duplicates++; continue; }
      ids.push(await this.db.$transaction(async (tx) => {
        const row = await tx.personalResource.create({
          data: {
            owner_id: actor.id, type_code: input.resourceType, title: doc.title, body: doc.body, review_status: "DRAFT", level: grounding.provenance.level,
            subject: grounding.provenance.subject, strand: input.strand || null, difficulty: input.difficulty, content_hash: doc.hash, generation_job_id: job.id,
          },
        });
        await this.curriculum.record("document", [row.id], grounding, actor.id, tx, { result: doc.result, destination: input.destination });
        return row.id;
      }));
    }
    return { ...spend, count: ids.length, documentIds: ids, duplicates };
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

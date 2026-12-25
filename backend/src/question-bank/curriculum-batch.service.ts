import { BadRequestException, Body, Controller, Get, HttpCode, HttpException, Injectable, Post, ServiceUnavailableException } from "@nestjs/common";
import { Prisma, QuestionType, WorkspaceProfile } from "@prisma/client";
import { ArrayMaxSize, ArrayUnique, IsArray, IsBoolean, IsEnum, IsIn, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from "class-validator";
import { createHash, randomUUID } from "crypto";
import { AcademicService } from "../academic/academic.service";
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
import { PILOT } from "./curriculum-pilot";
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
const STRUCTURED = [QuestionType.SHORT_ANSWER, QuestionType.NUMERIC, QuestionType.ESSAY];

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
  /** For the whole request instead: shared evenly between sub-strands. `per` puts that many together, such as ten questions for one assignment. */
  @IsOptional() @IsInt() @Min(1) @Max(300) total?: number;
  @IsOptional() @IsInt() @Min(1) @Max(60) per?: number;
  @IsEnum(WorkspaceProfile) profile!: WorkspaceProfile;
  /** For practice questions: choose from four, or write a short, worked or longer answer. Four choices when not given. */
  @IsOptional() @IsIn(["MULTIPLE_CHOICE", "STRUCTURED"]) format?: "MULTIPLE_CHOICE" | "STRUCTURED";
  /** The most this request may cost, in US dollars. Needed to start; a job stops once the request has spent it. */
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) @Max(1000) budget_usd?: number;
  /** Where the finished resource is meant to appear. Without it, the usual place for its type and audience. */
  @IsOptional() @IsString() @MaxLength(60) component?: string;
  @IsOptional() @IsString() @MaxLength(60) lab?: string;
  @IsOptional() @IsString() @MaxLength(60) tool?: string;
  /** Generate again even if the repository already holds enough. */
  @IsOptional() @IsBoolean() again?: boolean;
  /** Several subjects of the level with the same settings, under one budget. `subject` is then the first of them. */
  @IsOptional() @IsArray() @ArrayMaxSize(40) @ArrayUnique() @IsString({ each: true }) @MaxLength(120, { each: true }) subjects?: string[];
  @IsOptional() @IsString() @MaxLength(60) version?: string;
  @IsOptional() @IsString() @MaxLength(120) pathway?: string;
  @IsOptional() @IsString() @MaxLength(120) track?: string;
}
export class RegenerateDto {
  @IsIn(["QUESTION", "DOCUMENT"]) kind!: "QUESTION" | "DOCUMENT";
  @IsString() @MinLength(1) @MaxLength(60) id!: string;
  /** What to change. The writer is given it. */
  @IsString() @MinLength(5) @MaxLength(500) note!: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) @Max(5) budget_usd!: number;
}
type Job = Omit<CurriculumBatchDto, "again" | "outcomes" | "budget_usd" | "component" | "lab" | "tool" | "total" | "per" | "subjects" | "pathway" | "track"> & { strand: string; subStrand: string; outcomes: string[]; destination: Destination; feedback?: string };
type Input = Job & { key: string; request: string; budget_usd: number };

@Injectable()
export class CurriculumBatchService {
  constructor(
    private readonly db: PrismaService,
    private readonly curriculum: CurriculumGroundingService,
    private readonly bank: QuestionBankService,
    private readonly writer: DocumentWriterService,
    private readonly academic: AcademicService,
  ) {}

  /** What a request would do, for each of its subjects, and what stops the rest. It uses no AI and stores nothing. */
  async previewAll(dto: CurriculumBatchDto) {
    const chosen = subjectsOf(dto), parts: (Awaited<ReturnType<CurriculumBatchService["preview"]>> & { subject: string })[] = [], refused: { subject: string; reason: string }[] = [];
    const blocked: Record<string, number> = {};
    let approved = 0;
    for (const one of chosen) {
      const { subject } = await this.academic.check({ level: dto.level, subject: one.subject, pathway: dto.pathway, track: dto.track });
      const outline = await this.academic.outline({ level: dto.level, subject, version: dto.version }, { role: Role.PLATFORM_ADMIN });
      for (const s of outline.sub_strands)
        if ((!one.strand || s.strand === one.strand) && (!one.subStrand || s.sub_strand === one.subStrand))
          for (const o of s.outcomes)
            if (!one.outcomes?.length || one.outcomes.includes(o.id)) { if (o.blocked) blocked[o.blocked] = (blocked[o.blocked] ?? 0) + 1; else approved++; }
      try {
        parts.push({ subject, ...(await this.preview({ ...one, subject })) });
      } catch (e) {
        // One subject is refused outright; among several, the others go ahead and this one is named.
        if (chosen.length === 1 || !(e instanceof HttpException)) throw e;
        refused.push({ subject, reason: e.message });
      }
    }
    if (!parts.length) throw new BadRequestException(`None of these subjects can be used yet. ${refused[0].subject}: ${refused[0].reason}`);
    const sum = (f: (p: (typeof parts)[number]) => number) => parts.reduce((n, p) => n + f(p), 0), jobs = parts.flatMap((p) => p.jobs);
    if (jobs.length > MAX_JOBS) throw new BadRequestException(`This makes ${jobs.length} jobs; one request may have at most ${MAX_JOBS}. Choose fewer subjects or one strand.`);
    const cost_usd = Math.round(sum((p) => p.estimate.cost_usd) * 1e6) / 1e6;
    const budget_needed_usd = Math.ceil((cost_usd + (jobs.length ? aiCost(0, MAX_OUTPUT_TOKENS) : 0)) * 100) / 100;
    const highest_usd = Math.max(budget_needed_usd, Math.round(sum((p) => p.estimate.highest_usd) * 100) / 100);
    return {
      ...parts[0], jobs, refused, model: process.env.DEEPSEEK_MODEL?.trim() || "deepseek-v4-pro",
      subjects: parts.map((p) => ({ subject: p.subject, sub_strands: p.jobs.length, resources: p.resources, already_saved: p.already_saved, ai_requests: p.ai_requests, cost_usd: p.estimate.cost_usd })),
      coverage: { approved, blocked }, skipped: parts.flatMap((p) => p.skipped),
      resources: sum((p) => p.resources), already_saved: sum((p) => p.already_saved), ai_requests: sum((p) => p.ai_requests),
      estimate: { input_tokens: sum((p) => p.estimate.input_tokens), output_tokens: sum((p) => p.estimate.output_tokens), cost_usd, budget_needed_usd, highest_usd, prices: aiPrices() },
      within_budget: dto.budget_usd === undefined ? null : budget_needed_usd <= dto.budget_usd,
    };
  }

  /** What one subject would need. It uses no AI and stores nothing. */
  async preview(dto: CurriculumBatchDto) {
    const questions = QUESTION_TYPES.includes(dto.resourceType);
    if (!questions && dto.quantity > 10) throw new BadRequestException("Choose at most 10 documents for each sub-strand.");
    if (dto.format && dto.resourceType !== "PRACTICE_QUESTIONS") throw new BadRequestException("Only practice questions have a question format.");
    const plan = await this.curriculum.plan({ ...dto, grade: dto.level });
    const ready = plan.subStrands.filter((s) => !s.missing.length), skipped = plan.subStrands.filter((s) => s.missing.length);
    const place = destination(dto, dto.resourceType, dto.profile, dto.level, plan.subject);
    const base = { destination: place, level: dto.level, subject: dto.subject.trim(), resourceType: dto.resourceType, difficulty: dto.difficulty, quantity: dto.quantity, profile: dto.profile, ...(dto.format ? { format: dto.format } : {}), ...(dto.version ? { version: dto.version } : {}) };
    const wanted = dto.resourceType === WHOLE_SELECTION
      ? ready.length ? [{ strand: dto.strand ?? "", subStrand: dto.subStrand ?? "", outcomes: ready.flatMap((s) => s.outcomes), versions: ready.flatMap((s) => s.versions), characters: plan.outline }] : []
      : ready;
    // Only the shortfall is generated: what the repository already holds for the same outcomes counts first.
    const jobs: Job[] = [];
    let already_saved = 0, input_tokens = 0, output_tokens = 0, ai_requests = 0;
    const shares = dto.total ? shareOut(wanted.length, dto.total, dto.per) : wanted.map(() => dto.quantity);
    if (shares.some((n) => n > (questions ? 60 : 10))) throw new BadRequestException("That is too many for each sub-strand. Ask for fewer, or include more sub-strands.");
    for (const [i, w] of wanted.entries()) {
      if (!shares[i]) continue;
      const held = dto.again ? 0 : Math.min(shares[i], await this.held(questions, plan.subject, dto, w.versions));
      const quantity = shares[i] - held;
      already_saved += held;
      if (!quantity) continue;
      jobs.push({ ...base, quantity, strand: w.strand, subStrand: w.subStrand, outcomes: w.outcomes });
      const requests = questions ? Math.ceil(quantity / PER_REQUEST) : quantity;
      ai_requests += requests;
      input_tokens += requests * (PROMPT_TOKENS + tokensIn(w.characters));
      output_tokens += questions ? quantity * QUESTION_TOKENS : quantity * (LONG.includes(dto.resourceType) ? LONG_DOCUMENT_TOKENS : DOCUMENT_TOKENS);
    }
    if (jobs.length) // The content type must suit this audience and curriculum.
      await this.curriculum.require({ grade: dto.level, subject: dto.subject, outcomes: jobs[0].outcomes, version: dto.version, resourceType: dto.resourceType, profile: dto.profile });
    if (jobs.length > MAX_JOBS) throw new BadRequestException(`This covers ${jobs.length} sub-strands. Choose a strand; one batch may cover at most ${MAX_JOBS}.`);
    const cost_usd = aiCost(input_tokens, output_tokens);
    // Room for the last request to be as long as it is allowed to be, which it rarely is.
    const reserve_usd = jobs.length ? aiCost(0, MAX_OUTPUT_TOKENS) : 0, budget_needed_usd = Math.ceil((cost_usd + reserve_usd) * 100) / 100;
    // Every request at its longest. With this limit no request of the batch has to wait for another to settle.
    const highest_usd = Math.max(budget_needed_usd, Math.ceil(aiCost(input_tokens * 1.5, ai_requests * MAX_OUTPUT_TOKENS) * 100) / 100);
    return {
      enabled: this.curriculum.flag("CURRICULUM_GENERATION_ENABLED"),
      destination: place, jobs, skipped: skipped.map(({ strand, subStrand, missing }) => ({ strand, subStrand, missing })),
      resources: jobs.reduce((n, j) => n + j.quantity, 0), already_saved, ai_requests,
      estimate: { input_tokens, output_tokens, cost_usd, budget_needed_usd, highest_usd, prices: aiPrices() },
      within_budget: dto.budget_usd === undefined ? null : budget_needed_usd <= dto.budget_usd,
    };
  }

  /** Unrejected resources written from the current version of these outcomes, for the same content, difficulty and audience. */
  private async held(questions: boolean, subject: string, dto: CurriculumBatchDto, versions: string[]) {
    const covers = Prisma.sql`NOT EXISTS (SELECT 1 FROM jsonb_array_elements(p.provenance->'outcomes') o WHERE NOT (o->>'id' || ':' || (o->>'version')) = ANY(${versions}))`;
    const same = Prisma.sql`p.level = ${dto.level} AND p.subject = ${subject} AND p.provenance->>'resource_type' = ${dto.resourceType} AND p.provenance->>'intended_profile' = ${dto.profile}`;
    const [row] = questions
      ? await this.db.$queryRaw<{ n: number }[]>`SELECT count(*)::integer AS n FROM curriculum_resource_provenance p JOIN question_bank q ON p.kind = 'question' AND q.id::text = p.resource_id
          WHERE ${same} AND q.status <> 'REJECTED' AND q.difficulty = ${dto.difficulty} AND ${covers}
            AND ${dto.format ? Prisma.sql`(q.question_type = 'MULTIPLE_CHOICE') = ${dto.format === "MULTIPLE_CHOICE"}` : Prisma.sql`TRUE`}`
      : await this.db.$queryRaw<{ n: number }[]>`SELECT count(*)::integer AS n FROM curriculum_resource_provenance p JOIN personal_resource r ON p.kind = 'document' AND r.id = p.resource_id
          WHERE ${same} AND r.review_status IN ('DRAFT', 'APPROVED') AND r.difficulty = ${dto.difficulty} AND jsonb_array_length(p.provenance->'outcomes') = ${versions.length} AND ${covers}`;
    return row.n;
  }

  async start(dto: CurriculumBatchDto, actor: AuthenticatedUser) {
    this.assertEnabled();
    if (dto.budget_usd === undefined) throw new BadRequestException("Set a budget before starting generation.");
    const { jobs, skipped, refused, already_saved, estimate, within_budget } = await this.previewAll(dto);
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
      return { queued, reused: jobs.length - queued.length, already_saved, skipped, refused, request };
    }, { timeout: 30_000 });
  }

  /** A reviewer asks for another version of one draft. The draft is rejected, with their note, once the new one is queued. */
  async regenerate(dto: RegenerateDto, actor: AuthenticatedUser) {
    this.assertEnabled();
    const id = dto.id, kind = dto.kind === "QUESTION" ? ("question" as const) : ("document" as const);
    const p = await this.curriculum.provenanceOf(kind, id);
    const row = kind === "question"
      ? /^\d{1,9}$/.test(id) ? await this.db.questionBank.findUnique({ where: { id: Number(id) }, select: { status: true, difficulty: true, publishedAssignmentId: true } }) : null
      : await this.db.personalResource.findFirst({ where: { id, review_status: { not: null } }, select: { review_status: true, difficulty: true, _count: { select: { publications: true } } } });
    if (!row || !p) throw new BadRequestException("Only a generated curriculum resource can be written again.");
    if ("publishedAssignmentId" in row ? row.publishedAssignmentId : row._count.publications) throw new BadRequestException("This is published. Withdraw it first.");
    const outcomes = p.outcomes.map((o) => o.id), [first] = p.outcomes, difficulty = (row.difficulty ?? "MIXED") as Difficulty;
    // Refuses here when the outcomes are no longer approved.
    await this.curriculum.require({ grade: p.level, subject: p.subject, outcomes, resourceType: p.resource_type, profile: p.intended_profile });
    const job: Job = {
      level: p.level, subject: p.subject, resourceType: p.resource_type, difficulty, quantity: 1, profile: p.intended_profile, strand: first.strand, subStrand: first.sub_strand, outcomes, feedback: dto.note,
      destination: (p.destination as Destination | undefined) ?? destination({}, p.resource_type, p.intended_profile, p.level, p.subject),
    };
    const needed = Math.ceil(aiCost(PROMPT_TOKENS + 15_000, MAX_OUTPUT_TOKENS) * 100) / 100;
    if (dto.budget_usd < needed) throw new BadRequestException(`Writing it again needs a budget of $${needed.toFixed(2)}.`);
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('content-generation-queue'))`;
      const key = createHash("sha256").update(`again:${kind}:${id}`).digest("hex");
      if (await tx.contentLibraryJob.findFirst({ where: { kind: CURRICULUM_RESOURCE, input: { path: ["key"], equals: key }, status: { in: ["QUEUED", "RUNNING"] } }, select: { id: true } })) throw new BadRequestException("A new version is already on its way.");
      const input = { ...job, key, request: randomUUID(), budget_usd: dto.budget_usd } as unknown as Prisma.InputJsonObject;
      const queued = await tx.contentLibraryJob.create({ data: { kind: CURRICULUM_RESOURCE, input, createdById: actor.id } });
      const reviewed = { at: new Date(), by: actor.id };
      if (kind === "question") await tx.questionBank.update({ where: { id: Number(id) }, data: { status: "REJECTED", reviewedAt: reviewed.at, reviewedById: reviewed.by } });
      else await tx.personalResource.update({ where: { id }, data: { review_status: "REJECTED", reviewed_at: reviewed.at, reviewed_by: reviewed.by } });
      return { queued: queued.id };
    });
  }

  /** The pilot, checked item by item. It uses no AI and starts nothing. */
  async pilot() {
    const items: { key: string; label: string; request: Omit<CurriculumBatchDto, "budget_usd">; ready: boolean; resources: number; already_saved: number; ai_requests: number; estimate: Awaited<ReturnType<CurriculumBatchService["preview"]>>["estimate"] | null; missing: string | null }[] = [];
    for (const { key, label, ...dto } of PILOT) {
      try {
        const p = await this.preview(dto);
        items.push({ key, label, request: dto, ready: p.resources + p.already_saved >= dto.total!, resources: p.resources, already_saved: p.already_saved, ai_requests: p.ai_requests, estimate: p.estimate, missing: null });
      } catch (e) {
        if (!(e instanceof HttpException)) throw e;
        items.push({ key, label, request: dto, ready: false, resources: 0, already_saved: 0, ai_requests: 0, estimate: null, missing: e.message });
      }
    }
    const sum = (f: (i: (typeof items)[number]) => number) => items.reduce((n, i) => n + f(i), 0);
    return {
      enabled: this.curriculum.flag("CURRICULUM_GENERATION_ENABLED"), items, prices: aiPrices(),
      // Questions put together for one assignment count as that one assignment.
      totals: { asked: sum((i) => i.request.total! / (i.request.per ?? 1)), resources: sum((i) => Math.floor(i.resources / (i.request.per ?? 1))), ai_requests: sum((i) => i.ai_requests), expected_usd: Math.round(sum((i) => i.estimate?.cost_usd ?? 0) * 10000) / 10000, highest_usd: Math.ceil(sum((i) => (i.estimate ? aiCost(i.estimate.input_tokens, i.ai_requests * MAX_OUTPUT_TOKENS) : 0)) * 100) / 100 },
    };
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
      grade: input.level, subject: input.subject, outcomes: input.outcomes, version: input.version, resourceType: input.resourceType, profile: input.profile,
      detail: input.resourceType === WHOLE_SELECTION ? "OUTLINE" : "FULL",
    });
    if (QUESTION_TYPES.includes(input.resourceType)) {
      const ids: number[] = [];
      for (let offset = 0; offset < input.quantity; offset += PER_REQUEST) {
        const rows = await this.bank.generate(undefined, {
          inputType: "KNOWLEDGE", subject: input.subject, grade: input.level.replace(/^G(?=\d)/, "Grade "), topic: input.subStrand,
          questionCount: Math.min(PER_REQUEST, input.quantity - offset), difficulty: input.difficulty, autoTagTopic: false,
          questionTypes: input.resourceType === "ASSIGNMENTS"
            ? [QuestionType.MULTIPLE_CHOICE, QuestionType.SHORT_ANSWER, QuestionType.NUMERIC, QuestionType.ESSAY] : input.format === "STRUCTURED" ? STRUCTURED : [QuestionType.MULTIPLE_CHOICE],
        }, actor, `${job.id}:${offset}`, undefined, grounding, paid, { destination: input.destination, cost: cost(String(offset), Math.min(PER_REQUEST, input.quantity - offset)), feedback: input.feedback });
        ids.push(...rows.map((r) => r.id));
      }
      return { ...spend, count: ids.length, questionIds: ids };
    }
    const saved = await this.db.personalResource.findMany({ where: { generation_job_id: job.id }, select: { id: true } });
    const ids = saved.map((r) => r.id);
    let duplicates = 0;
    for (let i = ids.length; i < input.quantity; i++) {
      const doc = await this.writer.write(input.resourceType, grounding, { profile: input.profile, difficulty: input.difficulty, variant: i + 1, feedback: input.feedback }, { userId: actor.id, cost: cost(String(i), 1) }, paid);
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

/** One request for each chosen subject. A strand, sub-strand or outcome belongs to one subject, so it cannot be sent with several. */
function subjectsOf(dto: CurriculumBatchDto): CurriculumBatchDto[] {
  const { subjects, ...one } = dto;
  if (!subjects?.length) return [one];
  if (subjects.length > 1 && (dto.strand || dto.subStrand || dto.outcomes?.length || dto.version)) throw new BadRequestException("Choose a strand or outcomes for one subject at a time.");
  return subjects.map((subject) => ({ ...one, subject }));
}

/** How many for each of n sub-strands, spread along the whole subject rather than taken from its start. */
export function shareOut(n: number, total: number, per?: number): number[] {
  const out = new Array<number>(n).fill(0);
  if (!n) return out;
  const groups = Math.max(1, Math.ceil(total / (per ?? 1))), used = Math.min(n, groups);
  for (let i = 0; i < used; i++) {
    const share = per ? Math.min(per, total - i * per) + (i < used - 1 ? 0 : Math.max(0, total - used * per)) : Math.floor(total / used) + (i < total % used ? 1 : 0);
    out[Math.floor((i * n) / used)] = share;
  }
  return out;
}

@Controller("platform/curriculum-batches")
@Roles(Role.PLATFORM_ADMIN)
export class CurriculumBatchController {
  constructor(private readonly batches: CurriculumBatchService) {}
  @Get() list() { return this.batches.jobs(); }
  @Get("pilot") pilot() { return this.batches.pilot(); }
  @Post("regenerate") regenerate(@Body() dto: RegenerateDto, @CurrentUser() actor: AuthenticatedUser) { return this.batches.regenerate(dto, actor); }
  @Post("preview") @HttpCode(200) preview(@Body() dto: CurriculumBatchDto) { return this.batches.previewAll(dto); }
  @Post() start(@Body() dto: CurriculumBatchDto, @CurrentUser() actor: AuthenticatedUser) { return this.batches.start(dto, actor); }
}

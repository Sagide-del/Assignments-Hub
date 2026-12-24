import { BadRequestException, Controller, Get, Injectable, Logger } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { PrismaService } from "../prisma/prisma.service";
import { aiCost, aiPrices, tokensIn } from "./ai-cost";
import { AiProviderErrorReason } from "./errors/ai-provider.error";
import { AiGenerationResult } from "./interfaces/ai-provider.interface";

/** What a request is for. A budget is shared by every request with the same key. */
export interface AiCostContext {
  purpose: string;
  destination?: object | null;
  /** The same piece of work again counts as a retry. */
  item?: string;
  budget?: { key: string; limit_usd: number };
  /** How many resources a good answer holds. */
  resources?: number;
}
/** The provider refused these before writing anything, so nothing is owed. */
const FREE: AiProviderErrorReason[] = ["NOT_CONFIGURED", "INSUFFICIENT_BALANCE", "INVALID_REQUEST", "RATE_LIMITED"];
/** Answer length to expect when a caller sets no limit. */
const DEFAULT_OUTPUT_TOKENS = 8000;
export const highestCost = (promptCharacters: number, maxOutputTokens = DEFAULT_OUTPUT_TOKENS) => aiCost(tokensIn(promptCharacters) + 500, maxOutputTokens);

/** Every AI request and its cost. A budgeted request holds its highest possible cost before it is sent. */
@Injectable()
export class AiCostService {
  private readonly logger = new Logger(AiCostService.name);
  constructor(private readonly db: PrismaService) {}

  async reserve(prompt: string, maxOutputTokens: number | undefined, who: { schoolId?: number | null; userId?: number | null }, cost: AiCostContext = { purpose: "OTHER" }): Promise<number | null> {
    const estimated_usd = highestCost(prompt.length, maxOutputTokens);
    const save = async (tx: Prisma.TransactionClient) => (await tx.aiGenerationCost.create({
      data: {
        purpose: cost.purpose, budget_key: cost.budget?.key, item_key: cost.item,
        attempt: cost.item ? 1 + (await tx.aiGenerationCost.count({ where: { item_key: cost.item } })) : 1,
        destination: (cost.destination ?? undefined) as Prisma.InputJsonValue | undefined, school_id: who.schoolId, user_id: who.userId,
        provider: "DEEPSEEK", status: "RESERVED", estimated_usd, prices: aiPrices(),
      },
      select: { id: true },
    })).id;
    const budget = cost.budget;
    // Without a budget the record is only information, and must never stop the work.
    if (!budget) return save(this.db).catch((e: Error) => { this.logger.warn(`AI cost not recorded: ${e.message}`); return null; });
    return this.db.$transaction(async (tx) => {
      // One at a time for this budget, so two requests cannot both take the last of it.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"ai-budget:" + budget.key}))`;
      const [{ held }] = await tx.$queryRaw<{ held: number }[]>`SELECT coalesce(sum(coalesce(actual_usd, estimated_usd)), 0)::float8 AS held FROM ai_generation_cost WHERE budget_key = ${budget.key}`;
      if (held + estimated_usd > budget.limit_usd + 1e-9)
        throw new BadRequestException(`This request has used its budget of $${budget.limit_usd.toFixed(2)}: $${held.toFixed(4)} is spent or held, and the next request could cost $${estimated_usd.toFixed(4)}. What was written is saved.`);
      return save(tx);
    });
  }

  async succeed(id: number | null, r: AiGenerationResult, resources = 1) {
    const input = r.usage?.promptTokens ?? null, output = r.usage?.completionTokens ?? null;
    // Without a token count the held amount stays as the cost.
    await this.settle(id, {
      status: "SUCCESS", model: r.model, input_tokens: input, output_tokens: output, resources,
      actual_usd: input === null || output === null ? null : aiCost(input, output),
    });
  }
  /** After a timeout or a broken answer the provider may still charge, so the held amount stays. */
  async fail(id: number | null, reason: AiProviderErrorReason) {
    await this.settle(id, { status: "FAILED", error: reason, ...(FREE.includes(reason) ? { actual_usd: 0 } : {}) });
  }
  private async settle(id: number | null, data: Prisma.AiGenerationCostUpdateInput) {
    if (id === null) return;
    await this.db.aiGenerationCost.update({ where: { id }, data: { ...data, settled_at: new Date() } })
      .catch((e: Error) => this.logger.warn(`AI cost ${id} not settled: ${e.message}`));
  }

  /** The last 90 days. `unsettled_usd` is held for requests whose real cost is not known. */
  async summary() {
    const rows = await this.db.$queryRaw<object[]>`
      SELECT purpose, destination->>'component' AS component, coalesce(model, 'none') AS model,
        count(*)::int AS requests, count(*) FILTER (WHERE status = 'FAILED')::int AS failed, count(*) FILTER (WHERE attempt > 1)::int AS retries,
        coalesce(sum(input_tokens), 0)::int AS input_tokens, coalesce(sum(output_tokens), 0)::int AS output_tokens, sum(resources)::int AS resources,
        sum(estimated_usd)::float8 AS estimated_usd, coalesce(sum(actual_usd), 0)::float8 AS actual_usd,
        coalesce(sum(coalesce(actual_usd, estimated_usd)) FILTER (WHERE attempt > 1), 0)::float8 AS retry_usd,
        coalesce(sum(estimated_usd) FILTER (WHERE actual_usd IS NULL), 0)::float8 AS unsettled_usd
      FROM ai_generation_cost WHERE created_at > now() - interval '90 days' GROUP BY 1, 2, 3 ORDER BY actual_usd DESC, requests DESC`;
    return { prices: aiPrices(), rows };
  }
}

@Controller("platform/ai-costs")
@Roles(Role.PLATFORM_ADMIN)
export class AiCostController {
  constructor(private readonly costs: AiCostService) {}
  @Get() summary() { return this.costs.summary(); }
}

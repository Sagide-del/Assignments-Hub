import { AiGenerationResult } from "./interfaces/ai-provider.interface";

/**
 * US dollars per million tokens. The defaults are DeepSeek V4 Pro's peak rates, read from its own price
 * page on 24 December 2026; other hours cost half. Check the page again before relying on an amount.
 */
const rate = (name: string, fallback: number) => {
  const n = Number(process.env[name]);
  return process.env[name]?.trim() && Number.isFinite(n) && n >= 0 ? n : fallback;
};
export const aiPrices = () => ({ input: rate("AI_PRICE_INPUT_USD_PER_MILLION", 1.32), output: rate("AI_PRICE_OUTPUT_USD_PER_MILLION", 3.96),
  /** Set only after comparing both prices with the provider's own page. */
  confirmed: process.env.AI_PRICES_CONFIRMED === "true",
});
const round = (n: number) => Math.round(n * 1e6) / 1e6;
export const aiCost = (inputTokens: number, outputTokens: number) => {
  const p = aiPrices();
  return round((inputTokens * p.input + outputTokens * p.output) / 1e6);
};
/** English text averages about four characters a token; three leaves room for other languages and JSON. */
export const tokensIn = (characters: number) => Math.ceil(characters / 3);

export interface AiSpend { requests: number; input_tokens: number; output_tokens: number; cost_usd: number }
export const NO_SPEND: AiSpend = { requests: 0, input_tokens: 0, output_tokens: 0, cost_usd: 0 };
export const spendOf = (r: Pick<AiGenerationResult, "usage">): AiSpend => {
  const input_tokens = r.usage?.promptTokens ?? 0, output_tokens = r.usage?.completionTokens ?? 0;
  return { requests: 1, input_tokens, output_tokens, cost_usd: aiCost(input_tokens, output_tokens) };
};
export const addSpend = (a: AiSpend, b: AiSpend): AiSpend => ({
  requests: a.requests + b.requests, input_tokens: a.input_tokens + b.input_tokens, output_tokens: a.output_tokens + b.output_tokens, cost_usd: round(a.cost_usd + b.cost_usd),
});

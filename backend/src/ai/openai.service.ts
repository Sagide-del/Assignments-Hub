import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import OpenAI from "openai";

import { AiProviderError } from "./errors/ai-provider.error";
import {
  AiGenerationResult,
  AiRequestLimits,
  AiProviderService,
} from "./interfaces/ai-provider.interface";

/** The provider's address. A staging copy may use a stand-in on the same computer, so that nothing is spent; production never does. */
export function providerUrl(env: NodeJS.ProcessEnv = process.env) {
  const local = env.AI_SIMULATED_PROVIDER_URL?.trim();
  return local && env.NODE_ENV !== "production" && /^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(local) ? local : "https://api.deepseek.com";
}

/**
 * Sole AI assignment-generation provider (see AiProviderRouterService, which
 * is the only thing that should call this directly). Talks to OpenAI's
 * Chat Completions API via the official `openai` SDK with a custom baseURL
 * pointing to DeepSeek's API endpoint.
 */
@Injectable()
export class OpenaiService implements AiProviderService {
  readonly providerName = "OPENAI" as const;

  private readonly logger = new Logger(OpenaiService.name);
  private readonly client: OpenAI | null;
  private readonly model: string;

  constructor(private readonly configService: ConfigService) {
    const apiKey =
      this.configService.get<string>("DEEPSEEK_API_KEY")?.trim() || "";
    this.model =
      this.configService.get<string>("DEEPSEEK_MODEL")?.trim() ||
      "deepseek-v4-pro";
    this.client = apiKey
      ? new OpenAI({
          apiKey,
          baseURL: providerUrl(),
          // Bound slow calls while retaining the SDK's exponential backoff and
          // Retry-After handling for 429/5xx/network failures. Queue jobs are
          // durable and failed jobs can be resumed using their existing IDs.
          timeout: 180_000,
          maxRetries: 2,
        })
      : null;
  }

  async generateAssignment(
    prompt: string,
    limits?: AiRequestLimits,
  ): Promise<AiGenerationResult> {
    if (!this.client) {
      throw new AiProviderError(
        "OPENAI",
        "NOT_CONFIGURED",
        "DeepSeek API key is not configured",
        false,
      );
    }

    let completion: OpenAI.Chat.Completions.ChatCompletion;

    try {
      completion = await this.client.chat.completions.create(
        {
          model: this.model,
          ...(limits
            ? {
                max_tokens: Math.min(
                  12000,
                  Math.max(1000, limits.maxOutputTokens),
                ),
              }
            : {}),
          // DeepSeek's own field, unknown to the SDK's types.
          ...(limits?.thinking === false ? ({ thinking: { type: "disabled" } } as object) : {}),
          temperature: 0.7,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "You are an educational assessment generator. Return only valid JSON.",
            },
            {
              role: "user",
              content: prompt,
            },
          ],
        },
        limits
          ? {
              timeout: Math.min(180000, Math.max(10000, limits.timeoutMs)),
              maxRetries: Math.min(1, Math.max(0, limits.maxRetries)),
            }
          : undefined,
      );
    } catch (err) {
      throw this.classifyError(err);
    }

    const content = completion.choices[0]?.message?.content;

    if (!content) {
      throw new AiProviderError(
        "OPENAI",
        "INVALID_RESPONSE",
        "DeepSeek returned no content",
        false,
      );
    }

    let parsed: unknown;

    try {
      parsed = JSON.parse(content);
    } catch {
      throw new AiProviderError(
        "OPENAI",
        "INVALID_RESPONSE",
        "DeepSeek response was not valid JSON",
        false,
      );
    }

    return {
      content: parsed,
      model: completion.model || this.model,
      usage: {
        promptTokens: completion.usage?.prompt_tokens ?? null,
        completionTokens: completion.usage?.completion_tokens ?? null,
        totalTokens: completion.usage?.total_tokens ?? null,
      },
    };
  }

  /**
   * The `openai` SDK throws typed `APIError` subclasses carrying an HTTP
   * `status`. Classify by status so AiProviderRouterService's retry/failure
   * handling has an accurate signal.
   */
  private classifyError(err: unknown): AiProviderError {
    const status = (err as { status?: number } | undefined)?.status;
    const message = err instanceof Error ? err.message : String(err);
    this.logger.warn(
      `DeepSeek request failed (status ${status ?? "unknown"}): ${message}`,
    );

    if (status === 401 || status === 403) {
      return new AiProviderError("OPENAI", "NOT_CONFIGURED", message, false);
    }
    if (status === 402) {
      return new AiProviderError(
        "OPENAI",
        "INSUFFICIENT_BALANCE",
        message,
        false,
      );
    }
    if ([400, 404, 422].includes(status ?? 0)) {
      return new AiProviderError("OPENAI", "INVALID_REQUEST", message, false);
    }
    if (status === 429) {
      return new AiProviderError("OPENAI", "RATE_LIMITED", message);
    }
    if (status === 408 || (status !== undefined && status >= 500)) {
      return new AiProviderError("OPENAI", "UNAVAILABLE", message);
    }
    if (status === undefined) {
      // No status at all means the request never reached DeepSeek (network
      // failure, DNS, timeout) rather than an API-level rejection.
      return new AiProviderError("OPENAI", "UNAVAILABLE", message);
    }
    return new AiProviderError("OPENAI", "UNKNOWN", message, false);
  }
}

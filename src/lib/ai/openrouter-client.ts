import "server-only";

import {
  DEFAULT_DECIDER_MODEL,
  decisionRequestSchema,
  OPENROUTER_DECISIONS_ENDPOINT,
  type DecisionQuestionsMap,
  type DecisionState,
} from "@/lib/ai/decision-schemas";
import {
  mapOpenRouterHttpError,
  OpenRouterDeciderError,
} from "@/lib/ai/errors";
import {
  validateDecisionResponse,
  type ValidatedDecisionResponse,
} from "@/lib/ai/response-validator";

const MAX_ATTEMPTS = 3;
const BASE_BACKOFF_MS = 400;
const MAX_BACKOFF_MS = 4000;
const REQUEST_TIMEOUT_MS = 20_000;

export function getOpenRouterConfig(): {
  apiKey: string;
  model: string;
} | null {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim() || "";
  if (!apiKey) return null;
  const model = process.env.OPENROUTER_MODEL?.trim() || DEFAULT_DECIDER_MODEL;
  return { apiKey, model };
}

export function isOpenRouterConfigured(): boolean {
  return getOpenRouterConfig() !== null;
}

function logDecisionTelemetry(entry: {
  model: string;
  requestId: string | null;
  questionIds: string[];
  durationMs: number;
  outcome: "success" | "failure";
  errorCode?: string;
  httpStatus?: number | null;
  attempts: number;
}) {
  // Never log API keys or full private document state.
  console.info(
    JSON.stringify({
      scope: "openrouter.decisions",
      model: entry.model,
      requestId: entry.requestId,
      questionIds: entry.questionIds,
      durationMs: Math.round(entry.durationMs),
      outcome: entry.outcome,
      attempts: entry.attempts,
      ...(entry.errorCode ? { errorCode: entry.errorCode } : {}),
      ...(entry.httpStatus !== undefined ? { httpStatus: entry.httpStatus } : {}),
    }),
  );
}

function computeBackoffMs(attempt: number, retryAfterHeader: string | null): number {
  if (retryAfterHeader) {
    const parsedSeconds = Number(retryAfterHeader);
    if (Number.isFinite(parsedSeconds) && parsedSeconds > 0) {
      return Math.min(Math.round(parsedSeconds * 1000), 5000);
    }
  }
  const exp = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** (attempt - 1));
  const jitter = Math.floor(Math.random() * 150);
  return exp + jitter;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readErrorDetail(response: Response): Promise<string | undefined> {
  try {
    const text = await response.text();
    if (!text) return undefined;
    try {
      const parsed = JSON.parse(text) as { error?: { message?: string } | string; message?: string };
      if (typeof parsed.error === "string") return parsed.error;
      if (parsed.error && typeof parsed.error === "object" && typeof parsed.error.message === "string") {
        return parsed.error.message;
      }
      if (typeof parsed.message === "string") return parsed.message;
    } catch {
      return text.slice(0, 240);
    }
  } catch {
    return undefined;
  }
  return undefined;
}

/**
 * Calls OpenRouter's Decisions API (`POST https://openrouter.ai/api/v1/decisions`)
 * exclusively using Perplexity Decider V1.3 (never Chat Completions).
 * Uses bounded exponential backoff for retryable 429/502/network failures.
 */
export async function callOpenRouterDecisions(params: {
  state: DecisionState;
  questions: DecisionQuestionsMap;
  modelOverride?: string;
  maxAttempts?: number;
}): Promise<ValidatedDecisionResponse> {
  const config = getOpenRouterConfig();
  if (!config) {
    throw new OpenRouterDeciderError({
      code: "MISSING_API_KEY",
      retryable: false,
      message: "OPENROUTER_API_KEY is not configured on the server.",
    });
  }

  const model = params.modelOverride?.trim() || config.model;
  const maxAttempts = Math.max(1, Math.min(MAX_ATTEMPTS, params.maxAttempts ?? MAX_ATTEMPTS));
  const questionIds = Object.keys(params.questions);
  const startedAt = performance.now();

  const parsedRequest = decisionRequestSchema.safeParse({
    model,
    state: params.state,
    questions: params.questions,
  });

  if (!parsedRequest.success) {
    throw new OpenRouterDeciderError({
      code: "INVALID_QUESTION_TYPE",
      httpStatus: 400,
      retryable: false,
      message:
        parsedRequest.error.issues[0]?.message ??
        "Decision request contains an invalid or disallowed question type.",
    });
  }

  const bodyJson = JSON.stringify(parsedRequest.data);
  const sourceTextForSpans =
    typeof params.state === "string" ? params.state : null;

  let lastError: OpenRouterDeciderError | null = null;
  let lastRequestId: string | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await fetch(OPENROUTER_DECISIONS_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: bodyJson,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        cache: "no-store",
      });

      const headerRequestId =
        response.headers.get("x-request-id") ??
        response.headers.get("openrouter-request-id") ??
        null;
      lastRequestId = headerRequestId;

      if (!response.ok) {
        const detail = await readErrorDetail(response);
        const mapped = mapOpenRouterHttpError(
          response.status,
          headerRequestId,
          detail,
        );
        lastError = mapped;

        if (mapped.retryable && attempt < maxAttempts) {
          const waitMs = computeBackoffMs(
            attempt,
            response.headers.get("retry-after"),
          );
          await sleep(waitMs);
          continue;
        }

        logDecisionTelemetry({
          model,
          requestId: headerRequestId,
          questionIds,
          durationMs: performance.now() - startedAt,
          outcome: "failure",
          errorCode: mapped.code,
          httpStatus: mapped.httpStatus,
          attempts: attempt,
        });
        throw mapped;
      }

      let rawBody: unknown;
      try {
        rawBody = await response.json();
      } catch {
        throw new OpenRouterDeciderError({
          code: "INVALID_RESPONSE",
          httpStatus: response.status,
          requestId: headerRequestId,
          retryable: false,
          message: "OpenRouter returned invalid JSON.",
        });
      }

      const validated = validateDecisionResponse({
        rawBody,
        questions: parsedRequest.data.questions,
        headerRequestId,
        sourceTextForSpans,
      });

      logDecisionTelemetry({
        model: validated.model ?? model,
        requestId: validated.requestId,
        questionIds,
        durationMs: performance.now() - startedAt,
        outcome: "success",
        attempts: attempt,
      });

      return validated;
    } catch (error) {
      if (error instanceof OpenRouterDeciderError) {
        lastError = error;
        if (!error.retryable || attempt >= maxAttempts) {
          throw error;
        }
        await sleep(computeBackoffMs(attempt, null));
        continue;
      }

      const isTimeout =
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError");
      const wrapped = new OpenRouterDeciderError({
        code: isTimeout ? "TIMEOUT" : "NETWORK_ERROR",
        requestId: lastRequestId,
        retryable: true,
        message: isTimeout
          ? "OpenRouter Decisions API request timed out."
          : "Network error contacting OpenRouter Decisions API.",
      });
      lastError = wrapped;

      if (attempt < maxAttempts) {
        await sleep(computeBackoffMs(attempt, null));
        continue;
      }

      logDecisionTelemetry({
        model,
        requestId: lastRequestId,
        questionIds,
        durationMs: performance.now() - startedAt,
        outcome: "failure",
        errorCode: wrapped.code,
        attempts: attempt,
      });
      throw wrapped;
    }
  }

  throw (
    lastError ??
    new OpenRouterDeciderError({
      code: "UPSTREAM_FAILURE",
      retryable: false,
      message: "OpenRouter Decisions API request failed after retries.",
    })
  );
}

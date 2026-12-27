import "server-only";

import { classifyUserIntent } from "@/lib/ai/decider";
import {
  USER_INTENT_CRITERIA,
  type UserIntentKey,
} from "@/lib/ai/decision-schemas";
import { OpenRouterDeciderError } from "@/lib/ai/errors";
import { isOpenRouterConfigured } from "@/lib/ai/openrouter-client";

export type PlaybookId =
  | "warranty"
  | "cancellation"
  | "document_lookup"
  | "reminder"
  | "general_help"
  | "clarification";

export const MANUAL_CONTINUATION_INTENTS: Array<{
  intent: UserIntentKey;
  label: string;
}> = [
  { intent: "warranty_check", label: "Check warranty" },
  { intent: "claim_draft", label: "Prepare claim draft" },
  { intent: "renewal_query", label: "Check renewals" },
  { intent: "cancellation_draft", label: "Prepare cancellation draft" },
  { intent: "document_lookup", label: "Find documents" },
  { intent: "create_reminder", label: "Create reminder" },
];

export function mapIntentToPlaybook(intent: UserIntentKey): PlaybookId {
  switch (intent) {
    case "warranty_check":
    case "claim_draft":
      return "warranty";
    case "renewal_query":
    case "cancellation_draft":
      return "cancellation";
    case "document_lookup":
      return "document_lookup";
    case "create_reminder":
      return "reminder";
    case "general_help":
      return "general_help";
    case "needs_clarification":
      return "clarification";
  }
}

export function isValidIntentKey(value: string): value is UserIntentKey {
  return value in USER_INTENT_CRITERIA;
}

export interface RouteIntentResult {
  ok: true;
  aiMode: "live" | "manual";
  intentKey: UserIntentKey;
  playbook: PlaybookId;
  confidence: number | null;
  model: string | null;
  requestId: string | null;
  isCancellation: {
    answered: boolean;
    probabilityTrue: number | null;
  };
}

export interface RouteIntentFailure {
  ok: false;
  aiMode: "failed" | "unconfigured";
  code: string;
  message: string;
  retryable: boolean;
  requestId: string | null;
  model: string | null;
}

/**
 * Routes a user request to a closed intent key mapped to a fixed code playbook.
 * Never allows arbitrary model-generated tool names or unvalidated strings.
 */
export async function routeUserIntent(params: {
  message: string;
  manualIntent?: UserIntentKey | null;
}): Promise<RouteIntentResult | RouteIntentFailure> {
  if (params.manualIntent && isValidIntentKey(params.manualIntent)) {
    return {
      ok: true,
      aiMode: "manual",
      intentKey: params.manualIntent,
      playbook: mapIntentToPlaybook(params.manualIntent),
      confidence: null,
      model: null,
      requestId: null,
      isCancellation: { answered: false, probabilityTrue: null },
    };
  }

  if (!isOpenRouterConfigured()) {
    return {
      ok: false,
      aiMode: "unconfigured",
      code: "MISSING_API_KEY",
      message:
        "OPENROUTER_API_KEY is not configured on the server. Choose a manual workflow below to continue.",
      retryable: false,
      requestId: null,
      model: null,
    };
  }

  try {
    const result = await classifyUserIntent(params.message, { maxAttempts: 1 });
    const rawKey = result.intentKey;

    if (
      result.intent.status !== "answered" ||
      result.intent.type !== "choice" ||
      !rawKey ||
      !isValidIntentKey(rawKey)
    ) {
      return {
        ok: true,
        aiMode: "live",
        intentKey: "needs_clarification",
        playbook: "clarification",
        confidence: null,
        model: result.model,
        requestId: result.requestId,
        isCancellation: {
          answered: result.isCancellation.answered,
          probabilityTrue: result.isCancellation.probabilityTrue,
        },
      };
    }

    return {
      ok: true,
      aiMode: "live",
      intentKey: rawKey,
      playbook: mapIntentToPlaybook(rawKey),
      confidence: result.intent.confidence,
      model: result.model,
      requestId: result.requestId,
      isCancellation: {
        answered: result.isCancellation.answered,
        probabilityTrue: result.isCancellation.probabilityTrue,
      },
    };
  } catch (err) {
    if (err instanceof OpenRouterDeciderError) {
      return {
        ok: false,
        aiMode: "failed",
        code: err.code,
        message: err.message,
        retryable: err.retryable || err.code === "RATE_LIMITED",
        requestId: err.requestId,
        model: null,
      };
    }
    return {
      ok: false,
      aiMode: "failed",
      code: "UPSTREAM_FAILURE",
      message:
        "OpenRouter could not be reached. Retry or choose a manual workflow below.",
      retryable: true,
      requestId: null,
      model: null,
    };
  }
}

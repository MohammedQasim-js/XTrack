import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import * as z from "zod";

import { runAgentOrchestrator } from "@/lib/agent/orchestrator";
import {
  checkAgentRateLimit,
  recordAgentCall,
} from "@/lib/ai/rate-limiter";
import { isOpenRouterConfigured } from "@/lib/ai/openrouter-client";
import { ServiceError } from "@/server/services/errors";
import { requireServiceUser } from "@/server/services/session";

const requestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(2, { error: "Enter a short question about your vault." })
    .max(1000, { error: "Keep prompts under 1,000 characters." }),
  selectedVaultItemId: z.uuid().nullable().optional(),
  manualIntent: z
    .enum([
      "warranty_check",
      "claim_draft",
      "renewal_query",
      "cancellation_draft",
      "document_lookup",
      "create_reminder",
      "general_help",
      "needs_clarification",
    ])
    .nullable()
    .optional(),
  reminderDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
});

/**
 * Authenticated endpoint for XTrack's single central stateful orchestrator.
 * - Live OpenRouter Decider V1.3 classification runs ONLY when `manualIntent`
 *   is not provided, guarded by a per-user cooldown (10s) and window (5/min, 20/hr).
 * - Manual continuation and product-disambiguation follow-ups bypass OpenRouter
 *   so users stay productive even when rate-limited or offline.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireServiceUser();

    const body = await request.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid prompt.",
          code: "VALIDATION_ERROR",
        },
        { status: 400 },
      );
    }

    const usesLiveAi = !parsed.data.manualIntent && isOpenRouterConfigured();
    let cooldownSeconds = 10;

    if (usesLiveAi) {
      const rateCheck = checkAgentRateLimit(user.id);
      cooldownSeconds = rateCheck.cooldownSeconds;
      if (!rateCheck.allowed) {
        return NextResponse.json(
          {
            error: rateCheck.reason,
            code: "RATE_LIMITED",
            retryAfterSeconds: rateCheck.retryAfterSeconds,
            cooldownSeconds: rateCheck.cooldownSeconds,
          },
          {
            status: 429,
            headers: {
              "Retry-After": String(rateCheck.retryAfterSeconds),
            },
          },
        );
      }
      recordAgentCall(user.id);
    }

    const result = await runAgentOrchestrator(
      {
        userId: user.id,
        message: parsed.data.message,
        selectedVaultItemId: parsed.data.selectedVaultItemId ?? null,
        manualIntent: parsed.data.manualIntent ?? null,
        reminderDate: parsed.data.reminderDate ?? null,
      },
      usesLiveAi ? cooldownSeconds : 0,
    );

    revalidatePath("/agent");
    revalidatePath("/overview");
    revalidatePath("/drafts");
    revalidatePath("/timeline");
    if (parsed.data.selectedVaultItemId) {
      revalidatePath(`/vault/${parsed.data.selectedVaultItemId}`);
    }

    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof ServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode },
      );
    }
    return NextResponse.json(
      { error: "Unable to process agent request.", code: "AGENT_ERROR" },
      { status: 500 },
    );
  }
}

import { NextResponse, type NextRequest } from "next/server";
import * as z from "zod";

import { classifyUserIntent } from "@/lib/ai/decider";
import { OpenRouterDeciderError } from "@/lib/ai/errors";
import { isOpenRouterConfigured } from "@/lib/ai/openrouter-client";
import { ServiceError } from "@/server/services/errors";
import { requireServiceUser } from "@/server/services/session";

const requestSchema = z.object({
  message: z.string().trim().min(1, { error: "Enter a request message." }).max(2000),
});

/**
 * Authenticated, read-only user intent classification powered by Perplexity
 * Decider V1.3 through OpenRouter. Never writes to Supabase.
 */
export async function POST(request: NextRequest) {
  try {
    await requireServiceUser();

    if (!isOpenRouterConfigured()) {
      return NextResponse.json(
        {
          error: "OPENROUTER_API_KEY is not configured on the server.",
          code: "MISSING_API_KEY",
        },
        { status: 503 },
      );
    }

    const body = await request.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid request payload.",
          code: "VALIDATION_ERROR",
        },
        { status: 400 },
      );
    }

    const result = await classifyUserIntent(parsed.data.message);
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
    if (error instanceof OpenRouterDeciderError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.httpStatus ?? 502 },
      );
    }
    return NextResponse.json(
      { error: "Unable to classify intent.", code: "UPSTREAM_FAILURE" },
      { status: 500 },
    );
  }
}

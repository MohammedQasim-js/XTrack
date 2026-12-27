import { NextResponse, type NextRequest } from "next/server";
import * as z from "zod";

import { classifyDocumentWithDecider } from "@/lib/ai/classification";
import { assessDocumentEvidence } from "@/lib/ai/decider";
import { OpenRouterDeciderError } from "@/lib/ai/errors";
import { isOpenRouterConfigured } from "@/lib/ai/openrouter-client";
import { getDocumentById } from "@/server/services/documents-service";
import { ServiceError } from "@/server/services/errors";
import { requireServiceUser } from "@/server/services/session";

const requestSchema = z.object({
  documentId: z.uuid({ error: "Invalid document ID." }),
});

/**
 * Authenticated, read-only document classification and evidence sufficiency
 * assessment via Perplexity Decider V1.3. Never writes directly to Supabase.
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

    const doc = await getDocumentById(parsed.data.documentId);
    if (!doc) {
      return NextResponse.json(
        { error: "Document not found.", code: "NOT_FOUND" },
        { status: 404 },
      );
    }

    if (!doc.extracted_text || !doc.extracted_text.trim()) {
      return NextResponse.json(
        {
          error:
            "This document has no extracted text yet. Run PDF.js/Tesseract processing first.",
          code: "NO_EXTRACTED_TEXT",
        },
        { status: 422 },
      );
    }

    const [classification, assessment] = await Promise.all([
      classifyDocumentWithDecider(doc.extracted_text),
      assessDocumentEvidence(doc.extracted_text),
    ]);

    return NextResponse.json(
      {
        documentId: doc.id,
        classification,
        assessment,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      },
    );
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
      { error: "Unable to assess document evidence.", code: "UPSTREAM_FAILURE" },
      { status: 500 },
    );
  }
}

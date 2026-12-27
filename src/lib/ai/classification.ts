import "server-only";

import {
  DECIDER_CATEGORY_TO_DB_ENUM,
  DOCUMENT_CLASSIFICATION_CRITERIA,
  type DeciderDocumentCategoryKey,
  type DecisionState,
} from "@/lib/ai/decision-schemas";
import { callOpenRouterDecisions } from "@/lib/ai/openrouter-client";
import type { DocumentTypeValue } from "@/lib/supabase/database.types";

export interface DocumentClassificationResult {
  status: "classified" | "unanswered";
  requestId: string | null;
  model: string | null;
  deciderCategory: DeciderDocumentCategoryKey | null;
  dbCategory: DocumentTypeValue | null;
  probabilities: Record<string, number> | null;
  confidence: number | null;
  unansweredReason?: string;
}

/**
 * Classifies a document using Perplexity Decider V1.3 `choice` question and
 * maps the returned label to XTrack's fixed PostgreSQL document_type enum.
 */
export async function classifyDocumentWithDecider(
  state: DecisionState,
): Promise<DocumentClassificationResult> {
  const response = await callOpenRouterDecisions({
    state,
    questions: {
      document_category: {
        type: "choice",
        instructions: "Classify the document into the single best matching category.",
        criteria: { ...DOCUMENT_CLASSIFICATION_CRITERIA },
      },
    },
  });

  const answer = response.answers.document_category;
  if (answer.status !== "answered" || answer.type !== "choice") {
    return {
      status: "unanswered",
      requestId: response.requestId,
      model: response.model,
      deciderCategory: null,
      dbCategory: null,
      probabilities: null,
      confidence: null,
      unansweredReason:
        answer.status === "unanswered"
          ? answer.reason
          : "Unexpected response type for document classification.",
    };
  }

  const key = answer.choice as DeciderDocumentCategoryKey;
  const mapped = DECIDER_CATEGORY_TO_DB_ENUM[key];
  if (!mapped) {
    return {
      status: "unanswered",
      requestId: response.requestId,
      model: response.model,
      deciderCategory: null,
      dbCategory: null,
      probabilities: answer.probabilities,
      confidence: answer.confidence,
      unansweredReason: "Provider returned an unmapped category key.",
    };
  }

  return {
    status: "classified",
    requestId: response.requestId,
    model: response.model,
    deciderCategory: key,
    dbCategory: mapped,
    probabilities: answer.probabilities,
    confidence: answer.confidence,
  };
}

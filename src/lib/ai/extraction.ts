import "server-only";

import { isUnsupportedQuestionError } from "@/lib/ai/errors";
import { callOpenRouterDecisions } from "@/lib/ai/openrouter-client";
import type { SpanTuple } from "@/lib/ai/response-validator";

export interface LocatedTextField {
  questionId: string;
  value: string | null;
  values: string[];
  sourceText: string | null;
  span: SpanTuple | null;
  spans: Array<SpanTuple | null>;
  confidence: number | null;
  confidences: Array<number | null>;
  pNull: number | null;
  status: "answered" | "unanswered";
  reason?: string;
}

export interface DocumentTextExtractionResult {
  supported: boolean;
  requestId: string | null;
  model: string | null;
  exactSourceText: string;
  fields: {
    merchant: LocatedTextField;
    product_name: LocatedTextField;
    purchase_date: LocatedTextField;
    warranty_wording: LocatedTextField;
    billing_amount: LocatedTextField;
    billing_interval: LocatedTextField;
    next_renewal_date: LocatedTextField;
  };
  unsupportedReason?: string;
}

function emptyField(questionId: string, reason: string): LocatedTextField {
  return {
    questionId,
    value: null,
    values: [],
    sourceText: null,
    span: null,
    spans: [],
    confidence: null,
    confidences: [],
    pNull: null,
    status: "unanswered",
    reason,
  };
}

/**
 * Locates explicit wording from exact document text (never inline images)
 * using `extract_text` and `multi_extract_text` ONLY — no `extract_number`,
 * `extract_date`, `extract_datetime`, `multi_extract_number`, or
 * `multi_extract_date`.
 *
 * Preserves the exact `sourceText` sent to the API so returned character spans
 * remain valid against that string. Gracefully reports `supported: false` if
 * the model endpoint returns HTTP 400 for extraction question types.
 */
export async function locateDocumentFieldsWithDecider(
  exactSourceText: string,
): Promise<DocumentTextExtractionResult> {
  const questions = {
    merchant: {
      type: "extract_text" as const,
      instructions: "Locate the exact merchant, seller, or provider name if explicitly stated.",
    },
    product_name: {
      type: "extract_text" as const,
      instructions: "Locate the exact product or subscription plan name if explicitly stated.",
    },
    purchase_date: {
      type: "extract_text" as const,
      instructions: "Locate the exact purchase date or invoice date wording as written in the document.",
    },
    warranty_wording: {
      type: "multi_extract_text" as const,
      instructions: "Locate explicit warranty duration, coverage, or start-condition wording snippets.",
    },
    billing_amount: {
      type: "extract_text" as const,
      instructions: "Locate the exact total amount paid or recurring billing amount wording including currency.",
    },
    billing_interval: {
      type: "extract_text" as const,
      instructions: "Locate the exact subscription billing interval wording (e.g., monthly, yearly) if stated.",
    },
    next_renewal_date: {
      type: "extract_text" as const,
      instructions: "Locate the exact next renewal or next billing date wording as written if stated.",
    },
  };

  try {
    const response = await callOpenRouterDecisions({
      state: exactSourceText,
      questions,
    });

    const toLocated = (id: keyof typeof questions): LocatedTextField => {
      const answer = response.answers[id];
      if (!answer || answer.status === "unanswered") {
        return emptyField(
          id,
          answer?.status === "unanswered" ? answer.reason : "Missing answer.",
        );
      }
      if (answer.type === "extract_text") {
        return {
          questionId: id,
          value: answer.value,
          values: answer.value !== null ? [answer.value] : [],
          sourceText: answer.sourceText,
          span: answer.span,
          spans: answer.span ? [answer.span] : [],
          confidence: answer.confidence,
          confidences: answer.confidence !== null ? [answer.confidence] : [],
          pNull: answer.pNull,
          status: "answered",
        };
      }
      if (answer.type === "multi_extract_text") {
        const firstVal = answer.values[0] ?? null;
        const firstSpan = answer.spans[0] ?? null;
        const firstSnippet =
          firstSpan !== null
            ? exactSourceText.slice(firstSpan[0], firstSpan[1])
            : firstVal;
        return {
          questionId: id,
          value: firstVal,
          values: answer.values,
          sourceText: firstSnippet,
          span: firstSpan,
          spans: answer.spans,
          confidence: answer.confidences[0] ?? answer.confidence,
          confidences: answer.confidences,
          pNull: null,
          status: "answered",
        };
      }
      return emptyField(id, `Unexpected answer type "${answer.type}".`);
    };

    return {
      supported: true,
      requestId: response.requestId,
      model: response.model,
      exactSourceText,
      fields: {
        merchant: toLocated("merchant"),
        product_name: toLocated("product_name"),
        purchase_date: toLocated("purchase_date"),
        warranty_wording: toLocated("warranty_wording"),
        billing_amount: toLocated("billing_amount"),
        billing_interval: toLocated("billing_interval"),
        next_renewal_date: toLocated("next_renewal_date"),
      },
    };
  } catch (error) {
    if (isUnsupportedQuestionError(error)) {
      const reason = error instanceof Error ? error.message : "Extraction question type unsupported.";
      return {
        supported: false,
        requestId: null,
        model: null,
        exactSourceText,
        unsupportedReason: reason,
        fields: {
          merchant: emptyField("merchant", reason),
          product_name: emptyField("product_name", reason),
          purchase_date: emptyField("purchase_date", reason),
          warranty_wording: emptyField("warranty_wording", reason),
          billing_amount: emptyField("billing_amount", reason),
          billing_interval: emptyField("billing_interval", reason),
          next_renewal_date: emptyField("next_renewal_date", reason),
        },
      };
    }
    throw error;
  }
}

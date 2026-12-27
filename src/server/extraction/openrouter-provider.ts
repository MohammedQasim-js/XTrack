import "server-only";

import {
  DECIDER_CATEGORY_TO_DB_ENUM,
  DOCUMENT_CLASSIFICATION_CRITERIA,
  EVIDENCE_TRIAGE_RUBRIC,
  type DeciderDocumentCategoryKey,
  type DecisionQuestionsMap,
} from "@/lib/ai/decision-schemas";
import { isUnsupportedQuestionError, OpenRouterDeciderError } from "@/lib/ai/errors";
import { callOpenRouterDecisions } from "@/lib/ai/openrouter-client";
import type { SpanTuple, ValidatedAnswer } from "@/lib/ai/response-validator";
import { deterministicRuleExtractor } from "@/server/extraction/deterministic-extractor";
import type {
  ExtractedFieldCandidate,
  ExtractedPageInput,
  ExtractionProvider,
  ExtractionResult,
} from "@/server/extraction/types";

interface PageOffset {
  page: ExtractedPageInput;
  start: number;
  end: number;
}

function buildIndexedDocumentText(pages: ExtractedPageInput[]): {
  text: string;
  offsets: PageOffset[];
} {
  const offsets: PageOffset[] = [];
  let cursor = 0;
  const parts: string[] = [];

  for (let i = 0; i < pages.length; i += 1) {
    const page = pages[i];
    const start = cursor;
    parts.push(page.text);
    cursor += page.text.length;
    offsets.push({ page, start, end: cursor });
    if (i < pages.length - 1) {
      parts.push("\n\n");
      cursor += 2;
    }
  }

  return { text: parts.join(""), offsets };
}

function mapGlobalSpanToPage(
  span: SpanTuple | null,
  offsets: PageOffset[],
): {
  pageNumber: number | null;
  characterStart: number | null;
  characterEnd: number | null;
  method: ExtractedPageInput["method"];
} {
  const fallbackMethod = offsets[0]?.page.method ?? "pdf-text";
  if (!span) {
    return {
      pageNumber: null,
      characterStart: null,
      characterEnd: null,
      method: fallbackMethod,
    };
  }
  const [gStart, gEnd] = span;
  const match = offsets.find((o) => gStart >= o.start && gEnd <= o.end);
  if (!match) {
    return {
      pageNumber: null,
      characterStart: null,
      characterEnd: null,
      method: fallbackMethod,
    };
  }
  return {
    pageNumber: match.page.pageNumber,
    characterStart: gStart - match.start,
    characterEnd: gEnd - match.start,
    method: match.page.method,
  };
}

function toNoulSummary(answer: ValidatedAnswer | undefined): {
  answered: boolean;
  probabilityTrue: number | null;
} {
  if (
    answer &&
    answer.status === "answered" &&
    (answer.type === "noul" || answer.type === "predicate")
  ) {
    return { answered: true, probabilityTrue: answer.probabilityTrue };
  }
  return { answered: false, probabilityTrue: null };
}

function toScoreSummary(answer: ValidatedAnswer | undefined): {
  answered: boolean;
  score: number | null;
} {
  if (answer && answer.status === "answered" && answer.type === "score") {
    return { answered: true, score: answer.score };
  }
  return { answered: false, score: null };
}

const JUDGEMENT_QUESTIONS: DecisionQuestionsMap = {
  document_category: {
    type: "choice",
    instructions: "Classify the document into the single best matching category.",
    criteria: { ...DOCUMENT_CLASSIFICATION_CRITERIA },
  },
  mentions_warranty: {
    type: "noul",
    instructions: "Does the document explicitly mention a warranty?",
  },
  has_clear_renewal_date: {
    type: "noul",
    instructions: "Does the document contain a clearly stated renewal date?",
  },
  evidence_sufficient: {
    type: "noul",
    instructions: "Is the supplied evidence sufficient for the next assessment?",
  },
  review_triage_score: {
    type: "score",
    instructions:
      "Rate how complete the readable evidence is for human review triage only. Do not score claim eligibility or warranty success probability.",
    criteria: [...EVIDENCE_TRIAGE_RUBRIC],
  },
};

const EXTRACTION_QUESTIONS: DecisionQuestionsMap = {
  merchant: {
    type: "extract_text",
    instructions:
      "Locate the exact merchant, seller, or provider name if explicitly stated.",
  },
  product_name: {
    type: "extract_text",
    instructions:
      "Locate the exact product or subscription plan name if explicitly stated.",
  },
  purchase_date: {
    type: "extract_text",
    instructions:
      "Locate the exact purchase date or invoice date wording as written in the document.",
  },
  warranty_wording: {
    type: "multi_extract_text",
    instructions:
      "Locate explicit warranty duration, coverage, or start-condition wording snippets.",
  },
  billing_amount: {
    type: "extract_text",
    instructions:
      "Locate the exact total amount paid or recurring billing amount wording including currency.",
  },
  billing_interval: {
    type: "extract_text",
    instructions:
      "Locate the exact subscription billing interval wording (e.g., monthly, yearly) if stated.",
  },
  next_renewal_date: {
    type: "extract_text",
    instructions:
      "Locate the exact next renewal or next billing date wording as written if stated.",
  },
};

/**
 * OpenRouter Perplexity Decider V1.3 extraction provider.
 * Batches classification, noul/score judgements, and text-extraction questions
 * into ONE single `/api/v1/decisions` request (3x fewer calls, avoiding `:free`
 * rate limits). Falls back to judgement-only if HTTP 400 rejects extraction
 * types, and preserves OCR + deterministic rules on any API failure.
 */
export const openRouterExtractionProvider: ExtractionProvider = {
  name: "perplexity-decider-v1.3+rules",

  async extract(input): Promise<ExtractionResult> {
    const baseResult = await deterministicRuleExtractor.extract(input);
    const { text: exactSourceText, offsets } = buildIndexedDocumentText(
      input.pages,
    );

    if (!exactSourceText.trim()) {
      return {
        ...baseResult,
        aiMetadata: {
          enabled: true,
          model: null,
          requestId: null,
          extractionSupported: null,
          fallbackUsed: true,
          fallbackReason: "Empty extracted text.",
        },
      };
    }

    try {
      let extractionSupported = true;
      let fallbackReason: string | undefined;
      let response;

      try {
        response = await callOpenRouterDecisions({
          state: exactSourceText,
          questions: { ...JUDGEMENT_QUESTIONS, ...EXTRACTION_QUESTIONS },
        });
      } catch (err) {
        if (!isUnsupportedQuestionError(err)) throw err;
        extractionSupported = false;
        fallbackReason =
          err instanceof Error
            ? err.message
            : "Extraction question types unsupported on selected model.";
        response = await callOpenRouterDecisions({
          state: exactSourceText,
          questions: JUDGEMENT_QUESTIONS,
        });
      }

      const categoryAnswer = response.answers.document_category;
      const deciderCategory =
        categoryAnswer?.status === "answered" &&
        categoryAnswer.type === "choice"
          ? (categoryAnswer.choice as DeciderDocumentCategoryKey)
          : null;
      const dbCategory = deciderCategory
        ? (DECIDER_CATEGORY_TO_DB_ENUM[deciderCategory] ?? null)
        : null;

      const mergedEvidence: ExtractedFieldCandidate[] = [...baseResult.evidence];
      const mergedFields = { ...baseResult.fields };

      if (extractionSupported) {
        const mappings: Array<{
          questionId: string;
          targetField: ExtractedFieldCandidate["fieldName"];
        }> = [
          { questionId: "merchant", targetField: "merchant" },
          { questionId: "product_name", targetField: "product_name" },
          { questionId: "purchase_date", targetField: "purchase_date" },
          { questionId: "warranty_wording", targetField: "warranty_duration" },
          { questionId: "billing_amount", targetField: "billing_amount" },
          { questionId: "billing_interval", targetField: "billing_interval" },
          { questionId: "next_renewal_date", targetField: "next_renewal_date" },
        ];

        for (const { questionId, targetField } of mappings) {
          const answer = response.answers[questionId];
          if (!answer || answer.status !== "answered") continue;

          let value: string | null = null;
          let span: SpanTuple | null = null;
          let snippet: string | null = null;
          let confidence: number | null = null;

          if (answer.type === "extract_text") {
            value = answer.value;
            span = answer.span;
            snippet = answer.sourceText;
            confidence = answer.confidence;
          } else if (answer.type === "multi_extract_text") {
            value = answer.values[0] ?? null;
            span = answer.spans[0] ?? null;
            snippet =
              span !== null ? exactSourceText.slice(span[0], span[1]) : value;
            confidence = answer.confidences[0] ?? answer.confidence;
          }

          if (!value) continue;

          const existingIdx = mergedEvidence.findIndex(
            (e) => e.fieldName === targetField,
          );
          const pageSpan = mapGlobalSpanToPage(span, offsets);

          if (existingIdx !== -1) {
            const existing = mergedEvidence[existingIdx];
            if (
              existing.rawValue &&
              existing.rawValue.trim().toLowerCase() !==
                value.trim().toLowerCase()
            ) {
              mergedEvidence[existingIdx] = {
                ...existing,
                reviewStatus: "conflicting",
                isAmbiguous: true,
                clarificationPrompt: `Two sources disagree for this field ("${existing.rawValue}" vs "${value}"). Confirm which wording is accurate.`,
                clarificationOptions: [existing.rawValue, value],
              };
            }
            continue;
          }

          mergedFields[targetField] = value;
          mergedEvidence.push({
            fieldName: targetField,
            rawValue: value,
            normalisedValue: null,
            sourceText: snippet,
            pageNumber: pageSpan.pageNumber,
            characterStart: pageSpan.characterStart,
            characterEnd: pageSpan.characterEnd,
            extractionMethod: pageSpan.method,
            confidence,
            reviewStatus: "pending",
            isAmbiguous: false,
            clarificationPrompt: null,
            clarificationOptions: null,
          });
        }
      }

      return {
        providerName: extractionSupported
          ? this.name
          : `${deterministicRuleExtractor.name}+decider-judgements`,
        fields: mergedFields,
        evidence: mergedEvidence,
        aiMetadata: {
          enabled: true,
          model: response.model,
          requestId: response.requestId,
          extractionSupported,
          fallbackUsed: !extractionSupported,
          ...(fallbackReason ? { fallbackReason } : {}),
          classification: {
            status: dbCategory ? "classified" : "unanswered",
            deciderCategory,
            dbCategory,
            confidence:
              categoryAnswer?.status === "answered"
                ? categoryAnswer.confidence
                : null,
            probabilities:
              categoryAnswer?.status === "answered" &&
              categoryAnswer.type === "choice"
                ? categoryAnswer.probabilities
                : null,
          },
          evidenceAssessment: {
            mentionsWarranty: toNoulSummary(response.answers.mentions_warranty),
            hasClearRenewalDate: toNoulSummary(
              response.answers.has_clear_renewal_date,
            ),
            evidenceSufficient: toNoulSummary(
              response.answers.evidence_sufficient,
            ),
            reviewTriageScore: toScoreSummary(
              response.answers.review_triage_score,
            ),
          },
        },
      };
    } catch (error) {
      const reason =
        error instanceof OpenRouterDeciderError
          ? `${error.code}: ${error.message}`
          : "OpenRouter request failed; preserved OCR text and rule-based candidates.";

      return {
        ...baseResult,
        aiMetadata: {
          enabled: true,
          model: null,
          requestId:
            error instanceof OpenRouterDeciderError ? error.requestId : null,
          extractionSupported: null,
          fallbackUsed: true,
          fallbackReason: reason,
        },
      };
    }
  },
};

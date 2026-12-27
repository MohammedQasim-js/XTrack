import "server-only";

import {
  EVIDENCE_TRIAGE_RUBRIC,
  USER_INTENT_CRITERIA,
  type DecisionQuestionsMap,
  type DecisionState,
  type UserIntentKey,
} from "@/lib/ai/decision-schemas";
import { callOpenRouterDecisions } from "@/lib/ai/openrouter-client";
import type { ValidatedAnswer } from "@/lib/ai/response-validator";

export async function decideQuestions(params: {
  state: DecisionState;
  questions: DecisionQuestionsMap;
}) {
  return callOpenRouterDecisions(params);
}

export interface IntentClassificationResult {
  requestId: string | null;
  model: string | null;
  intent: ValidatedAnswer & {
    status: "answered" | "unanswered";
  };
  intentKey: UserIntentKey | null;
  isCancellation: {
    answered: boolean;
    probabilityTrue: number | null;
    reason?: string;
  };
}

/**
 * Classifies a user request with `choice` and checks cancellation intent with
 * `noul`. Never converts an unanswered result into `false` or permission to act.
 */
export async function classifyUserIntent(
  userRequest: string,
  options?: { maxAttempts?: number },
): Promise<IntentClassificationResult> {
  const response = await callOpenRouterDecisions({
    state: userRequest,
    maxAttempts: options?.maxAttempts,
    questions: {
      intent: {
        type: "choice",
        instructions: "Classify the user's request.",
        criteria: { ...USER_INTENT_CRITERIA },
      },
      is_cancellation_request: {
        type: "noul",
        instructions: "Is the user requesting a cancellation?",
      },
    },
  });

  const intentAnswer = response.answers.intent;
  const cancelAnswer = response.answers.is_cancellation_request;

  const intentKey =
    intentAnswer.status === "answered" && intentAnswer.type === "choice"
      ? (intentAnswer.choice as UserIntentKey)
      : null;

  return {
    requestId: response.requestId,
    model: response.model,
    intent: intentAnswer,
    intentKey,
    isCancellation:
      cancelAnswer.status === "answered" &&
      (cancelAnswer.type === "noul" || cancelAnswer.type === "predicate")
        ? {
            answered: true,
            probabilityTrue: cancelAnswer.probabilityTrue,
          }
        : {
            answered: false,
            probabilityTrue: null,
            reason:
              cancelAnswer.status === "unanswered"
                ? cancelAnswer.reason
                : "Unexpected answer format.",
          },
  };
}

export interface EvidenceAssessmentResult {
  requestId: string | null;
  model: string | null;
  mentionsWarranty: ValidatedAnswer;
  hasClearRenewalDate: ValidatedAnswer;
  evidenceSufficient: ValidatedAnswer;
  /**
   * Ordered review-triage score ONLY (0–3).
   * NEVER interpret as claim eligibility or warranty success probability.
   */
  reviewTriageScore: ValidatedAnswer;
}

/**
 * Structured `noul` + triage `score` assessment over exact document text
 * (or compatible multimodal state for image-based judgement questions only).
 */
export async function assessDocumentEvidence(
  state: DecisionState,
): Promise<EvidenceAssessmentResult> {
  const response = await callOpenRouterDecisions({
    state,
    questions: {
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
        instructions:
          "Is the supplied evidence sufficient for the next assessment?",
      },
      review_triage_score: {
        type: "score",
        instructions:
          "Rate how complete the readable evidence is for human review triage only. Do not score claim eligibility or warranty success probability.",
        criteria: [...EVIDENCE_TRIAGE_RUBRIC],
      },
    },
  });

  return {
    requestId: response.requestId,
    model: response.model,
    mentionsWarranty: response.answers.mentions_warranty,
    hasClearRenewalDate: response.answers.has_clear_renewal_date,
    evidenceSufficient: response.answers.evidence_sufficient,
    reviewTriageScore: response.answers.review_triage_score,
  };
}

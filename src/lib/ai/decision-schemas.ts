import "server-only";

import * as z from "zod";

import type { DocumentTypeValue } from "@/lib/supabase/database.types";

/**
 * Allowed OpenRouter Decisions API question types for XTrack.
 * Intentionally excludes extract_number, extract_date, extract_datetime,
 * multi_extract_number, and multi_extract_date — XTrack parses numeric values,
 * dates, currencies, and billing intervals deterministically in app code.
 */
export const ALLOWED_DECISION_QUESTION_TYPES = [
  "noul",
  "predicate",
  "choice",
  "score",
  "extract_text",
  "multi_extract_text",
] as const;

export type AllowedDecisionQuestionType =
  (typeof ALLOWED_DECISION_QUESTION_TYPES)[number];

export const noulQuestionSchema = z.object({
  type: z.literal("noul"),
  instructions: z.string().min(1),
});

export const predicateQuestionSchema = z.object({
  type: z.literal("predicate"),
  instructions: z.string().min(1),
});

export const choiceQuestionSchema = z.object({
  type: z.literal("choice"),
  instructions: z.string().min(1),
  criteria: z.record(z.string().min(1), z.string().min(1)),
});

export const scoreQuestionSchema = z.object({
  type: z.literal("score"),
  instructions: z.string().min(1),
  criteria: z.array(z.string().min(1)).min(2),
});

export const extractTextQuestionSchema = z.object({
  type: z.literal("extract_text"),
  instructions: z.string().min(1),
});

export const multiExtractTextQuestionSchema = z.object({
  type: z.literal("multi_extract_text"),
  instructions: z.string().min(1),
});

export const decisionQuestionSchema = z.discriminatedUnion("type", [
  noulQuestionSchema,
  predicateQuestionSchema,
  choiceQuestionSchema,
  scoreQuestionSchema,
  extractTextQuestionSchema,
  multiExtractTextQuestionSchema,
]);

export type DecisionQuestion = z.infer<typeof decisionQuestionSchema>;
export type DecisionQuestionsMap = Record<string, DecisionQuestion>;

/**
 * State can be plain text (preferred for extract_text / multi_extract_text so
 * character spans remain exact) or multimodal parts for compatible judgements.
 */
export const decisionStatePartSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("text"),
    text: z.string(),
  }),
  z.object({
    type: z.literal("image_url"),
    image_url: z.object({
      url: z.url(),
    }),
  }),
]);

export const decisionStateSchema = z.union([
  z.string(),
  z.array(decisionStatePartSchema).min(1),
]);

export type DecisionState = z.infer<typeof decisionStateSchema>;

export const decisionRequestSchema = z.object({
  model: z.string().min(1),
  state: decisionStateSchema,
  questions: z.record(z.string().min(1), decisionQuestionSchema),
});

export type DecisionRequest = z.infer<typeof decisionRequestSchema>;

/* -------------------------------------------------------------------------- */
/* Canonical XTrack Choice Criteria & Enum Mappings                           */
/* -------------------------------------------------------------------------- */

export const USER_INTENT_CRITERIA = {
  warranty_check: "User wants to check a product warranty.",
  claim_draft: "User wants a warranty claim draft.",
  renewal_query: "User wants subscription renewal information.",
  cancellation_draft: "User wants a cancellation request draft.",
  document_lookup: "User wants to find a document.",
  create_reminder: "User wants to create a reminder.",
  general_help: "General product assistance.",
  needs_clarification: "The request is ambiguous or insufficient.",
} as const;

export type UserIntentKey = keyof typeof USER_INTENT_CRITERIA;

export const DOCUMENT_CLASSIFICATION_CRITERIA = {
  purchase_receipt:
    "Point-of-sale or online purchase receipt confirming an item bought and amount paid.",
  invoice:
    "Formal billing invoice with invoice number, itemized charges, or payment terms.",
  warranty_card:
    "Short warranty card or registration slip stating warranty duration or coverage for a product.",
  warranty_policy:
    "Full warranty policy document detailing coverage, exclusions, and claim rules.",
  subscription_notice:
    "Recurring subscription renewal notice, billing alert, or cancellation terms notice.",
  other:
    "Any document that does not clearly fit receipt, invoice, warranty, or subscription notice categories.",
} as const;

export type DeciderDocumentCategoryKey =
  keyof typeof DOCUMENT_CLASSIFICATION_CRITERIA;

/**
 * Explicit mapping from Decider choice keys to XTrack's fixed database enum.
 */
export const DECIDER_CATEGORY_TO_DB_ENUM: Record<
  DeciderDocumentCategoryKey,
  DocumentTypeValue
> = {
  purchase_receipt: "purchase-receipt",
  invoice: "invoice",
  warranty_card: "warranty-card",
  warranty_policy: "warranty-policy",
  subscription_notice: "subscription-renewal-notice",
  other: "other",
};

/**
 * Ordered review-triage rubric ONLY.
 * IMPORTANT: Never interpret this score as claim eligibility or warranty
 * success probability.
 */
export const EVIDENCE_TRIAGE_RUBRIC = [
  "0: No usable facts present; manual document upload or entry is required.",
  "1: Minimal text present with major missing or unreadable details.",
  "2: Partial facts present; several fields need clarification or confirmation.",
  "3: Most core facts are explicitly readable and ready for human verification.",
] as const;

export const DEFAULT_DECIDER_MODEL = "perplexity/pplx-decider-v1.3:free";
export const OPENROUTER_DECISIONS_ENDPOINT =
  "https://openrouter.ai/api/v1/decisions";

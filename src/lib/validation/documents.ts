import * as z from "zod";

import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  MAX_DOCUMENT_BYTES,
  PROCESSING_STATES,
} from "@/lib/supabase/config";

export const documentTypeSchema = z.enum([
  "purchase-receipt",
  "invoice",
  "warranty-card",
  "warranty-policy",
  "subscription-renewal-notice",
  "other",
]);

export const documentProcessingStatusSchema = z.enum(PROCESSING_STATES);

export const documentIdSchema = z.uuid({ error: "Invalid document ID." });

export const CANDIDATE_FIELD_NAMES = [
  "merchant",
  "product_name",
  "invoice_number",
  "purchase_date",
  "amount",
  "currency",
  "warranty_duration",
  "warranty_coverage",
  "warranty_start_condition",
  "subscription_provider",
  "billing_amount",
  "billing_interval",
  "next_renewal_date",
  "cancellation_terms",
] as const;

export type CandidateFieldName = (typeof CANDIDATE_FIELD_NAMES)[number];

export const documentUploadMetaSchema = z.object({
  documentType: documentTypeSchema.default("other"),
  fileName: z.string().trim().min(1, { error: "File name is required." }),
  mimeType: z.enum(ALLOWED_DOCUMENT_MIME_TYPES, {
    error: "Only PDF, JPG, and PNG documents are supported.",
  }),
  sizeBytes: z
    .number()
    .int()
    .positive({ error: "Uploaded file is empty." })
    .max(MAX_DOCUMENT_BYTES, { error: "File must be 10 MB or smaller." }),
  sha256: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[0-9a-f]{64}$/, { error: "Invalid SHA-256 digest." }),
  pageCount: z.number().int().positive().nullable().optional(),
  imageWidth: z.number().int().positive().nullable().optional(),
  imageHeight: z.number().int().positive().nullable().optional(),
});

export const updateDocumentSchema = z.object({
  id: documentIdSchema,
  documentType: documentTypeSchema.optional(),
  processingStatus: documentProcessingStatusSchema.optional(),
  extractedText: z.string().nullable().optional(),
  pageCount: z.number().int().positive().nullable().optional(),
});

export const extractedPageSchema = z.object({
  pageNumber: z.number().int().positive(),
  text: z.string(),
  method: z.enum(["pdf-text", "pdf-ocr", "image-ocr"]),
  confidence: z.number().min(0).max(100).nullable().optional(),
  qualityWarning: z.string().max(400).nullable().optional(),
});

export const completeProcessingSchema = z.object({
  extractionMethod: z.enum(["pdf-text", "pdf-ocr", "image-ocr", "mixed"]),
  pageCount: z.number().int().positive().max(100),
  ocrConfidence: z.number().min(0).max(100).nullable().optional(),
  qualityWarning: z.string().max(500).nullable().optional(),
  pages: z.array(extractedPageSchema).min(1).max(100),
  processingMs: z.number().nonnegative().optional(),
  engine: z.string().max(120).optional(),
});

export const failProcessingSchema = z.object({
  errorCode: z
    .enum([
      "UNREADABLE_PDF",
      "PASSWORD_PROTECTED",
      "EMPTY_OCR_RESULT",
      "POOR_IMAGE_QUALITY",
      "TESSERACT_FAILURE",
      "PREVIEW_LOAD_FAILED",
      "UNKNOWN",
    ])
    .default("UNKNOWN"),
  message: z.string().trim().min(1).max(600),
});

export const reviewEvidenceActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("confirm"),
    evidenceId: z.uuid().optional(),
    fieldName: z.enum(CANDIDATE_FIELD_NAMES),
    value: z.string().trim().min(1, { error: "Enter a value before confirming." }),
    note: z.string().trim().max(400).optional(),
  }),
  z.object({
    action: z.literal("mark_unclear"),
    evidenceId: z.uuid().optional(),
    fieldName: z.enum(CANDIDATE_FIELD_NAMES),
    note: z.string().trim().max(400).optional(),
  }),
]);

export const confirmToVaultSchema = z.object({
  itemType: z.enum(["product", "subscription"]),
  name: z.string().trim().min(1, { error: "Item name is required to save to Vault." }).max(160),
  existingVaultItemId: z.uuid().nullable().optional(),
});

import * as z from "zod";

import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  MAX_DOCUMENT_BYTES,
} from "@/lib/supabase/config";

export const documentTypeSchema = z.enum([
  "receipt",
  "warranty",
  "renewal-notice",
  "invoice",
  "cancellation-notice",
  "other",
]);

export const documentProcessingStatusSchema = z.enum([
  "uploaded",
  "processing",
  "processed",
  "needs-review",
  "failed",
]);

export const documentIdSchema = z.uuid({ error: "Invalid document ID." });

export const documentUploadMetaSchema = z.object({
  documentType: documentTypeSchema.default("other"),
  fileName: z.string().trim().min(1, { error: "File name is required." }),
  mimeType: z.enum(ALLOWED_DOCUMENT_MIME_TYPES, {
    error: "Supported formats: PDF, PNG, JPG, HEIC, or WEBP.",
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
});

export const updateDocumentSchema = z.object({
  id: documentIdSchema,
  documentType: documentTypeSchema.optional(),
  processingStatus: documentProcessingStatusSchema.optional(),
  extractedText: z.string().nullable().optional(),
  pageCount: z.number().int().positive().nullable().optional(),
});

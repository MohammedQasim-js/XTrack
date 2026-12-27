import "server-only";

import { createHash, randomUUID } from "node:crypto";
import * as z from "zod";

import {
  FileValidationError,
  inspectUploadedDocument,
} from "@/lib/documents/file-validator";
import {
  buildDocumentStoragePath,
  MAX_DOCUMENT_BYTES,
  sanitizeFileName,
  SUPABASE_DOCUMENTS_BUCKET,
} from "@/lib/supabase/config";
import type {
  BillingCycleValue,
  Database,
  DocumentRow,
  DocumentTypeValue,
  EvidenceRow,
  Json,
  VaultItemRow,
} from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  completeProcessingSchema,
  confirmToVaultSchema,
  documentIdSchema,
  documentUploadMetaSchema,
  failProcessingSchema,
  reviewEvidenceActionSchema,
  updateDocumentSchema,
} from "@/lib/validation/documents";
import {
  calculateNextRenewal,
  calculateWarrantyStatus,
  getLocalIsoDateInTimezone,
  isValidIsoDate,
} from "@/lib/rules";
import { getExtractionProvider } from "@/server/extraction";
import { mapPostgresError, ServiceError } from "@/server/services/errors";
import {
  normalizeVaultItemRow,
  syncDeadlinesForVaultItem,
} from "@/server/services/rules-sync";
import { requireServiceUser } from "@/server/services/session";

const DOCUMENT_COLUMNS =
  "id, user_id, storage_path, file_name, mime_type, size_bytes, sha256, document_type, processing_status, extracted_text, page_count, extraction_method, ocr_confidence, quality_warning, processing_error, processing_metadata, image_width, image_height, created_at, updated_at";

const EVIDENCE_COLUMNS =
  "id, user_id, document_id, vault_item_id, field_name, raw_value, normalised_value, source_text, page_number, character_start, character_end, confidence, review_status, extraction_model, extraction_method, is_ambiguous, clarification_prompt, clarification_options, confirmed_by, confirmed_at, created_at, updated_at";

function appendStateHistory(
  existing: { [key: string]: Json | undefined } | null | undefined,
  status: string,
  extra?: Record<string, Json | undefined>,
): { [key: string]: Json | undefined } {
  const base = existing && typeof existing === "object" ? { ...existing } : {};
  const prior = Array.isArray(base.state_history) ? base.state_history : [];
  return {
    ...base,
    ...extra,
    state_history: [
      ...prior,
      { status, at: new Date().toISOString() },
    ],
  };
}

function parseIsoDateOrNull(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return isValidIsoDate(trimmed) ? trimmed : null;
}

function parseAmountOrNull(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[^0-9.,-]/g, "").replace(/,/g, "");
  if (!cleaned) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function parseCurrencyOrNull(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const upper = raw.trim().toUpperCase();
  if (/^[A-Z]{3}$/.test(upper)) return upper;
  if (upper === "$") return "USD";
  if (upper === "€") return "EUR";
  if (upper === "£") return "GBP";
  if (upper === "₹") return "INR";
  return null;
}

function parseWarrantyMonthsOrNull(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const match = raw.match(/\b(\d{1,3})\s*[-–]?\s*(month|months|year|years|yr|yrs)\b/i);
  if (!match) return null;
  const count = Number(match[1]);
  if (!Number.isFinite(count) || count < 0) return null;
  return /year|yr/i.test(match[2]) ? count * 12 : count;
}

export async function listDocuments(): Promise<DocumentRow[]> {
  const user = await requireServiceUser();
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("documents")
    .select(DOCUMENT_COLUMNS)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    throw mapPostgresError(error, "listing documents");
  }

  return (data ?? []) as DocumentRow[];
}

export async function getDocumentById(id: string): Promise<DocumentRow | null> {
  const user = await requireServiceUser();
  const parsedId = documentIdSchema.safeParse(id);
  if (!parsedId.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid document ID.", 400);
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("documents")
    .select(DOCUMENT_COLUMNS)
    .eq("id", parsedId.data)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    throw mapPostgresError(error, "loading document");
  }

  return (data as DocumentRow | null) ?? null;
}

export async function getDocumentWithEvidence(id: string): Promise<{
  document: DocumentRow;
  evidence: EvidenceRow[];
} | null> {
  const doc = await getDocumentById(id);
  if (!doc) return null;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("evidence")
    .select(EVIDENCE_COLUMNS)
    .eq("document_id", doc.id)
    .eq("user_id", doc.user_id)
    .order("created_at", { ascending: true });

  if (error) {
    throw mapPostgresError(error, "loading document evidence");
  }

  return {
    document: doc,
    evidence: (data ?? []) as EvidenceRow[],
  };
}

export async function uploadDocumentForCurrentUser(params: {
  file: File;
  documentType?: string;
}): Promise<DocumentRow> {
  const user = await requireServiceUser();
  const { file, documentType } = params;

  if (file.size <= 0) {
    throw new ServiceError("VALIDATION_ERROR", "Uploaded file is empty.", 400);
  }
  if (file.size > MAX_DOCUMENT_BYTES) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "File must be 10 MB or smaller.",
      400,
    );
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const safeName = sanitizeFileName(file.name);

  // Strict server-side validation: extension, magic-byte signature, MIME, PDF pages, image dimensions.
  let inspection;
  try {
    inspection = inspectUploadedDocument({
      fileName: safeName,
      declaredMime: file.type,
      bytes,
    });
  } catch (err) {
    if (err instanceof FileValidationError) {
      throw new ServiceError("VALIDATION_ERROR", err.message, 400);
    }
    throw new ServiceError("VALIDATION_ERROR", "Unable to inspect file.", 400);
  }

  const sha256 = createHash("sha256").update(bytes).digest("hex");

  const parsedMeta = documentUploadMetaSchema.safeParse({
    documentType: (documentType || "other") as DocumentTypeValue,
    fileName: safeName,
    mimeType: inspection.mimeType,
    sizeBytes: bytes.byteLength,
    sha256,
    pageCount: inspection.pageCount,
    imageWidth: inspection.imageWidth,
    imageHeight: inspection.imageHeight,
  });

  if (!parsedMeta.success) {
    const firstIssue = parsedMeta.error.issues[0]?.message ?? "Invalid file.";
    throw new ServiceError(
      "VALIDATION_ERROR",
      firstIssue,
      400,
      z.flattenError(parsedMeta.error).fieldErrors,
    );
  }

  const supabase = await createSupabaseServerClient();

  // Per-user duplicate protection via SHA-256 hash. Never silently merges.
  const { data: duplicate } = await supabase
    .from("documents")
    .select("id, file_name, processing_status")
    .eq("user_id", user.id)
    .eq("sha256", parsedMeta.data.sha256)
    .maybeSingle();

  if (duplicate) {
    throw new ServiceError(
      "DUPLICATE_DOCUMENT",
      `Duplicate file detected: identical content already exists in your vault as "${duplicate.file_name}". Open that document instead of uploading a duplicate.`,
      409,
    );
  }

  const documentId = randomUUID();
  const storagePath = buildDocumentStoragePath(
    user.id,
    documentId,
    parsedMeta.data.fileName,
  );

  const { error: uploadError } = await supabase.storage
    .from(SUPABASE_DOCUMENTS_BUCKET)
    .upload(storagePath, bytes, {
      contentType: parsedMeta.data.mimeType,
      upsert: false,
    });

  if (uploadError) {
    throw new ServiceError(
      "STORAGE_ERROR",
      "Could not upload file to private storage. Check bucket policies and try again.",
      500,
    );
  }

  const initialMetadata = appendStateHistory({}, "UPLOADED", {
    attempts: 0,
    original_extension: inspection.extension,
    initial_quality_warning: inspection.qualityWarning ?? null,
  });

  const { data: inserted, error: insertError } = await supabase
    .from("documents")
    .insert({
      id: documentId,
      user_id: user.id,
      storage_path: storagePath,
      file_name: parsedMeta.data.fileName,
      mime_type: parsedMeta.data.mimeType,
      size_bytes: parsedMeta.data.sizeBytes,
      sha256: parsedMeta.data.sha256,
      document_type: parsedMeta.data.documentType,
      processing_status: "UPLOADED",
      page_count: parsedMeta.data.pageCount ?? null,
      image_width: parsedMeta.data.imageWidth ?? null,
      image_height: parsedMeta.data.imageHeight ?? null,
      quality_warning: inspection.qualityWarning ?? null,
      processing_metadata: initialMetadata,
    })
    .select(DOCUMENT_COLUMNS)
    .single();

  if (insertError || !inserted) {
    await supabase.storage.from(SUPABASE_DOCUMENTS_BUCKET).remove([storagePath]);

    if (insertError?.code === "23505") {
      throw new ServiceError(
        "DUPLICATE_DOCUMENT",
        "An identical document already exists in your vault.",
        409,
      );
    }
    throw mapPostgresError(insertError ?? {}, "saving document metadata");
  }

  return inserted as DocumentRow;
}

export async function startDocumentProcessing(id: string): Promise<DocumentRow> {
  const doc = await getDocumentById(id);
  if (!doc) {
    throw new ServiceError("NOT_FOUND", "Document not found.", 404);
  }

  const priorAttempts =
    typeof doc.processing_metadata?.attempts === "number"
      ? doc.processing_metadata.attempts
      : 0;

  const metadata = appendStateHistory(doc.processing_metadata, "PROCESSING", {
    attempts: priorAttempts + 1,
    last_started_at: new Date().toISOString(),
  });

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("documents")
    .update({
      processing_status: "PROCESSING",
      processing_error: null,
      processing_metadata: metadata,
    })
    .eq("id", doc.id)
    .eq("user_id", doc.user_id)
    .select(DOCUMENT_COLUMNS)
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? {}, "starting document processing");
  }

  return data as DocumentRow;
}

export async function completeDocumentProcessing(
  id: string,
  rawPayload: unknown,
): Promise<{
  document: DocumentRow;
  evidence: EvidenceRow[];
  extractionProvider: string;
}> {
  const doc = await getDocumentById(id);
  if (!doc) {
    throw new ServiceError("NOT_FOUND", "Document not found.", 404);
  }

  const parsed = completeProcessingSchema.safeParse(rawPayload);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid extraction payload.",
      400,
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const { pages, extractionMethod, pageCount, ocrConfidence, qualityWarning, processingMs, engine } =
    parsed.data;

  const combinedText = pages
    .map((p) => `--- Page ${p.pageNumber} ---\n${p.text.trim()}`)
    .join("\n\n")
    .trim();

  const totalChars = pages.reduce((acc, p) => acc + p.text.trim().length, 0);
  if (totalChars === 0) {
    await failDocumentProcessing(id, {
      errorCode: "EMPTY_OCR_RESULT",
      message:
        "No readable text could be extracted from this document. Try uploading a clearer scan or image.",
    });
    throw new ServiceError(
      "VALIDATION_ERROR",
      "No readable text was found. Document marked as OCR_FAILED.",
      422,
    );
  }

  const provider = getExtractionProvider();
  const extraction = await provider.extract({
    documentType: doc.document_type,
    fileName: doc.file_name,
    pages,
  });

  const supabase = await createSupabaseServerClient();

  // Remove only prior UNCONFIRMED rows on retry so user-confirmed facts are preserved.
  const { error: cleanupError } = await supabase
    .from("evidence")
    .delete()
    .eq("document_id", doc.id)
    .eq("user_id", doc.user_id)
    .neq("review_status", "confirmed");

  if (cleanupError) {
    throw mapPostgresError(cleanupError, "refreshing candidate evidence");
  }

  const { data: alreadyConfirmed } = await supabase
    .from("evidence")
    .select("field_name")
    .eq("document_id", doc.id)
    .eq("user_id", doc.user_id)
    .eq("review_status", "confirmed");

  const confirmedNames = new Set((alreadyConfirmed ?? []).map((r) => r.field_name));
  const rowsToInsert = extraction.evidence
    .filter((candidate) => !confirmedNames.has(candidate.fieldName))
    .map((candidate) => ({
      user_id: doc.user_id,
      document_id: doc.id,
      vault_item_id: null,
      field_name: candidate.fieldName,
      raw_value: candidate.rawValue,
      normalised_value: candidate.normalisedValue,
      source_text: candidate.sourceText,
      page_number: candidate.pageNumber,
      // Never fabricate spans: null stays null when exact substring offset isn't found.
      character_start: candidate.characterStart,
      character_end: candidate.characterEnd,
      confidence: candidate.confidence,
      review_status: candidate.reviewStatus,
      extraction_model: extraction.providerName,
      extraction_method: candidate.extractionMethod,
      is_ambiguous: candidate.isAmbiguous,
      clarification_prompt: candidate.clarificationPrompt,
      clarification_options: candidate.clarificationOptions,
    }));

  if (rowsToInsert.length > 0) {
    const { error: insertEvidenceError } = await supabase
      .from("evidence")
      .insert(rowsToInsert);

    if (insertEvidenceError) {
      throw mapPostgresError(insertEvidenceError, "saving extracted evidence");
    }
  }

  // Record EXTRACTED step in state history, then rest at NEEDS_REVIEW until user confirms.
  const warnings = Array.from(
    new Set(
      [
        doc.quality_warning,
        qualityWarning,
        ...pages.map((p) => p.qualityWarning),
      ].filter((w): w is string => Boolean(w && w.trim())),
    ),
  );
  const combinedWarning = warnings.length > 0 ? warnings.join(" ") : null;

  let metadata = appendStateHistory(doc.processing_metadata, "EXTRACTED", {
    extraction_provider: extraction.providerName,
    engine: engine ?? null,
    processing_ms: processingMs ?? null,
    ocr_confidence: ocrConfidence ?? null,
    pages_summary: pages.map((p) => ({
      pageNumber: p.pageNumber,
      method: p.method,
      charCount: p.text.trim().length,
      confidence: p.confidence ?? null,
    })),
    extracted_field_count: extraction.evidence.length,
    ...(extraction.aiMetadata
      ? { ai_assessment: extraction.aiMetadata as unknown as Json }
      : {}),
  });
  metadata = appendStateHistory(metadata, "NEEDS_REVIEW");

  const { data: updatedDoc, error: updateError } = await supabase
    .from("documents")
    .update({
      processing_status: "NEEDS_REVIEW",
      extracted_text: combinedText,
      page_count: pageCount,
      extraction_method: extractionMethod,
      ocr_confidence: ocrConfidence ?? null,
      quality_warning: combinedWarning,
      processing_error: null,
      processing_metadata: metadata,
    })
    .eq("id", doc.id)
    .eq("user_id", doc.user_id)
    .select(DOCUMENT_COLUMNS)
    .single();

  if (updateError || !updatedDoc) {
    throw mapPostgresError(updateError ?? {}, "updating document extraction state");
  }

  const { data: allEvidence } = await supabase
    .from("evidence")
    .select(EVIDENCE_COLUMNS)
    .eq("document_id", doc.id)
    .eq("user_id", doc.user_id)
    .order("created_at", { ascending: true });

  return {
    document: updatedDoc as DocumentRow,
    evidence: (allEvidence ?? []) as EvidenceRow[],
    extractionProvider: extraction.providerName,
  };
}

export async function failDocumentProcessing(
  id: string,
  rawPayload: unknown,
): Promise<DocumentRow> {
  const doc = await getDocumentById(id);
  if (!doc) {
    throw new ServiceError("NOT_FOUND", "Document not found.", 404);
  }

  const parsed = failProcessingSchema.safeParse(rawPayload);
  const errorCode = parsed.success ? parsed.data.errorCode : "UNKNOWN";
  const message = parsed.success
    ? parsed.data.message
    : "Processing failed. Please retry or upload a clearer file.";

  const metadata = appendStateHistory(doc.processing_metadata, "OCR_FAILED", {
    last_error_code: errorCode,
    last_error_at: new Date().toISOString(),
  });

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("documents")
    .update({
      processing_status: "OCR_FAILED",
      processing_error: message,
      processing_metadata: metadata,
    })
    .eq("id", doc.id)
    .eq("user_id", doc.user_id)
    .select(DOCUMENT_COLUMNS)
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? {}, "recording processing failure");
  }

  return data as DocumentRow;
}

export async function reviewDocumentEvidence(
  documentId: string,
  rawPayload: unknown,
): Promise<{
  document: DocumentRow;
  evidence: EvidenceRow[];
}> {
  const doc = await getDocumentById(documentId);
  if (!doc) {
    throw new ServiceError("NOT_FOUND", "Document not found.", 404);
  }

  const parsed = reviewEvidenceActionSchema.safeParse(rawPayload);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid review update.",
      400,
    );
  }

  const input = parsed.data;
  const supabase = await createSupabaseServerClient();

  if (input.action === "confirm") {
    const nowIso = new Date().toISOString();
    if (input.evidenceId) {
      const { error } = await supabase
        .from("evidence")
        .update({
          normalised_value: input.value,
          review_status: "confirmed",
          is_ambiguous: false,
          clarification_prompt: null,
          clarification_options: null,
          confirmed_by: doc.user_id,
          confirmed_at: nowIso,
        })
        .eq("id", input.evidenceId)
        .eq("document_id", doc.id)
        .eq("user_id", doc.user_id);

      if (error) throw mapPostgresError(error, "confirming evidence field");
    } else {
      // User manually supplied a missing field — never fabricate character spans or raw source snippets.
      const { error } = await supabase.from("evidence").insert({
        user_id: doc.user_id,
        document_id: doc.id,
        vault_item_id: null,
        field_name: input.fieldName,
        raw_value: input.value,
        normalised_value: input.value,
        source_text: input.note ?? null,
        page_number: null,
        character_start: null,
        character_end: null,
        confidence: null,
        review_status: "confirmed",
        extraction_model: null,
        extraction_method: "manual",
        is_ambiguous: false,
        confirmed_by: doc.user_id,
        confirmed_at: nowIso,
      });

      if (error) throw mapPostgresError(error, "saving manual evidence field");
    }
  } else {
    const note = input.note || "Marked as unclear by user; verify against original document.";
    if (input.evidenceId) {
      const { error } = await supabase
        .from("evidence")
        .update({
          review_status: "rejected",
          clarification_prompt: note,
          confirmed_by: null,
          confirmed_at: null,
        })
        .eq("id", input.evidenceId)
        .eq("document_id", doc.id)
        .eq("user_id", doc.user_id);

      if (error) throw mapPostgresError(error, "marking field as unclear");
    } else {
      const { error } = await supabase.from("evidence").insert({
        user_id: doc.user_id,
        document_id: doc.id,
        vault_item_id: null,
        field_name: input.fieldName,
        raw_value: null,
        normalised_value: null,
        source_text: null,
        page_number: null,
        character_start: null,
        character_end: null,
        confidence: null,
        review_status: "rejected",
        extraction_method: "manual",
        is_ambiguous: true,
        clarification_prompt: note,
      });

      if (error) throw mapPostgresError(error, "recording unclear field");
    }
  }

  const { data: rows, error: listErr } = await supabase
    .from("evidence")
    .select(EVIDENCE_COLUMNS)
    .eq("document_id", doc.id)
    .eq("user_id", doc.user_id)
    .order("created_at", { ascending: true });

  if (listErr) throw mapPostgresError(listErr, "reloading evidence");

  const evidence = (rows ?? []) as EvidenceRow[];
  const hasUnresolved = evidence.some(
    (row) =>
      row.review_status === "pending" ||
      row.review_status === "conflicting" ||
      row.review_status === "rejected",
  );
  const confirmedCount = evidence.filter(
    (row) => row.review_status === "confirmed",
  ).length;

  const nextStatus =
    !hasUnresolved && confirmedCount > 0 ? "CONFIRMED" : "NEEDS_REVIEW";

  const updatePayload: Database["public"]["Tables"]["documents"]["Update"] = {
    processing_status: nextStatus,
  };
  if (nextStatus !== doc.processing_status) {
    updatePayload.processing_metadata = appendStateHistory(
      doc.processing_metadata,
      nextStatus,
    );
  }

  const { data: updatedDoc, error: updateErr } = await supabase
    .from("documents")
    .update(updatePayload)
    .eq("id", doc.id)
    .eq("user_id", doc.user_id)
    .select(DOCUMENT_COLUMNS)
    .single();

  if (updateErr || !updatedDoc) {
    throw mapPostgresError(updateErr ?? {}, "updating document review state");
  }

  return {
    document: updatedDoc as DocumentRow,
    evidence,
  };
}

/**
 * Promotes strictly CONFIRMED evidence fields into a trusted `vault_items`
 * record. Unconfirmed, conflicting, or unclear fields are never copied.
 */
export async function confirmDocumentToVault(
  documentId: string,
  rawPayload: unknown,
): Promise<{
  document: DocumentRow;
  vaultItem: VaultItemRow;
}> {
  const doc = await getDocumentById(documentId);
  if (!doc) {
    throw new ServiceError("NOT_FOUND", "Document not found.", 404);
  }

  const parsed = confirmToVaultSchema.safeParse(rawPayload);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Check vault item details.",
      400,
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: evidenceRows, error: evErr } = await supabase
    .from("evidence")
    .select(EVIDENCE_COLUMNS)
    .eq("document_id", doc.id)
    .eq("user_id", doc.user_id);

  if (evErr) throw mapPostgresError(evErr, "reading confirmed evidence");

  const evidence = (evidenceRows ?? []) as EvidenceRow[];
  const conflicts = evidence.filter((r) => r.review_status === "conflicting");
  if (conflicts.length > 0) {
    throw new ServiceError(
      "CONFLICT",
      "Resolve conflicting or ambiguous fields before saving this document to My Vault.",
      409,
    );
  }

  const confirmedByField = new Map<string, string>();
  for (const row of evidence) {
    if (row.review_status === "confirmed") {
      const val = (row.normalised_value ?? row.raw_value ?? "").trim();
      if (val) confirmedByField.set(row.field_name, val);
    }
  }

  if (confirmedByField.size === 0) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Confirm at least one extracted field before creating a trusted vault record.",
      400,
    );
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("currency, timezone")
    .eq("id", doc.user_id)
    .maybeSingle();

  const defaultCurrency = profile?.currency ?? "USD";
  const userTimezone = profile?.timezone ?? "UTC";
  const asOfDate = getLocalIsoDateInTimezone(userTimezone);
  const amountRaw =
    parsed.data.itemType === "subscription"
      ? (confirmedByField.get("billing_amount") ?? confirmedByField.get("amount"))
      : (confirmedByField.get("amount") ?? confirmedByField.get("billing_amount"));

  const intervalRaw = confirmedByField.get("billing_interval")?.toLowerCase() ?? "";
  const billingCycle: BillingCycleValue | null =
    intervalRaw.includes("half-year") ||
    intervalRaw.includes("half year") ||
    intervalRaw.includes("semi-annual") ||
    intervalRaw.includes("semiannual") ||
    intervalRaw.includes("biannual") ||
    intervalRaw.includes("6 month")
      ? "half_yearly"
      : intervalRaw.includes("year") || intervalRaw.includes("annual")
        ? "yearly"
        : intervalRaw.includes("quarter")
          ? "quarterly"
          : intervalRaw.includes("week")
            ? "weekly"
            : intervalRaw.includes("month")
              ? "monthly"
              : null;

  const startRaw =
    confirmedByField.get("warranty_start_condition")?.toLowerCase() ?? "";
  const warrantyStartRule: VaultItemRow["warranty_start_rule"] =
    startRaw.includes("purchase")
      ? "purchase_date"
      : startRaw.includes("delivery")
        ? "delivery_date"
        : startRaw.includes("registration") || startRaw.includes("activation")
          ? "registration_date"
          : null;

  const purchaseDate = parseIsoDateOrNull(confirmedByField.get("purchase_date"));
  const warrantyDurationMonths = parseWarrantyMonthsOrNull(
    confirmedByField.get("warranty_duration"),
  );
  const nextRenewalCandidate = parseIsoDateOrNull(
    confirmedByField.get("next_renewal_date"),
  );

  const computedWarranty =
    parsed.data.itemType === "product"
      ? calculateWarrantyStatus({
          purchaseDate,
          warrantyDurationMonths,
          warrantyStartRule,
          asOfDate,
        })
      : null;

  const computedSub =
    parsed.data.itemType === "subscription"
      ? calculateNextRenewal({
          billingCycle,
          explicitNextRenewalDate: nextRenewalCandidate,
          asOfDate,
        })
      : null;

  const vaultFields = {
    document_id: doc.id,
    item_type: parsed.data.itemType,
    name: parsed.data.name,
    merchant:
      parsed.data.itemType === "subscription"
        ? (confirmedByField.get("subscription_provider") ??
          confirmedByField.get("merchant") ??
          null)
        : (confirmedByField.get("merchant") ??
          confirmedByField.get("subscription_provider") ??
          null),
    amount: parseAmountOrNull(amountRaw),
    currency:
      parseCurrencyOrNull(confirmedByField.get("currency")) ?? defaultCurrency,
    purchase_date: purchaseDate,
    warranty_duration_months: warrantyDurationMonths,
    warranty_start_rule:
      parsed.data.itemType === "product" ? warrantyStartRule : null,
    warranty_expiry_date: computedWarranty?.expiryDate ?? null,
    warranty_coverage_summary:
      parsed.data.itemType === "product"
        ? (confirmedByField.get("warranty_coverage") ?? null)
        : null,
    billing_cycle: parsed.data.itemType === "subscription" ? billingCycle : null,
    next_renewal_date:
      parsed.data.itemType === "subscription"
        ? (computedSub?.nextRenewalDate ?? nextRenewalCandidate)
        : null,
    cancellation_terms:
      parsed.data.itemType === "subscription"
        ? (confirmedByField.get("cancellation_terms") ?? null)
        : null,
    status: "active" as const,
  };

  let savedVaultItem: VaultItemRow;
  if (parsed.data.existingVaultItemId) {
    const { data, error } = await supabase
      .from("vault_items")
      .update(vaultFields)
      .eq("id", parsed.data.existingVaultItemId)
      .eq("user_id", doc.user_id)
      .select("*")
      .single();
    if (error || !data) throw mapPostgresError(error ?? {}, "updating vault item");
    savedVaultItem = normalizeVaultItemRow(data as VaultItemRow);
  } else {
    const { data, error } = await supabase
      .from("vault_items")
      .insert({ user_id: doc.user_id, ...vaultFields })
      .select("*")
      .single();
    if (error || !data) throw mapPostgresError(error ?? {}, "creating vault item");
    savedVaultItem = normalizeVaultItemRow(data as VaultItemRow);
  }

  // Link confirmed evidence rows to the trusted vault record.
  await supabase
    .from("evidence")
    .update({ vault_item_id: savedVaultItem.id })
    .eq("document_id", doc.id)
    .eq("user_id", doc.user_id)
    .eq("review_status", "confirmed");

  await syncDeadlinesForVaultItem({
    userId: doc.user_id,
    item: savedVaultItem,
    evidenceRows: evidence.map((row) =>
      row.review_status === "confirmed"
        ? { ...row, vault_item_id: savedVaultItem.id }
        : row,
    ),
    timezone: userTimezone,
  });

  const hasRemainingUnconfirmed = evidence.some(
    (r) => r.review_status === "pending" || r.review_status === "rejected",
  );
  const finalStatus = hasRemainingUnconfirmed ? "NEEDS_REVIEW" : "CONFIRMED";

  const { data: updatedDoc, error: docErr } = await supabase
    .from("documents")
    .update({
      processing_status: finalStatus,
      processing_metadata: appendStateHistory(
        doc.processing_metadata,
        finalStatus,
        { confirmed_vault_item_id: savedVaultItem.id },
      ),
    })
    .eq("id", doc.id)
    .eq("user_id", doc.user_id)
    .select(DOCUMENT_COLUMNS)
    .single();

  if (docErr || !updatedDoc) {
    throw mapPostgresError(docErr ?? {}, "updating document confirmation status");
  }

  return {
    document: updatedDoc as DocumentRow,
    vaultItem: savedVaultItem,
  };
}

export async function createSignedDocumentUrl(
  id: string,
  expiresInSeconds = 60,
): Promise<{ url: string; fileName: string; mimeType: string }> {
  const doc = await getDocumentById(id);
  if (!doc) {
    throw new ServiceError("NOT_FOUND", "Document not found.", 404);
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.storage
    .from(SUPABASE_DOCUMENTS_BUCKET)
    .createSignedUrl(doc.storage_path, expiresInSeconds);

  if (error || !data?.signedUrl) {
    throw new ServiceError(
      "STORAGE_ERROR",
      "Could not create a temporary preview link for this document.",
      500,
    );
  }

  return {
    url: data.signedUrl,
    fileName: doc.file_name,
    mimeType: doc.mime_type,
  };
}

export async function updateDocumentForCurrentUser(rawInput: unknown) {
  const user = await requireServiceUser();
  const parsed = updateDocumentSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Invalid document update payload.",
      400,
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const patch: Database["public"]["Tables"]["documents"]["Update"] = {};
  if (parsed.data.documentType !== undefined) {
    patch.document_type = parsed.data.documentType;
  }
  if (parsed.data.processingStatus !== undefined) {
    patch.processing_status = parsed.data.processingStatus;
  }
  if (parsed.data.extractedText !== undefined) {
    patch.extracted_text = parsed.data.extractedText;
  }
  if (parsed.data.pageCount !== undefined) {
    patch.page_count = parsed.data.pageCount;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("documents")
    .update(patch)
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select(DOCUMENT_COLUMNS)
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? {}, "updating document");
  }

  return data as DocumentRow;
}

export async function deleteDocumentForCurrentUser(id: string): Promise<void> {
  const doc = await getDocumentById(id);
  if (!doc) {
    throw new ServiceError("NOT_FOUND", "Document not found.", 404);
  }

  const supabase = await createSupabaseServerClient();
  const { error: deleteError } = await supabase
    .from("documents")
    .delete()
    .eq("id", doc.id)
    .eq("user_id", doc.user_id);

  if (deleteError) {
    throw mapPostgresError(deleteError, "deleting document");
  }

  await supabase.storage
    .from(SUPABASE_DOCUMENTS_BUCKET)
    .remove([doc.storage_path]);
}

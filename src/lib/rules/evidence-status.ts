/**
 * Canonical field-level evidence statuses for XTrack.
 *
 * Only VERIFIED or explicitly confirmed USER_PROVIDED values may be consumed
 * by deterministic business-rule calculations (warranty & renewal engines).
 */

export const CANONICAL_EVIDENCE_STATUSES = [
  "VERIFIED",
  "NEEDS_REVIEW",
  "MISSING",
  "CONFLICT",
  "USER_PROVIDED",
] as const;

export type CanonicalEvidenceStatus =
  (typeof CANONICAL_EVIDENCE_STATUSES)[number];

export interface EvidenceRecordLike {
  id: string;
  document_id?: string | null;
  vault_item_id?: string | null;
  field_name: string;
  raw_value?: string | null;
  normalised_value?: string | null;
  source_text?: string | null;
  page_number?: number | null;
  character_start?: number | null;
  character_end?: number | null;
  confidence?: number | null;
  review_status: "pending" | "confirmed" | "rejected" | "conflicting";
  extraction_method?: "pdf-text" | "pdf-ocr" | "image-ocr" | "manual" | null;
  is_ambiguous?: boolean;
  clarification_prompt?: string | null;
}

export type FieldProvenanceMap = Record<string, string | undefined>;

export interface ResolvedFieldEvidence {
  fieldName: string;
  status: CanonicalEvidenceStatus;
  trustedForRules: boolean;
  evidenceIds: string[];
  sourceText: string | null;
  rawValue: string | null;
  pageNumber: number | null;
  characterStart: number | null;
  characterEnd: number | null;
  extractionMethod: string | null;
  clarificationPrompt: string | null;
}

/**
 * Only VERIFIED (document-extracted & user-confirmed) or USER_PROVIDED
 * (manually entered & explicitly confirmed) values may feed rule calculations.
 */
export function isTrustedEvidenceStatus(
  status: CanonicalEvidenceStatus,
): boolean {
  return status === "VERIFIED" || status === "USER_PROVIDED";
}

export const EVIDENCE_FIELD_ALIASES: Record<string, string[]> = {
  name: ["name", "product_name"],
  merchant: ["merchant", "subscription_provider"],
  amount: ["amount", "billing_amount"],
  currency: ["currency"],
  purchase_date: ["purchase_date"],
  warranty_duration_months: ["warranty_duration_months", "warranty_duration"],
  warranty_start_rule: ["warranty_start_rule", "warranty_start_condition"],
  warranty_coverage_summary: ["warranty_coverage_summary", "warranty_coverage"],
  billing_cycle: ["billing_cycle", "billing_interval"],
  last_billing_date: ["last_billing_date"],
  next_renewal_date: ["next_renewal_date"],
  cancellation_terms: ["cancellation_terms"],
};

function hasPresentValue(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "number") return Number.isFinite(value);
  return true;
}

export function resolveFieldEvidenceStatus(params: {
  fieldName: string;
  value: unknown;
  evidenceRows: EvidenceRecordLike[];
  fieldProvenance?: FieldProvenanceMap | null;
}): ResolvedFieldEvidence {
  const aliases = EVIDENCE_FIELD_ALIASES[params.fieldName] ?? [params.fieldName];
  const matching = params.evidenceRows.filter((row) =>
    aliases.includes(row.field_name),
  );
  const evidenceIds = matching.map((row) => row.id);

  // 1. Any conflict blocks calculation immediately.
  const conflicting = matching.find((row) => row.review_status === "conflicting");
  if (conflicting) {
    return {
      fieldName: params.fieldName,
      status: "CONFLICT",
      trustedForRules: false,
      evidenceIds,
      sourceText: conflicting.source_text ?? null,
      rawValue: conflicting.raw_value ?? null,
      pageNumber: conflicting.page_number ?? null,
      characterStart: conflicting.character_start ?? null,
      characterEnd: conflicting.character_end ?? null,
      extractionMethod: conflicting.extraction_method ?? null,
      clarificationPrompt:
        conflicting.clarification_prompt ??
        "Conflicting values detected. Review the source document before using this field.",
    };
  }

  // 2. Confirmed evidence: document-backed => VERIFIED, manual => USER_PROVIDED.
  const confirmed = matching.find((row) => row.review_status === "confirmed");
  if (confirmed) {
    const isManual =
      !confirmed.extraction_method || confirmed.extraction_method === "manual";
    const status: CanonicalEvidenceStatus = isManual
      ? "USER_PROVIDED"
      : "VERIFIED";
    return {
      fieldName: params.fieldName,
      status,
      trustedForRules: true,
      evidenceIds: [confirmed.id],
      sourceText: confirmed.source_text ?? null,
      rawValue: confirmed.raw_value ?? null,
      pageNumber: confirmed.page_number ?? null,
      characterStart: confirmed.character_start ?? null,
      characterEnd: confirmed.character_end ?? null,
      extractionMethod: confirmed.extraction_method ?? null,
      clarificationPrompt: null,
    };
  }

  // 3. Pending extraction awaiting user review.
  const pending = matching.find((row) => row.review_status === "pending");
  if (pending) {
    return {
      fieldName: params.fieldName,
      status: "NEEDS_REVIEW",
      trustedForRules: false,
      evidenceIds,
      sourceText: pending.source_text ?? null,
      rawValue: pending.raw_value ?? null,
      pageNumber: pending.page_number ?? null,
      characterStart: pending.character_start ?? null,
      characterEnd: pending.character_end ?? null,
      extractionMethod: pending.extraction_method ?? null,
      clarificationPrompt:
        pending.clarification_prompt ??
        (pending.is_ambiguous
          ? "This value is ambiguous and requires confirmation."
          : "Extracted from a document; confirm before relying on it."),
    };
  }

  // 4. Value entered on the vault item without a document evidence row.
  if (hasPresentValue(params.value)) {
    const prov = params.fieldProvenance?.[params.fieldName];
    if (prov === "USER_PROVIDED") {
      return {
        fieldName: params.fieldName,
        status: "USER_PROVIDED",
        trustedForRules: true,
        evidenceIds: [],
        sourceText: null,
        rawValue: null,
        pageNumber: null,
        characterStart: null,
        characterEnd: null,
        extractionMethod: "manual",
        clarificationPrompt: null,
      };
    }

    return {
      fieldName: params.fieldName,
      status: "NEEDS_REVIEW",
      trustedForRules: false,
      evidenceIds,
      sourceText: null,
      rawValue: null,
      pageNumber: null,
      characterStart: null,
      characterEnd: null,
      extractionMethod: null,
      clarificationPrompt:
        "This value is unconfirmed. Confirm it as user-provided or link a verified document.",
    };
  }

  // 5. Rejected / unclear evidence with no replacement value.
  const rejected = matching.find((row) => row.review_status === "rejected");
  return {
    fieldName: params.fieldName,
    status: "MISSING",
    trustedForRules: false,
    evidenceIds,
    sourceText: rejected?.source_text ?? null,
    rawValue: rejected?.raw_value ?? null,
    pageNumber: rejected?.page_number ?? null,
    characterStart: rejected?.character_start ?? null,
    characterEnd: rejected?.character_end ?? null,
    extractionMethod: rejected?.extraction_method ?? null,
    clarificationPrompt: rejected?.clarification_prompt ?? null,
  };
}

import "server-only";

import type { CandidateFieldName } from "@/lib/validation/documents";

export type ExtractionMethod = "pdf-text" | "pdf-ocr" | "image-ocr";

export interface ExtractedPageInput {
  pageNumber: number;
  text: string;
  method: ExtractionMethod;
  /** 0–100 OCR confidence when provided by Tesseract.js, otherwise null. */
  confidence?: number | null;
  qualityWarning?: string | null;
}

export interface ExtractedFieldCandidate {
  fieldName: CandidateFieldName;
  rawValue: string | null;
  normalisedValue: string | null;
  sourceText: string | null;
  pageNumber: number | null;
  /** Exact 0-indexed offset inside the page text, or null when unavailable. */
  characterStart: number | null;
  /** Exact exclusive end offset inside the page text, or null when unavailable. */
  characterEnd: number | null;
  extractionMethod: ExtractionMethod;
  /** 0–1 confidence when reported by OCR; null when not available. */
  confidence: number | null;
  reviewStatus: "pending" | "conflicting";
  isAmbiguous: boolean;
  clarificationPrompt: string | null;
  clarificationOptions: string[] | null;
}

export interface ExtractionResult {
  providerName: string;
  fields: Record<CandidateFieldName, string | null>;
  evidence: ExtractedFieldCandidate[];
  aiMetadata?: {
    enabled: boolean;
    model: string | null;
    requestId: string | null;
    extractionSupported: boolean | null;
    fallbackUsed: boolean;
    fallbackReason?: string;
    classification?: {
      status: "classified" | "unanswered";
      deciderCategory: string | null;
      dbCategory: string | null;
      confidence: number | null;
      probabilities: Record<string, number> | null;
    };
    evidenceAssessment?: {
      mentionsWarranty: { answered: boolean; probabilityTrue: number | null };
      hasClearRenewalDate: { answered: boolean; probabilityTrue: number | null };
      evidenceSufficient: { answered: boolean; probabilityTrue: number | null };
      /** Ordered review-triage rubric ONLY — never claim eligibility/success probability. */
      reviewTriageScore: { answered: boolean; score: number | null };
    };
  };
}

export interface ExtractionProvider {
  readonly name: string;
  extract(input: {
    documentType: string;
    fileName: string;
    pages: ExtractedPageInput[];
  }): Promise<ExtractionResult>;
}

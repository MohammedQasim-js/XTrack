/**
 * Shared Supabase configuration and document ingestion constants.
 * Only public (anon) values are read here; privileged keys are never exposed.
 */
export const SUPABASE_DOCUMENTS_BUCKET = "xtrack-documents";
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_PDF_PAGES = 25;
export const MIN_IMAGE_DIMENSION = 100;
export const MAX_IMAGE_DIMENSION = 12000;
export const LOW_RES_IMAGE_WIDTH = 650;
export const LOW_OCR_CONFIDENCE = 60;

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const;

export const ALLOWED_DOCUMENT_EXTENSIONS = [
  ".pdf",
  ".jpg",
  ".jpeg",
  ".png",
] as const;

export type AllowedDocumentMimeType =
  (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number];

export const DOCUMENT_CATEGORIES = [
  { value: "purchase-receipt", label: "Purchase receipt" },
  { value: "invoice", label: "Invoice" },
  { value: "warranty-card", label: "Warranty card" },
  { value: "warranty-policy", label: "Warranty policy" },
  { value: "subscription-renewal-notice", label: "Subscription renewal notice" },
  { value: "other", label: "Other" },
] as const;

export type DocumentCategoryValue =
  (typeof DOCUMENT_CATEGORIES)[number]["value"];

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategoryValue, string> = {
  "purchase-receipt": "Purchase receipt",
  invoice: "Invoice",
  "warranty-card": "Warranty card",
  "warranty-policy": "Warranty policy",
  "subscription-renewal-notice": "Subscription renewal notice",
  other: "Other",
};

export const PROCESSING_STATES = [
  "UPLOADED",
  "PROCESSING",
  "EXTRACTED",
  "NEEDS_REVIEW",
  "CONFIRMED",
  "OCR_FAILED",
] as const;

export type ProcessingStateValue = (typeof PROCESSING_STATES)[number];

/**
 * Browser-safe env lookup. Only reads NEXT_PUBLIC_ prefixed variables so
 * server-only Secret env vars are never referenced in client bundles.
 */
export function getSupabasePublicEnv(): {
  url: string;
  anonKey: string;
} | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    "";

  if (!url || !anonKey) {
    return null;
  }

  return { url, anonKey };
}

/**
 * Server-only env lookup (for Server Components, Server Actions, Route
 * Handlers, and proxy.ts). Prefers non-public Secret variables (`SUPABASE_URL`,
 * `SUPABASE_ANON_KEY`, or `SUPABASE_PUBLISHABLE_KEY`) so they never enter the
 * browser bundle, and falls back to `NEXT_PUBLIC_SUPABASE_*` for local setups.
 */
export function getSupabaseServerEnv(): {
  url: string;
  anonKey: string;
} | null {
  const url =
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    "";
  const anonKey =
    process.env.SUPABASE_ANON_KEY?.trim() ||
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    "";

  if (!url || !anonKey) {
    return null;
  }

  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseServerEnv() !== null;
}

/**
 * Validates that a redirect target is a safe same-origin relative path.
 * Blocks protocol-relative URLs (`//evil.com`) and external origins.
 */
export function sanitizeNextPath(
  candidate: string | null | undefined,
  fallback = "/overview",
): string {
  if (!candidate || typeof candidate !== "string") return fallback;
  const trimmed = candidate.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\")
  ) {
    return fallback;
  }
  return trimmed;
}

/**
 * Sanitizes an uploaded filename so storage paths stay strictly flat under
 * `<user_id>/<document_id>/<filename>` with no path traversal segments.
 */
export function sanitizeFileName(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() ?? "document";
  const cleaned = base
    .replace(/\.\.+/g, ".")
    .replace(/[^a-zA-Z0-9._ -]/g, "_")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned || cleaned === "." || cleaned === "..") {
    return "document";
  }

  if (cleaned.length <= 120) return cleaned;
  const dot = cleaned.lastIndexOf(".");
  if (dot > 0 && cleaned.length - dot <= 12) {
    const ext = cleaned.slice(dot);
    return `${cleaned.slice(0, 120 - ext.length)}${ext}`;
  }
  return cleaned.slice(0, 120);
}

export function buildDocumentStoragePath(
  userId: string,
  documentId: string,
  fileName: string,
): string {
  return `${userId}/${documentId}/${fileName}`;
}

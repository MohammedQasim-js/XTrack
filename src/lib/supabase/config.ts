/**
 * Shared Supabase configuration and constants.
 * Only public (anon) values are read here; privileged keys are never exposed.
 */
export const SUPABASE_DOCUMENTS_BUCKET = "xtrack-documents";
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/heic",
  "image/webp",
] as const;

export type AllowedDocumentMimeType =
  (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number];

export function getSupabasePublicEnv(): {
  url: string;
  anonKey: string;
} | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) {
    return null;
  }

  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabasePublicEnv() !== null;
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
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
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

  // Cap length while preserving file extension.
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

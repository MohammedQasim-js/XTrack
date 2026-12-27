import "server-only";

import { createHash, randomUUID } from "node:crypto";
import * as z from "zod";

import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  buildDocumentStoragePath,
  MAX_DOCUMENT_BYTES,
  sanitizeFileName,
  SUPABASE_DOCUMENTS_BUCKET,
} from "@/lib/supabase/config";
import type {
  Database,
  DocumentRow,
  DocumentTypeValue,
} from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  documentIdSchema,
  documentUploadMetaSchema,
  updateDocumentSchema,
} from "@/lib/validation/documents";
import { mapPostgresError, ServiceError } from "@/server/services/errors";
import { requireServiceUser } from "@/server/services/session";

const DOCUMENT_COLUMNS =
  "id, user_id, storage_path, file_name, mime_type, size_bytes, sha256, document_type, processing_status, extracted_text, page_count, created_at, updated_at";

const EXT_TO_MIME: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  heic: "image/heic",
  webp: "image/webp",
};

function resolveAllowedMime(file: File): string {
  if (
    ALLOWED_DOCUMENT_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number],
    )
  ) {
    return file.type;
  }
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return EXT_TO_MIME[ext] ?? file.type;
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

  const safeName = sanitizeFileName(file.name);
  const mimeType = resolveAllowedMime(file);
  const bytes = Buffer.from(await file.arrayBuffer());
  const sha256 = createHash("sha256").update(bytes).digest("hex");

  const parsedMeta = documentUploadMetaSchema.safeParse({
    documentType: (documentType || "other") as DocumentTypeValue,
    fileName: safeName,
    mimeType,
    sizeBytes: bytes.byteLength,
    sha256,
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

  // Duplicate-document check per user before uploading to Storage.
  const { data: duplicate } = await supabase
    .from("documents")
    .select("id, file_name")
    .eq("user_id", user.id)
    .eq("sha256", parsedMeta.data.sha256)
    .maybeSingle();

  if (duplicate) {
    throw new ServiceError(
      "DUPLICATE_DOCUMENT",
      `This file matches an existing document in your vault (${duplicate.file_name}).`,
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
      processing_status: "uploaded",
    })
    .select(DOCUMENT_COLUMNS)
    .single();

  if (insertError || !inserted) {
    // Roll back orphaned Storage object if the DB insert fails (including race duplicates).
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

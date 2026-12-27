"use client";

import {
  ArrowRight,
  CircleAlert,
  ExternalLink,
  Eye,
  FileSearch,
  FileText,
  LoaderCircle,
  Play,
  RotateCcw,
  Search,
  Trash2,
  TriangleAlert,
  Upload,
  UploadCloud,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type DragEvent } from "react";

import { PrimaryButton, SecondaryButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { documentTypeIcons } from "@/components/workspace/asset-icons";
import {
  FilterSelect,
  SearchField,
  type FilterOption,
} from "@/components/workspace/controls";
import { WorkspacePanel } from "@/components/workspace/panel";
import {
  processDocumentPipeline,
  type ProcessProgress,
} from "@/lib/documents/client-processor";
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_CATEGORY_LABELS,
  PROCESSING_STATES,
} from "@/lib/supabase/config";
import type {
  DocumentProcessingStatus,
  DocumentRow,
  DocumentTypeValue,
} from "@/lib/supabase/database.types";
import { formatDate, formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { StatusTone } from "@/types";

export const PROCESSING_STATUS_META: Record<
  DocumentProcessingStatus,
  { label: string; tone: StatusTone }
> = {
  UPLOADED: { label: "UPLOADED", tone: "neutral" },
  PROCESSING: { label: "PROCESSING", tone: "info" },
  EXTRACTED: { label: "EXTRACTED", tone: "info" },
  NEEDS_REVIEW: { label: "NEEDS_REVIEW", tone: "warning" },
  CONFIRMED: { label: "CONFIRMED", tone: "success" },
  OCR_FAILED: { label: "OCR_FAILED", tone: "danger" },
};

const categoryFilterOptions: FilterOption[] = [
  { value: "all", label: "All categories" },
  ...DOCUMENT_CATEGORIES.map((c) => ({ value: c.value, label: c.label })),
];

const uploadCategoryOptions: FilterOption[] = DOCUMENT_CATEGORIES.map((c) => ({
  value: c.value,
  label: c.label,
}));

const statusFilterOptions: FilterOption[] = [
  { value: "all", label: "All processing states" },
  ...PROCESSING_STATES.map((value) => ({
    value,
    label: PROCESSING_STATUS_META[value].label,
  })),
];

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export function LiveDocumentsWorkspace({
  initialDocuments,
}: {
  initialDocuments: DocumentRow[];
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [documents, setDocuments] = useState<DocumentRow[]>(initialDocuments);
  const [uploadType, setUploadType] =
    useState<DocumentTypeValue>("purchase-receipt");
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const [dragging, setDragging] = useState(false);

  const [processingId, setProcessingId] = useState<string | null>(null);
  const [progress, setProgress] = useState<ProcessProgress | null>(null);

  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(
    initialDocuments[0]?.id ?? null,
  );

  const [previewUrl, setPreviewUrl] = useState<{
    id: string;
    url: string;
    mimeType: string;
  } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<DocumentRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = documents.filter((doc) => {
    const label = DOCUMENT_CATEGORY_LABELS[doc.document_type] ?? doc.document_type;
    const matchesQuery =
      !normalizedQuery ||
      [doc.file_name, label, doc.processing_status].some((value) =>
        value.toLowerCase().includes(normalizedQuery),
      );
    const matchesType =
      typeFilter === "all" || doc.document_type === typeFilter;
    const matchesStatus =
      statusFilter === "all" || doc.processing_status === statusFilter;
    return matchesQuery && matchesType && matchesStatus;
  });

  const selected =
    selectedId !== null
      ? (documents.find((doc) => doc.id === selectedId) ?? null)
      : (filtered[0] ?? null);

  const runProcessing = async (doc: DocumentRow) => {
    setProcessingId(doc.id);
    setUploadMessage(null);
    setDocuments((prev) =>
      prev.map((row) =>
        row.id === doc.id ? { ...row, processing_status: "PROCESSING" } : row,
      ),
    );

    try {
      const result = await processDocumentPipeline(doc, setProgress);
      setDocuments((prev) =>
        prev.map((row) => (row.id === doc.id ? result.document : row)),
      );
      setUploadMessage({
        tone: "success",
        text: `Extracted ${result.evidence.length} candidate fields from "${doc.file_name}". Open Review to confirm.`,
      });
    } catch (err) {
      if (err instanceof Error && err.message === "SESSION_EXPIRED") {
        router.push("/login?reason=session-expired&next=/documents");
        return;
      }
      const message =
        err instanceof Error ? err.message : "Processing failed.";
      setDocuments((prev) =>
        prev.map((row) =>
          row.id === doc.id
            ? {
                ...row,
                processing_status: "OCR_FAILED",
                processing_error: message,
              }
            : row,
        ),
      );
      setUploadMessage({ tone: "error", text: message });
    } finally {
      setProcessingId(null);
    }
  };

  const uploadFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;

    setUploading(true);
    setUploadMessage(null);
    const uploadedDocs: DocumentRow[] = [];
    const errors: string[] = [];

    for (const file of list) {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("documentType", uploadType);

      try {
        const res = await fetch("/api/documents/upload", {
          method: "POST",
          body: formData,
        });
        const body = (await res.json()) as {
          document?: DocumentRow;
          error?: string;
        };

        if (res.status === 401) {
          router.push("/login?reason=session-expired&next=/documents");
          return;
        }

        if (!res.ok || !body.document) {
          errors.push(body.error ?? `Could not upload ${file.name}.`);
          continue;
        }

        const doc = body.document;
        uploadedDocs.push(doc);
        setDocuments((prev) => [doc, ...prev]);
        setSelectedId(doc.id);
      } catch {
        errors.push(`Network error while uploading ${file.name}.`);
      }
    }

    setUploading(false);

    if (errors.length > 0 && uploadedDocs.length === 0) {
      setUploadMessage({ tone: "error", text: errors[0] });
      return;
    }

    if (uploadedDocs.length === 1 && errors.length === 0) {
      // Automatically run PDF.js / Tesseract.js extraction right after upload persists.
      await runProcessing(uploadedDocs[0]);
      return;
    }

    setUploadMessage({
      tone: errors.length > 0 ? "error" : "success",
      text:
        errors.length > 0
          ? `Uploaded ${uploadedDocs.length} document(s). Error: ${errors[0]}`
          : `Uploaded ${uploadedDocs.length} documents with status UPLOADED. Select any document to process.`,
    });
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer.files.length > 0) {
      void uploadFiles(event.dataTransfer.files);
    }
  };

  const loadSignedPreview = async (doc: DocumentRow) => {
    setPreviewLoading(true);
    setPreviewError(null);
    try {
      const res = await fetch(`/api/documents/${doc.id}/signed-url`);
      const body = (await res.json()) as {
        url?: string;
        mimeType?: string;
        error?: string;
      };
      if (res.status === 401) {
        router.push("/login?reason=session-expired&next=/documents");
        return;
      }
      if (!res.ok || !body.url) {
        setPreviewError(body.error ?? "Unable to load preview URL.");
        return;
      }
      setPreviewUrl({
        id: doc.id,
        url: body.url,
        mimeType: body.mimeType ?? doc.mime_type,
      });
    } catch {
      setPreviewError("Network error while creating temporary preview link.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/documents/${pendingDelete.id}`, {
        method: "DELETE",
      });
      if (res.status === 401) {
        router.push("/login?reason=session-expired&next=/documents");
        return;
      }
      if (!res.ok) {
        setUploadMessage({
          tone: "error",
          text: "Could not delete this document.",
        });
        return;
      }
      const deletedId = pendingDelete.id;
      setDocuments((prev) => prev.filter((d) => d.id !== deletedId));
      if (previewUrl?.id === deletedId) setPreviewUrl(null);
      if (selectedId === deletedId) setSelectedId(null);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const SelectedIcon = selected
    ? (documentTypeIcons[selected.document_type] ?? FileText)
    : FileText;
  const activePreview =
    selected && previewUrl?.id === selected.id ? previewUrl : null;

  return (
    <>
      <section
        aria-labelledby="upload-title"
        className="xt-glass xt-glass-subtle mt-6 rounded-[1.5rem] p-4 sm:p-5"
      >
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={cn(
            "flex flex-col gap-5 rounded-2xl border border-dashed p-4 transition-colors duration-200 sm:p-5 lg:flex-row lg:items-center lg:justify-between",
            dragging
              ? "border-xtrack-orange/70 bg-xtrack-orange/[0.07]"
              : "border-line-strong bg-white/[0.02]",
          )}
        >
          <div className="flex items-start gap-4">
            <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl border border-xtrack-primary/40 bg-xtrack-primary/20 text-xtrack-orange">
              <UploadCloud aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 id="upload-title" className="xt-heading-3">
                Upload & extract documents
              </h2>
              <p className="xt-caption mt-1 text-ink-muted">
                Validated by extension, file signature, size, PDF page count,
                and image dimensions. Duplicates are blocked per account via
                SHA-256.
              </p>
              <p className="xt-caption mt-1 text-ink-subtle">
                Supported formats: PDF, JPG, PNG · up to 10 MB · max 25 PDF pages
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row sm:items-end">
            <FilterSelect
              label="Document category"
              value={uploadType}
              onChange={(val) => setUploadType(val as DocumentTypeValue)}
              options={uploadCategoryOptions}
              className="w-full sm:w-56"
            />
            <label
              htmlFor="document-upload"
              aria-disabled={uploading || processingId !== null || undefined}
              className={cn(
                "xt-button xt-button-primary min-h-11 cursor-pointer px-5 text-sm",
                (uploading || processingId !== null) &&
                  "pointer-events-none opacity-60",
              )}
            >
              {uploading ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin"
                />
              ) : (
                <Upload aria-hidden="true" className="size-4" />
              )}
              <span>{uploading ? "Uploading…" : "Choose files"}</span>
            </label>
            <input
              ref={inputRef}
              id="document-upload"
              type="file"
              multiple
              disabled={uploading || processingId !== null}
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              className="sr-only"
              onChange={(event) => {
                if (event.target.files) void uploadFiles(event.target.files);
                event.target.value = "";
              }}
            />
          </div>
        </div>

        {processingId && progress ? (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 flex items-center gap-3 rounded-2xl border border-xtrack-primary/50 bg-xtrack-primary/15 px-4 py-3 text-sm text-ink"
          >
            <LoaderCircle
              aria-hidden="true"
              className="size-4 shrink-0 animate-spin text-xtrack-orange"
            />
            <span className="min-w-0 flex-1">{progress.message}</span>
            {typeof progress.progress === "number" ? (
              <span className="xt-tabular text-xs font-semibold text-xtrack-orange">
                {progress.progress}%
              </span>
            ) : null}
          </div>
        ) : null}

        {uploadMessage ? (
          <div
            role={uploadMessage.tone === "error" ? "alert" : "status"}
            className={cn(
              "mt-4 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm",
              uploadMessage.tone === "error"
                ? "border-xtrack-orange/45 bg-xtrack-orange/12 text-ink"
                : "border-xtrack-primary/50 bg-xtrack-primary/18 text-ink",
            )}
          >
            {uploadMessage.tone === "error" ? (
              <CircleAlert
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
              />
            ) : null}
            <span>{uploadMessage.text}</span>
          </div>
        ) : null}
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <WorkspacePanel
          title="Documents"
          description="Click any document to inspect details or open split-screen review."
          icon={FileText}
          action={
            <StatusBadge tone="info">
              {filtered.length} of {documents.length}
            </StatusBadge>
          }
          bodyClassName="px-4 pb-4 sm:px-5 sm:pb-5"
        >
          <div className="space-y-3">
            <SearchField
              label="Search documents"
              placeholder="Search file name, category, or status…"
              value={query}
              onChange={setQuery}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <FilterSelect
                label="Category"
                value={typeFilter}
                onChange={setTypeFilter}
                options={categoryFilterOptions}
              />
              <FilterSelect
                label="Processing state"
                value={statusFilter}
                onChange={setStatusFilter}
                options={statusFilterOptions}
              />
            </div>
          </div>

          <div className="mt-4">
            {filtered.length === 0 ? (
              <EmptyState
                icon={documents.length === 0 ? UploadCloud : Search}
                title={
                  documents.length === 0
                    ? "No documents uploaded yet"
                    : "No documents match these filters"
                }
                description={
                  documents.length === 0
                    ? "Drop a PDF, JPG, or PNG above to extract text, run OCR if scanned, and track every fact with evidence."
                    : "Reset your search or filters to view all uploaded documents."
                }
                action={
                  documents.length > 0 ? (
                    <SecondaryButton
                      onClick={() => {
                        setQuery("");
                        setTypeFilter("all");
                        setStatusFilter("all");
                      }}
                    >
                      Reset filters
                    </SecondaryButton>
                  ) : undefined
                }
                className="border-0 bg-transparent bg-none shadow-none"
              />
            ) : (
              <ul className="space-y-2">
                {filtered.map((doc) => {
                  const Icon = documentTypeIcons[doc.document_type] ?? FileText;
                  const isSelected = selected?.id === doc.id;
                  const meta =
                    PROCESSING_STATUS_META[doc.processing_status] ??
                    PROCESSING_STATUS_META.UPLOADED;
                  return (
                    <li key={doc.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(doc.id);
                          setPreviewError(null);
                        }}
                        aria-pressed={isSelected}
                        className={cn(
                          "flex w-full items-start gap-3 rounded-2xl border px-3 py-3 text-left transition-colors",
                          isSelected
                            ? "border-xtrack-primary/60 bg-xtrack-primary/20"
                            : "border-line bg-white/[0.02] hover:bg-white/[0.05]",
                        )}
                      >
                        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-deep-teal/40 text-ink">
                          <Icon aria-hidden="true" className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="truncate text-sm font-semibold text-ink">
                              {doc.file_name}
                            </span>
                            <span className="xt-tabular shrink-0 text-xs text-ink-subtle">
                              {formatShortDate(doc.created_at.slice(0, 10))}
                            </span>
                          </span>
                          <span className="xt-caption mt-0.5 block text-ink-muted">
                            {formatBytes(doc.size_bytes)}
                            {doc.page_count
                              ? ` · ${doc.page_count} ${doc.page_count === 1 ? "page" : "pages"}`
                              : ""}
                          </span>
                          <span className="mt-2 flex flex-wrap items-center gap-2">
                            <StatusBadge tone="neutral">
                              {DOCUMENT_CATEGORY_LABELS[doc.document_type] ??
                                doc.document_type}
                            </StatusBadge>
                            <StatusBadge tone={meta.tone} dot>
                              {meta.label}
                            </StatusBadge>
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </WorkspacePanel>

        <div className="min-w-0 xl:sticky xl:top-28 xl:self-start">
          <WorkspacePanel
            title="Document summary"
            description="Open split-screen review to verify extracted fields and evidence."
            icon={FileSearch}
            action={<StatusBadge tone="info">Private bucket</StatusBadge>}
          >
            {!selected ? (
              <div className="flex aspect-[4/3] flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-xtrack-deep-teal/15 p-6 text-center">
                <FileText
                  aria-hidden="true"
                  className="size-6 text-ink-subtle"
                />
                <p className="mt-3 text-sm font-medium text-ink">
                  Select a document
                </p>
                <p className="xt-caption mt-1 text-ink-muted">
                  Select an item from the list to preview, process, or review.
                </p>
              </div>
            ) : (
              <>
                {activePreview ? (
                  <div className="overflow-hidden rounded-2xl border border-line bg-xtrack-midnight/70">
                    {activePreview.mimeType.startsWith("image/") ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={activePreview.url}
                        alt={selected.file_name}
                        className="max-h-60 w-full object-contain"
                      />
                    ) : (
                      <iframe
                        src={activePreview.url}
                        title={selected.file_name}
                        className="h-60 w-full bg-white"
                      />
                    )}
                  </div>
                ) : (
                  <div className="flex aspect-[16/9] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line-strong bg-xtrack-deep-teal/20 p-5 text-center">
                    <span className="inline-flex size-12 items-center justify-center rounded-2xl border border-line bg-xtrack-midnight/60 text-xtrack-orange">
                      <SelectedIcon aria-hidden="true" className="size-5" />
                    </span>
                    <p className="truncate max-w-full text-sm font-semibold text-ink">
                      {selected.file_name}
                    </p>
                    <SecondaryButton
                      size="sm"
                      disabled={previewLoading}
                      icon={
                        previewLoading ? (
                          <LoaderCircle className="animate-spin" />
                        ) : (
                          <Eye />
                        )
                      }
                      onClick={() => void loadSignedPreview(selected)}
                    >
                      {previewLoading ? "Creating link…" : "Quick preview"}
                    </SecondaryButton>
                    {previewError ? (
                      <p role="alert" className="xt-caption text-xtrack-orange">
                        {previewError}
                      </p>
                    ) : null}
                  </div>
                )}

                {selected.quality_warning ? (
                  <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-xtrack-orange/40 bg-xtrack-orange/10 px-3.5 py-3 text-xs text-ink">
                    <TriangleAlert
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
                    />
                    <span>{selected.quality_warning}</span>
                  </div>
                ) : null}

                {selected.processing_error ? (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2.5 rounded-2xl border border-xtrack-orange/50 bg-xtrack-orange/15 px-3.5 py-3 text-xs text-ink"
                  >
                    <CircleAlert
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
                    />
                    <span>{selected.processing_error}</span>
                  </div>
                ) : null}

                <dl className="mt-4 divide-y divide-line border-y border-line text-sm">
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="xt-caption text-ink-subtle">Category</dt>
                    <dd className="font-medium text-ink">
                      {DOCUMENT_CATEGORY_LABELS[selected.document_type] ??
                        selected.document_type}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="xt-caption text-ink-subtle">Status</dt>
                    <dd>
                      <StatusBadge
                        tone={
                          PROCESSING_STATUS_META[selected.processing_status]
                            ?.tone ?? "neutral"
                        }
                        dot
                      >
                        {selected.processing_status}
                      </StatusBadge>
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="xt-caption text-ink-subtle">Extraction</dt>
                    <dd className="text-ink">
                      {selected.extraction_method ?? "Not run yet"}
                      {selected.ocr_confidence !== null
                        ? ` (${Math.round(selected.ocr_confidence)}%)`
                        : ""}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="xt-caption text-ink-subtle">Added</dt>
                    <dd className="xt-tabular font-medium text-ink">
                      {formatDate(selected.created_at.slice(0, 10))}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="xt-caption text-ink-subtle">SHA-256</dt>
                    <dd className="xt-tabular max-w-[60%] truncate font-mono text-xs text-ink-muted">
                      {selected.sha256}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 flex flex-col gap-2.5">
                  <PrimaryButton
                    href={`/documents/${selected.id}`}
                    icon={<ArrowRight />}
                    iconPosition="right"
                    fullWidth
                  >
                    Open split-screen review
                  </PrimaryButton>

                  <div className="flex flex-wrap gap-2">
                    <SecondaryButton
                      size="sm"
                      disabled={processingId !== null}
                      icon={
                        selected.processing_status === "UPLOADED" ? (
                          <Play />
                        ) : (
                          <RotateCcw />
                        )
                      }
                      onClick={() => void runProcessing(selected)}
                    >
                      {processingId === selected.id
                        ? "Processing…"
                        : selected.processing_status === "UPLOADED"
                          ? "Run extraction"
                          : "Retry processing"}
                    </SecondaryButton>

                    {activePreview ? (
                      <SecondaryButton
                        size="sm"
                        href={activePreview.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        icon={<ExternalLink />}
                      >
                        Open file
                      </SecondaryButton>
                    ) : null}

                    <SecondaryButton
                      size="sm"
                      icon={<Trash2 />}
                      onClick={() => setPendingDelete(selected)}
                      className="border-xtrack-orange/40 text-xtrack-orange"
                    >
                      Delete
                    </SecondaryButton>
                  </div>

                  <Link
                    href={`/documents/${selected.id}`}
                    className="xt-caption text-center text-ink-subtle hover:text-ink"
                  >
                    Inspect page preview, zoom controls, evidence snippets &
                    confirmation
                  </Link>
                </div>
              </>
            )}
          </WorkspacePanel>
        </div>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        onConfirm={() => void confirmDelete()}
        title="Delete document?"
        description={
          pendingDelete
            ? `Permanently delete "${pendingDelete.file_name}" and its private storage file? Linked vault items will remain intact with no document attached.`
            : ""
        }
        confirmLabel={deleting ? "Deleting…" : "Delete document"}
        cancelLabel="Cancel"
        tone="danger"
      />
    </>
  );
}

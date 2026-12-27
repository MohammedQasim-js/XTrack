"use client";

import {
  Archive,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  ExternalLink,
  HelpCircle,
  LoaderCircle,
  Play,
  RotateCcw,
  ShieldAlert,
  TriangleAlert,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";

import {
  IconButton,
  PrimaryButton,
  SecondaryButton,
} from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { TextField } from "@/components/ui/text-field";
import { FilterSelect } from "@/components/workspace/controls";
import { PROCESSING_STATUS_META } from "@/components/workspace/documents/live-documents-workspace";
import {
  processDocumentPipeline,
  type ProcessProgress,
} from "@/lib/documents/client-processor";
import {
  CANDIDATE_FIELD_DEFS,
  FIELD_GROUP_LABELS,
  type FieldGroupKey,
} from "@/lib/documents/fields";
import { DOCUMENT_CATEGORY_LABELS } from "@/lib/supabase/config";
import type {
  DocumentRow,
  EvidenceRow,
} from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";
import type { StatusTone } from "@/types";

const REVIEW_BADGE: Record<
  EvidenceRow["review_status"],
  { label: string; tone: StatusTone }
> = {
  confirmed: { label: "Confirmed", tone: "success" },
  pending: { label: "Needs review", tone: "warning" },
  conflicting: { label: "Clarification needed", tone: "danger" },
  rejected: { label: "Marked unclear", tone: "neutral" },
};

const GROUPS: FieldGroupKey[] = ["purchase", "warranty", "subscription"];

export function DocumentReviewWorkspace({
  initialDocument,
  initialEvidence,
}: {
  initialDocument: DocumentRow;
  initialEvidence: EvidenceRow[];
}) {
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);
  const pdfTaskRef = useRef<PDFDocumentLoadingTask | null>(null);

  const [doc, setDoc] = useState<DocumentRow>(initialDocument);
  const [evidence, setEvidence] = useState<EvidenceRow[]>(initialEvidence);

  // Preview state (left pane)
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [pageNumber, setPageNumber] = useState(1);
  const [totalPages, setTotalPages] = useState(initialDocument.page_count ?? 1);
  const [zoom, setZoom] = useState(1);
  const [pdfReadyToken, setPdfReadyToken] = useState(0);

  // Processing state
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState<ProcessProgress | null>(null);

  // Field editing state
  const [draftValues, setDraftValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const def of CANDIDATE_FIELD_DEFS) {
      const row = initialEvidence.find((e) => e.field_name === def.name);
      init[def.name] = row?.normalised_value ?? row?.raw_value ?? "";
    }
    return init;
  });
  const [savingField, setSavingField] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  // Confirm to Vault panel state
  const defaultItemType =
    doc.document_type === "subscription-renewal-notice"
      ? "subscription"
      : "product";
  const [vaultItemType, setVaultItemType] = useState<"product" | "subscription">(
    defaultItemType,
  );
  const [vaultName, setVaultName] = useState<string>(() => {
    const confirmedProduct = initialEvidence.find(
      (e) => e.field_name === "product_name" && e.review_status === "confirmed",
    );
    const candidateProduct = initialEvidence.find(
      (e) => e.field_name === "product_name",
    );
    return (
      confirmedProduct?.normalised_value ??
      confirmedProduct?.raw_value ??
      candidateProduct?.raw_value ??
      ""
    );
  });
  const [savingVault, setSavingVault] = useState(false);

  const evidenceByField = useMemo(() => {
    const map = new Map<string, EvidenceRow>();
    for (const row of evidence) {
      map.set(row.field_name, row);
    }
    return map;
  }, [evidence]);

  const confirmedCount = evidence.filter(
    (e) => e.review_status === "confirmed",
  ).length;
  const conflictingCount = evidence.filter(
    (e) => e.review_status === "conflicting",
  ).length;
  const pendingCount = evidence.filter(
    (e) => e.review_status === "pending",
  ).length;

  // Fetch temporary 60s signed URL on mount for the original file preview.
  useEffect(() => {
    let active = true;
    const loadPreview = async () => {
      try {
        const res = await fetch(`/api/documents/${doc.id}/signed-url`);
        if (res.status === 401) {
          router.push(
            `/login?reason=session-expired&next=/documents/${doc.id}`,
          );
          return;
        }
        const body = (await res.json()) as { url?: string; error?: string };
        if (!active) return;
        if (!res.ok || !body.url) {
          setPreviewError(body.error ?? "Unable to load private preview.");
          setPreviewLoading(false);
          return;
        }
        setSignedUrl(body.url);
        if (doc.mime_type !== "application/pdf") {
          setPreviewLoading(false);
        }
      } catch {
        if (active) {
          setPreviewError("Network error while loading document preview.");
          setPreviewLoading(false);
        }
      }
    };
    void loadPreview();
    return () => {
      active = false;
    };
  }, [doc.id, doc.mime_type, router]);

  // Load PDF document via PDF.js once signed URL arrives.
  useEffect(() => {
    if (!signedUrl || doc.mime_type !== "application/pdf") return;
    let cancelled = false;

    const loadPdf = async () => {
      try {
        const res = await fetch(signedUrl);
        if (!res.ok) throw new Error("Could not download PDF for preview.");
        const buffer = await res.arrayBuffer();
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const task = pdfjs.getDocument({ data: new Uint8Array(buffer) });
        pdfTaskRef.current = task;
        const pdf = await task.promise;
        if (cancelled) {
          await task.destroy();
          return;
        }
        pdfDocRef.current = pdf;
        setTotalPages(pdf.numPages);
        setPageNumber(1);
        setPreviewLoading(false);
        setPdfReadyToken((t) => t + 1);
      } catch (err) {
        if (!cancelled) {
          setPreviewError(
            err instanceof Error ? err.message : "PDF could not be rendered.",
          );
          setPreviewLoading(false);
        }
      }
    };
    void loadPdf();

    return () => {
      cancelled = true;
      pdfDocRef.current = null;
      const task = pdfTaskRef.current;
      pdfTaskRef.current = null;
      if (task) void task.destroy();
    };
  }, [signedUrl, doc.mime_type]);

  // Render active PDF page at current zoom level onto <canvas>.
  useEffect(() => {
    const pdf = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!pdf || !canvas || pdfReadyToken === 0) return;
    let cancelled = false;

    const renderPage = async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;
        const viewport = page.getViewport({ scale: 1.2 * zoom });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const context = canvas.getContext("2d");
        if (!context) return;
        await page.render({ canvasContext: context, canvas, viewport }).promise;
      } catch {
        // Ignore cancelled render tasks during rapid zoom/page switching.
      }
    };
    void renderPage();

    return () => {
      cancelled = true;
    };
  }, [pageNumber, zoom, pdfReadyToken]);

  const syncDraftValuesFromEvidence = (rows: EvidenceRow[]) => {
    setDraftValues((prev) => {
      const next = { ...prev };
      for (const def of CANDIDATE_FIELD_DEFS) {
        const row = rows.find((e) => e.field_name === def.name);
        if (row) {
          next[def.name] = row.normalised_value ?? row.raw_value ?? "";
        }
      }
      return next;
    });
  };

  const handleProcess = async () => {
    setProcessing(true);
    setBanner(null);
    setDoc((prev) => ({ ...prev, processing_status: "PROCESSING" }));

    try {
      const result = await processDocumentPipeline(doc, setProgress);
      setDoc(result.document);
      setEvidence(result.evidence);
      syncDraftValuesFromEvidence(result.evidence);
      setBanner({
        tone: "success",
        text: `Extraction completed via ${result.extractionProvider}. ${result.evidence.length} candidate evidence fields saved for your review.`,
      });
    } catch (err) {
      if (err instanceof Error && err.message === "SESSION_EXPIRED") {
        router.push(`/login?reason=session-expired&next=/documents/${doc.id}`);
        return;
      }
      const message =
        err instanceof Error ? err.message : "Processing failed.";
      setDoc((prev) => ({
        ...prev,
        processing_status: "OCR_FAILED",
        processing_error: message,
      }));
      setBanner({ tone: "error", text: message });
    } finally {
      setProcessing(false);
    }
  };

  const handleFieldAction = async (
    fieldName: string,
    action: "confirm" | "mark_unclear",
    overrideValue?: string,
  ) => {
    const existing = evidenceByField.get(fieldName);
    const value = (overrideValue ?? draftValues[fieldName] ?? "").trim();

    if (action === "confirm" && !value) {
      setBanner({
        tone: "error",
        text: "Enter a value before confirming this field.",
      });
      return;
    }

    setSavingField(fieldName);
    setBanner(null);
    try {
      const res = await fetch(`/api/documents/${doc.id}/evidence`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "confirm"
            ? {
                action: "confirm",
                evidenceId: existing?.id,
                fieldName,
                value,
              }
            : {
                action: "mark_unclear",
                evidenceId: existing?.id,
                fieldName,
              },
        ),
      });

      if (res.status === 401) {
        router.push(`/login?reason=session-expired&next=/documents/${doc.id}`);
        return;
      }

      const body = (await res.json()) as {
        document?: DocumentRow;
        evidence?: EvidenceRow[];
        error?: string;
      };
      if (!res.ok || !body.document || !body.evidence) {
        setBanner({
          tone: "error",
          text: body.error ?? "Failed to update field.",
        });
        return;
      }

      setDoc(body.document);
      setEvidence(body.evidence);
      if (action === "confirm") {
        setDraftValues((prev) => ({ ...prev, [fieldName]: value }));
      }
      setBanner({
        tone: "success",
        text:
          action === "confirm"
            ? "Field confirmed and saved."
            : "Field marked unclear. Document stays NEEDS_REVIEW.",
      });
    } catch {
      setBanner({
        tone: "error",
        text: "Network error while saving your review decision.",
      });
    } finally {
      setSavingField(null);
    }
  };

  const handleConfirmToVault = async () => {
    setSavingVault(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/documents/${doc.id}/confirm-to-vault`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemType: vaultItemType,
          name: vaultName.trim(),
        }),
      });
      if (res.status === 401) {
        router.push(`/login?reason=session-expired&next=/documents/${doc.id}`);
        return;
      }
      const body = (await res.json()) as {
        document?: DocumentRow;
        vaultItem?: { id: string; name: string };
        error?: string;
      };
      if (!res.ok || !body.document || !body.vaultItem) {
        setBanner({
          tone: "error",
          text: body.error ?? "Unable to save confirmed fields to My Vault.",
        });
        return;
      }
      setDoc(body.document);
      setBanner({
        tone: "success",
        text: `Saved "${body.vaultItem.name}" to My Vault using strictly confirmed fields.`,
      });
    } catch {
      setBanner({
        tone: "error",
        text: "Network error while saving to My Vault.",
      });
    } finally {
      setSavingVault(false);
    }
  };

  const statusMeta =
    PROCESSING_STATUS_META[doc.processing_status] ??
    PROCESSING_STATUS_META.UPLOADED;

  return (
    <div className="space-y-5">
      {/* Top navigation & summary bar */}
      <div className="xt-glass xt-glass-subtle flex flex-col gap-4 rounded-[1.5rem] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="min-w-0">
          <Link
            href="/documents"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-xtrack-orange hover:underline"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            Back to Documents
          </Link>
          <h1 className="xt-heading-3 mt-1.5 truncate text-ink">
            {doc.file_name}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusBadge tone="neutral">
              {DOCUMENT_CATEGORY_LABELS[doc.document_type] ?? doc.document_type}
            </StatusBadge>
            <StatusBadge tone={statusMeta.tone} dot>
              {statusMeta.label}
            </StatusBadge>
            {doc.extraction_method ? (
              <StatusBadge tone="info">{doc.extraction_method}</StatusBadge>
            ) : null}
            {doc.ocr_confidence !== null ? (
              <StatusBadge
                tone={doc.ocr_confidence < 60 ? "warning" : "success"}
              >
                OCR {Math.round(doc.ocr_confidence)}%
              </StatusBadge>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <SecondaryButton
            size="sm"
            disabled={processing}
            icon={
              processing ? (
                <LoaderCircle className="animate-spin" />
              ) : doc.processing_status === "UPLOADED" ? (
                <Play />
              ) : (
                <RotateCcw />
              )
            }
            onClick={() => void handleProcess()}
          >
            {processing
              ? "Processing…"
              : doc.processing_status === "UPLOADED"
                ? "Run extraction"
                : "Retry processing"}
          </SecondaryButton>
          {signedUrl ? (
            <SecondaryButton
              size="sm"
              href={signedUrl}
              target="_blank"
              rel="noopener noreferrer"
              icon={<ExternalLink />}
            >
              Original file
            </SecondaryButton>
          ) : null}
        </div>
      </div>

      {/* Live progress / alerts */}
      {processing && progress ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 rounded-2xl border border-xtrack-primary/55 bg-xtrack-primary/18 px-4 py-3 text-sm text-ink"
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

      {doc.quality_warning ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-xtrack-orange/45 bg-xtrack-orange/10 px-4 py-3 text-sm text-ink">
          <TriangleAlert
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
          />
          <span>
            <strong className="font-semibold">OCR quality warning:</strong>{" "}
            {doc.quality_warning}
          </span>
        </div>
      ) : null}

      {doc.processing_error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-xtrack-orange/55 bg-xtrack-orange/15 px-4 py-3 text-sm text-ink"
        >
          <CircleAlert
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
          />
          <span>{doc.processing_error}</span>
        </div>
      ) : null}

      {banner ? (
        <div
          role={banner.tone === "error" ? "alert" : "status"}
          className={cn(
            "flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm",
            banner.tone === "error"
              ? "border-xtrack-orange/45 bg-xtrack-orange/12 text-ink"
              : "border-xtrack-primary/50 bg-xtrack-primary/18 text-ink",
          )}
        >
          {banner.tone === "error" ? (
            <CircleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
            />
          ) : (
            <CheckCircle2
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
            />
          )}
          <span>{banner.text}</span>
        </div>
      ) : null}

      {/* Split-screen reviewer */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(24rem,1.05fr)]">
        {/* LEFT: Original preview with page nav + zoom controls */}
        <section
          aria-label="Original document preview"
          className="xt-glass flex min-w-0 flex-col overflow-hidden rounded-[1.5rem] xl:sticky xl:top-24 xl:max-h-[calc(100dvh-7.5rem)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
            <div className="flex items-center gap-1.5">
              {doc.mime_type === "application/pdf" ? (
                <>
                  <IconButton
                    label="Previous page"
                    icon={<ChevronLeft />}
                    size="sm"
                    disabled={pageNumber <= 1}
                    onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                  />
                  <span className="xt-tabular px-2 text-xs font-semibold text-ink">
                    Page {pageNumber} / {totalPages}
                  </span>
                  <IconButton
                    label="Next page"
                    icon={<ChevronRight />}
                    size="sm"
                    disabled={pageNumber >= totalPages}
                    onClick={() =>
                      setPageNumber((p) => Math.min(totalPages, p + 1))
                    }
                  />
                </>
              ) : (
                <span className="text-xs font-medium text-ink-muted">
                  Image preview (1 / 1)
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <IconButton
                label="Zoom out"
                icon={<ZoomOut />}
                size="sm"
                disabled={zoom <= 0.5}
                onClick={() =>
                  setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))
                }
              />
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="xt-tabular min-w-[3.5rem] rounded-full border border-line bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-ink hover:bg-white/[0.08]"
                title="Reset zoom to 100%"
              >
                {Math.round(zoom * 100)}%
              </button>
              <IconButton
                label="Zoom in"
                icon={<ZoomIn />}
                size="sm"
                disabled={zoom >= 2.5}
                onClick={() =>
                  setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))
                }
              />
            </div>
          </div>

          <div className="xt-scroll flex min-h-[26rem] flex-1 items-start justify-center overflow-auto bg-xtrack-midnight/75 p-4">
            {previewLoading ? (
              <div className="flex h-full min-h-[20rem] flex-col items-center justify-center gap-3 text-ink-muted">
                <LoaderCircle className="size-6 animate-spin text-xtrack-orange" />
                <p className="xt-caption">Loading private preview…</p>
              </div>
            ) : previewError ? (
              <div className="flex h-full min-h-[20rem] flex-col items-center justify-center gap-2 p-6 text-center">
                <CircleAlert className="size-6 text-xtrack-orange" />
                <p className="text-sm font-semibold text-ink">
                  Preview unavailable
                </p>
                <p className="xt-caption max-w-xs text-ink-muted">
                  {previewError}
                </p>
              </div>
            ) : doc.mime_type === "application/pdf" ? (
              <canvas
                ref={canvasRef}
                className="rounded-lg border border-line bg-white shadow-2xl"
              />
            ) : signedUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={signedUrl}
                alt={doc.file_name}
                style={{
                  width: `${Math.round(zoom * 100)}%`,
                  maxWidth: "none",
                }}
                className="rounded-lg border border-line object-contain shadow-2xl"
              />
            ) : null}
          </div>
        </section>

        {/* RIGHT: Extracted fields, editable inputs, evidence snippets & confirmation */}
        <section
          aria-label="Extracted fields and evidence review"
          className="space-y-5"
        >
          {/* Review progress summary */}
          <div className="xt-glass xt-glass-subtle flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone="success">{confirmedCount} confirmed</StatusBadge>
              <StatusBadge tone="warning">{pendingCount} pending</StatusBadge>
              {conflictingCount > 0 ? (
                <StatusBadge tone="danger">
                  {conflictingCount} need clarification
                </StatusBadge>
              ) : null}
            </div>
            <p className="xt-caption text-ink-subtle">
              Unconfirmed fields stay NEEDS_REVIEW.
            </p>
          </div>

          {GROUPS.map((group) => {
            const defs = CANDIDATE_FIELD_DEFS.filter((d) => d.group === group);
            return (
              <div
                key={group}
                className="xt-glass rounded-[1.5rem] p-4 sm:p-5"
              >
                <h2 className="xt-heading-3 mb-4 text-ink">
                  {FIELD_GROUP_LABELS[group]}
                </h2>
                <div className="space-y-4">
                  {defs.map((def) => {
                    const row = evidenceByField.get(def.name);
                    const value = draftValues[def.name] ?? "";
                    const isSaving = savingField === def.name;
                    const badge = row
                      ? REVIEW_BADGE[row.review_status]
                      : null;

                    return (
                      <div
                        key={def.name}
                        className={cn(
                          "rounded-2xl border p-4",
                          row?.review_status === "conflicting"
                            ? "border-xtrack-orange/55 bg-xtrack-orange/[0.08]"
                            : row?.review_status === "confirmed"
                              ? "border-xtrack-primary/50 bg-xtrack-primary/[0.08]"
                              : "border-line bg-white/[0.025]",
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label
                            htmlFor={`field-${def.name}`}
                            className="text-sm font-semibold text-ink"
                          >
                            {def.label}
                          </label>
                          {badge ? (
                            <StatusBadge tone={badge.tone} dot>
                              {badge.label}
                            </StatusBadge>
                          ) : (
                            <StatusBadge tone="neutral">
                              Not found (null)
                            </StatusBadge>
                          )}
                        </div>

                        <p className="xt-caption mt-0.5 text-ink-subtle">
                          {def.description}
                        </p>

                        {/* Clarification prompt for ambiguous dates / conflicts */}
                        {row?.clarification_prompt ? (
                          <div className="mt-3 rounded-xl border border-xtrack-orange/40 bg-xtrack-midnight/60 p-3">
                            <p className="flex items-start gap-2 text-xs text-ink">
                              <ShieldAlert
                                aria-hidden="true"
                                className="mt-0.5 size-3.5 shrink-0 text-xtrack-orange"
                              />
                              <span>{row.clarification_prompt}</span>
                            </p>
                            {Array.isArray(row.clarification_options) &&
                            row.clarification_options.length > 0 ? (
                              <div className="mt-2.5 flex flex-wrap gap-1.5">
                                {row.clarification_options.map((option) => (
                                  <button
                                    key={option}
                                    type="button"
                                    onClick={() =>
                                      setDraftValues((prev) => ({
                                        ...prev,
                                        [def.name]: option,
                                      }))
                                    }
                                    className={cn(
                                      "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                                      value === option
                                        ? "border-xtrack-orange bg-xtrack-orange/20 text-ink"
                                        : "border-line bg-white/[0.04] text-ink-muted hover:bg-white/[0.08] hover:text-ink",
                                    )}
                                  >
                                    Use {option}
                                  </button>
                                ))}
                              </div>
                            ) : null}
                          </div>
                        ) : null}

                        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                          <input
                            id={`field-${def.name}`}
                            value={value}
                            onChange={(e) =>
                              setDraftValues((prev) => ({
                                ...prev,
                                [def.name]: e.target.value,
                              }))
                            }
                            placeholder={def.placeholder}
                            className="xt-input min-h-10 flex-1 text-sm"
                          />
                          <div className="flex shrink-0 items-center gap-1.5">
                            <PrimaryButton
                              size="sm"
                              disabled={isSaving || !value.trim()}
                              icon={
                                isSaving ? (
                                  <LoaderCircle className="animate-spin" />
                                ) : (
                                  <Check />
                                )
                              }
                              onClick={() =>
                                void handleFieldAction(def.name, "confirm")
                              }
                            >
                              Confirm
                            </PrimaryButton>
                            <SecondaryButton
                              size="sm"
                              disabled={isSaving}
                              icon={<HelpCircle />}
                              onClick={() =>
                                void handleFieldAction(def.name, "mark_unclear")
                              }
                              title="Mark as unclear"
                            >
                              Unclear
                            </SecondaryButton>
                          </div>
                        </div>

                        {/* Evidence snippet & exact non-fabricated metadata */}
                        {row ? (
                          <div className="mt-3 rounded-xl border border-line bg-xtrack-midnight/50 px-3 py-2.5 text-xs">
                            {row.source_text ? (
                              <p className="text-ink-muted">
                                <span className="font-semibold text-ink-subtle">
                                  Evidence:
                                </span>{" "}
                                &ldquo;{row.source_text}&rdquo;
                              </p>
                            ) : null}
                            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[0.7rem] text-ink-subtle">
                              {row.raw_value !== null ? (
                                <span>Raw: {row.raw_value}</span>
                              ) : null}
                              {row.page_number !== null ? (
                                <span>Page {row.page_number}</span>
                              ) : null}
                              {row.character_start !== null &&
                              row.character_end !== null ? (
                                <span className="xt-tabular">
                                  Chars {row.character_start}–{row.character_end}
                                </span>
                              ) : null}
                              {row.extraction_method ? (
                                <span>Method: {row.extraction_method}</span>
                              ) : null}
                              {row.confidence !== null ? (
                                <span className="xt-tabular">
                                  Confidence: {Math.round(row.confidence * 100)}%
                                </span>
                              ) : null}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Promote strictly CONFIRMED data to Vault */}
          <div className="xt-glass xt-glass-agent rounded-[1.5rem] p-5">
            <h2 className="xt-heading-3 text-ink">
              Promote confirmed fields to My Vault
            </h2>
            <p className="xt-caption mt-1 text-ink-muted">
              Only fields marked <strong className="text-ink">Confirmed</strong>{" "}
              are saved into your Vault record. Unconfirmed, unclear, or
              conflicting fields are excluded.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <FilterSelect
                label="Vault item type"
                value={vaultItemType}
                onChange={(val) =>
                  setVaultItemType(val as "product" | "subscription")
                }
                options={[
                  { value: "product", label: "Product" },
                  { value: "subscription", label: "Subscription" },
                ]}
              />
              <TextField
                label="Vault item name"
                value={vaultName}
                onChange={(e) => setVaultName(e.target.value)}
                placeholder="e.g. Wireless Headphones"
              />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <PrimaryButton
                disabled={
                  savingVault ||
                  confirmedCount === 0 ||
                  conflictingCount > 0 ||
                  !vaultName.trim()
                }
                icon={
                  savingVault ? (
                    <LoaderCircle className="animate-spin" />
                  ) : (
                    <Archive />
                  )
                }
                onClick={() => void handleConfirmToVault()}
              >
                {savingVault
                  ? "Saving to My Vault…"
                  : "Save confirmed data to My Vault"}
              </PrimaryButton>
              <SecondaryButton href="/vault" size="sm">
                View My Vault
              </SecondaryButton>
            </div>
            {conflictingCount > 0 ? (
              <p className="xt-caption mt-2.5 text-xtrack-orange">
                Resolve {conflictingCount} conflicting/ambiguous{" "}
                {conflictingCount === 1 ? "field" : "fields"} before saving to
                My Vault.
              </p>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}

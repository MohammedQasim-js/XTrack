"use client";

import {
  Check,
  CheckCircle2,
  CircleAlert,
  Copy,
  Download,
  FileDown,
  FilePenLine,
  FileText,
  LoaderCircle,
  RotateCcw,
  Save,
  Sparkles,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import {
  restoreOriginalDraftAction,
  saveDraftEditsAction,
  updateDraftStatusAction,
} from "@/app/actions/drafts";
import { PrimaryButton, SecondaryButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { TextField } from "@/components/ui/text-field";
import { SegmentedPills } from "@/components/workspace/controls";
import { WorkspacePanel } from "@/components/workspace/panel";
import {
  canExportDraft,
  DRAFT_STATUS_LABELS,
  isDraftOpenForReview,
} from "@/lib/drafts/approval-state-machine";
import { buildDraftPdfBytes } from "@/lib/drafts/pdf-export";
import { formatTimestampInTimezone } from "@/lib/rules";
import type {
  ActionDraftRow,
  DocumentRow,
  DraftStatusValue,
  EvidenceRow,
  VaultItemRow,
} from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";
import type { StatusTone } from "@/types";

type DraftTab =
  | "all"
  | "warranty_claim"
  | "cancellation"
  | "pending_review"
  | "approved_for_export"
  | "exported";

const STATUS_TONE: Record<DraftStatusValue, StatusTone> = {
  DRAFTED: "neutral",
  PENDING_REVIEW: "warning",
  EDITED: "info",
  APPROVED_FOR_EXPORT: "success",
  REJECTED: "danger",
  EXPORTED: "success",
};

interface FeedbackBanner {
  completed: string;
  usedInfo: string;
  missingInfo: string[];
  nextAction: string;
}

export function LiveDraftsWorkspace({
  initialDrafts,
  vaultById,
  documentsById,
  evidenceById,
  timezone,
}: {
  initialDrafts: ActionDraftRow[];
  vaultById: Record<string, VaultItemRow>;
  documentsById: Record<string, DocumentRow>;
  evidenceById: Record<string, EvidenceRow>;
  timezone: string;
}) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<ActionDraftRow[]>(initialDrafts);
  const [tab, setTab] = useState<DraftTab>("all");
  const [selectedId, setSelectedId] = useState<string | null>(
    initialDrafts[0]?.id ?? null,
  );
  const [editSubject, setEditSubject] = useState(
    initialDrafts[0]?.subject ?? "",
  );
  const [editContent, setEditContent] = useState(
    initialDrafts[0]?.draft_content ?? "",
  );
  const [approvalChecked, setApprovalChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const selectDraft = (draft: ActionDraftRow) => {
    setSelectedId(draft.id);
    setEditSubject(draft.subject);
    setEditContent(draft.draft_content);
    setApprovalChecked(false);
    setError(null);
    setFeedback(null);
  };

  const counts = useMemo(
    () => ({
      all: drafts.length,
      warranty_claim: drafts.filter((d) => d.draft_type === "warranty_claim")
        .length,
      cancellation: drafts.filter((d) => d.draft_type === "cancellation").length,
      pending_review: drafts.filter((d) => isDraftOpenForReview(d.status)).length,
      approved_for_export: drafts.filter(
        (d) => d.status === "APPROVED_FOR_EXPORT",
      ).length,
      exported: drafts.filter((d) => d.status === "EXPORTED").length,
    }),
    [drafts],
  );

  const filtered = useMemo(() => {
    switch (tab) {
      case "warranty_claim":
        return drafts.filter((d) => d.draft_type === "warranty_claim");
      case "cancellation":
        return drafts.filter((d) => d.draft_type === "cancellation");
      case "pending_review":
        return drafts.filter((d) => isDraftOpenForReview(d.status));
      case "approved_for_export":
        return drafts.filter((d) => d.status === "APPROVED_FOR_EXPORT");
      case "exported":
        return drafts.filter((d) => d.status === "EXPORTED");
      case "all":
      default:
        return drafts;
    }
  }, [drafts, tab]);

  const selected = useMemo(
    () => drafts.find((d) => d.id === selectedId) ?? filtered[0] ?? null,
    [drafts, filtered, selectedId],
  );

  const syncUpdated = (updated: ActionDraftRow) => {
    setDrafts((prev) =>
      prev.map((d) => (d.id === updated.id ? updated : d)),
    );
    setEditSubject(updated.subject);
    setEditContent(updated.draft_content);
    router.refresh();
  };

  const handleSaveEdits = () => {
    if (!selected) return;
    setError(null);
    startTransition(async () => {
      const res = await saveDraftEditsAction({
        id: selected.id,
        subject: editSubject,
        draftContent: editContent,
      });
      if (!res.ok || !res.data) {
        setError(res.error ?? "Could not save edits.");
        return;
      }
      syncUpdated(res.data);
      setApprovalChecked(false);
      setFeedback({
        completed: "Edits saved and draft marked as EDITED (user-edited).",
        usedInfo: `Template ${res.data.template_version}`,
        missingInfo: res.data.missing_fields ?? [],
        nextAction: "Review the updated text, check approval confirmation, and approve for export.",
      });
    });
  };

  const handleRestore = () => {
    if (!selected) return;
    setError(null);
    startTransition(async () => {
      const res = await restoreOriginalDraftAction(selected.id);
      if (!res.ok || !res.data) {
        setError(res.error ?? "Could not restore original draft.");
        return;
      }
      syncUpdated(res.data);
      setApprovalChecked(false);
      setFeedback({
        completed: "Restored the originally generated draft.",
        usedInfo: `Template ${res.data.template_version}`,
        missingInfo: res.data.missing_fields ?? [],
        nextAction: "Review the restored draft before approving for export.",
      });
    });
  };

  const handleStatusChange = (
    nextStatus: DraftStatusValue,
    approvedConfirmed = false,
  ) => {
    if (!selected) return;
    setError(null);
    startTransition(async () => {
      const res = await updateDraftStatusAction({
        id: selected.id,
        status: nextStatus,
        approvedConfirmed,
      });
      if (!res.ok || !res.data) {
        setError(res.error ?? "State transition rejected.");
        return;
      }
      syncUpdated(res.data);
      setFeedback({
        completed: `Draft status moved to ${res.data.status}.`,
        usedInfo: `${res.data.supporting_evidence_ids?.length ?? 0} linked evidence record(s).`,
        missingInfo: res.data.missing_fields ?? [],
        nextAction:
          nextStatus === "APPROVED_FOR_EXPORT"
            ? "Copy, download TXT, or export as PDF. Exporting does NOT submit externally."
            : nextStatus === "REJECTED"
              ? "Edit the draft to revise it or reopen for review."
              : "Done.",
      });
    });
  };

  const handleCopy = async (draft: ActionDraftRow) => {
    if (!canExportDraft(draft.status)) return;
    await navigator.clipboard.writeText(draft.draft_content);
    setCopiedId(draft.id);
    setTimeout(
      () => setCopiedId((prev) => (prev === draft.id ? null : prev)),
      2000,
    );
    if (draft.status === "APPROVED_FOR_EXPORT") {
      handleStatusChange("EXPORTED");
    }
  };

  const handleDownloadTxt = (draft: ActionDraftRow) => {
    if (!canExportDraft(draft.status)) return;
    const blob = new Blob([draft.draft_content], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${draft.draft_type}-${draft.id.slice(0, 8)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    if (draft.status === "APPROVED_FOR_EXPORT") {
      handleStatusChange("EXPORTED");
    }
  };

  const handleExportPdf = (draft: ActionDraftRow) => {
    if (!canExportDraft(draft.status)) return;
    const pdfBytes = buildDraftPdfBytes({
      title:
        draft.draft_type === "warranty_claim"
          ? "Warranty Service Request"
          : "Subscription Cancellation Request",
      subject: draft.subject,
      content: draft.draft_content,
      footerNote:
        "Generated by XTrack. Exporting this PDF does NOT submit a claim or cancel a subscription externally.",
    });
    const buffer = pdfBytes.buffer.slice(
      pdfBytes.byteOffset,
      pdfBytes.byteOffset + pdfBytes.byteLength,
    ) as ArrayBuffer;
    const blob = new Blob([buffer], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${draft.draft_type}-${draft.id.slice(0, 8)}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
    if (draft.status === "APPROVED_FOR_EXPORT") {
      handleStatusChange("EXPORTED");
    }
  };

  if (drafts.length === 0) {
    return (
      <EmptyState
        icon={FilePenLine}
        title="No drafts saved yet"
        description="Run a warranty claim or subscription cancellation workflow in AI Agent to generate a versioned, review-ready draft."
        action={
          <SecondaryButton href="/agent" icon={<Sparkles />}>
            Open AI Agent
          </SecondaryButton>
        }
      />
    );
  }

  const selectedItem = selected ? vaultById[selected.vault_item_id] : undefined;
  const linkedDoc =
    selectedItem?.document_id ? documentsById[selectedItem.document_id] : undefined;
  const supportingEvidence = (selected?.supporting_evidence_ids ?? [])
    .map((id) => evidenceById[id])
    .filter((row): row is EvidenceRow => Boolean(row));
  const missingFields = selected?.missing_fields ?? [];
  const exportUnlocked = selected ? canExportDraft(selected.status) : false;

  return (
    <div className="space-y-5">
      <div className="overflow-x-auto pb-1">
        <SegmentedPills
          label="Draft Center sections"
          value={tab}
          onChange={(value) => setTab(value as DraftTab)}
          options={[
            { value: "all", label: "All drafts", count: counts.all },
            {
              value: "warranty_claim",
              label: "Warranty claims",
              count: counts.warranty_claim,
            },
            {
              value: "cancellation",
              label: "Cancellation requests",
              count: counts.cancellation,
            },
            {
              value: "pending_review",
              label: "Pending review",
              count: counts.pending_review,
            },
            {
              value: "approved_for_export",
              label: "Approved for export",
              count: counts.approved_for_export,
            },
            { value: "exported", label: "Exported", count: counts.exported },
          ]}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(19rem,0.85fr)_minmax(0,1.45fr)]">
        {/* Draft list */}
        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="rounded-[1.5rem] border border-dashed border-line px-5 py-8 text-center text-sm text-ink-muted">
              No drafts in this tab yet.
            </div>
          ) : (
            filtered.map((draft) => {
              const item = vaultById[draft.vault_item_id];
              const active = selected?.id === draft.id;
              return (
                <button
                  key={draft.id}
                  type="button"
                  onClick={() => selectDraft(draft)}
                  className={cn(
                    "xt-glass w-full rounded-[1.5rem] p-4 text-left transition-colors",
                    active
                      ? "border-xtrack-primary/70 bg-xtrack-primary/15"
                      : "hover:bg-white/[0.05]",
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge tone="info">
                      {draft.draft_type === "warranty_claim"
                        ? "Warranty claim"
                        : "Cancellation"}
                    </StatusBadge>
                    <StatusBadge tone={STATUS_TONE[draft.status]} dot>
                      {DRAFT_STATUS_LABELS[draft.status]}
                    </StatusBadge>
                  </div>
                  <p className="mt-2.5 text-sm font-semibold text-ink">
                    {draft.subject}
                  </p>
                  <p className="xt-caption mt-0.5 text-ink-muted">
                    {item?.name ?? "Tracked item"}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[0.7rem] text-ink-subtle">
                    <span>
                      Created {formatTimestampInTimezone(draft.created_at, timezone)}
                    </span>
                    <span>·</span>
                    <span>
                      {draft.supporting_evidence_ids?.length ?? 0} evidence
                    </span>
                    {draft.is_user_edited ? (
                      <StatusBadge tone="info">User edited</StatusBadge>
                    ) : null}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Editor & Approval Review Panel */}
        {selected ? (
          <div className="space-y-4">
            <WorkspacePanel
              title="Draft editor & human approval"
              description={`Template ${selected.template_version} · Last modified ${formatTimestampInTimezone(selected.updated_at, timezone)}`}
              icon={FilePenLine}
              action={
                <div className="flex flex-wrap items-center gap-2">
                  {selected.is_user_edited ? (
                    <StatusBadge tone="info">User edited</StatusBadge>
                  ) : null}
                  <StatusBadge tone={STATUS_TONE[selected.status]} dot>
                    {DRAFT_STATUS_LABELS[selected.status]}
                  </StatusBadge>
                </div>
              }
            >
              {error ? (
                <p
                  role="alert"
                  className="mb-4 flex items-start gap-2 rounded-2xl border border-xtrack-orange/45 bg-xtrack-orange/12 px-4 py-3 text-xs text-ink"
                >
                  <CircleAlert className="mt-0.5 size-4 shrink-0 text-xtrack-orange" />
                  {error}
                </p>
              ) : null}

              {feedback ? (
                <div className="mb-4 rounded-2xl border border-xtrack-primary/50 bg-xtrack-primary/15 p-4 text-xs">
                  <p className="flex items-center gap-1.5 font-semibold text-ink">
                    <CheckCircle2 className="size-4 text-xtrack-primary" />
                    {feedback.completed}
                  </p>
                  <p className="mt-1 text-ink-muted">
                    <strong>Information used:</strong> {feedback.usedInfo}
                  </p>
                  {feedback.missingInfo.length > 0 ? (
                    <p className="mt-1 text-xtrack-orange">
                      <strong>Missing info:</strong>{" "}
                      {feedback.missingInfo.join(", ")}
                    </p>
                  ) : null}
                  <p className="mt-1 text-ink-muted">
                    <strong>Next action:</strong> {feedback.nextAction}
                  </p>
                </div>
              ) : null}

              {/* Missing field warning */}
              {missingFields.length > 0 ? (
                <div className="mb-4 rounded-2xl border border-xtrack-orange/40 bg-xtrack-orange/10 px-4 py-3 text-xs text-ink">
                  <p className="font-semibold">
                    Missing / unconfirmed facts detected
                  </p>
                  <p className="mt-1 text-ink-muted">
                    Verify placeholders before exporting:{" "}
                    <strong>{missingFields.join(", ")}</strong>. XTrack never
                    invents serial numbers, warranty terms, or contact details.
                  </p>
                </div>
              ) : null}

              {/* Editor inputs */}
              <div className="space-y-4">
                <TextField
                  label="Subject"
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                />
                <div>
                  <label className="xt-caption mb-1.5 block font-medium text-ink-muted">
                    Message body
                  </label>
                  <textarea
                    rows={14}
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    className="xt-scroll w-full rounded-2xl border border-line bg-xtrack-midnight/75 p-4 font-sans text-xs leading-relaxed text-ink focus:border-xtrack-primary focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <SecondaryButton
                    size="sm"
                    disabled={isPending}
                    icon={
                      isPending ? (
                        <LoaderCircle className="animate-spin" />
                      ) : (
                        <Save />
                      )
                    }
                    onClick={handleSaveEdits}
                  >
                    Save edits
                  </SecondaryButton>
                  {selected.is_user_edited ? (
                    <SecondaryButton
                      size="sm"
                      disabled={isPending}
                      icon={<RotateCcw />}
                      onClick={handleRestore}
                    >
                      Restore original
                    </SecondaryButton>
                  ) : null}
                </div>
              </div>

              {/* Supporting facts & linked source documents */}
              <div className="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
                <div>
                  <p className="xt-meta mb-2 text-[0.65rem] text-ink-subtle">
                    Associated asset &amp; documents
                  </p>
                  {selectedItem ? (
                    <Link
                      href={`/vault/${selectedItem.id}`}
                      className="block rounded-xl border border-line bg-white/[0.03] px-3 py-2 text-xs hover:bg-white/[0.06]"
                    >
                      <span className="font-semibold text-ink">
                        {selectedItem.name}
                      </span>
                      <span className="block text-ink-subtle">
                        {selectedItem.merchant ?? selectedItem.item_type}
                      </span>
                    </Link>
                  ) : null}
                  {linkedDoc ? (
                    <Link
                      href={`/documents/${linkedDoc.id}`}
                      className="mt-2 flex items-center gap-2 rounded-xl border border-line bg-white/[0.03] px-3 py-2 text-xs hover:bg-white/[0.06]"
                    >
                      <FileText className="size-3.5 text-xtrack-orange" />
                      <span className="truncate text-ink">
                        {linkedDoc.file_name}
                      </span>
                    </Link>
                  ) : (
                    <p className="mt-2 text-xs text-ink-subtle">
                      No linked source document.
                    </p>
                  )}
                </div>

                <div>
                  <p className="xt-meta mb-2 text-[0.65rem] text-ink-subtle">
                    Confirmed supporting evidence ({supportingEvidence.length})
                  </p>
                  {supportingEvidence.length === 0 ? (
                    <p className="text-xs text-ink-subtle">
                      No individual evidence rows linked.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 text-xs">
                      {supportingEvidence.slice(0, 4).map((ev) => (
                        <li
                          key={ev.id}
                          className="rounded-xl border border-line bg-white/[0.03] px-3 py-1.5"
                        >
                          <span className="font-semibold text-ink">
                            {ev.field_name}:
                          </span>{" "}
                          <span className="text-ink-muted">
                            {ev.normalised_value ?? ev.raw_value ?? "—"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Explicit Approval Gate */}
              <div className="mt-5 rounded-2xl border border-line bg-white/[0.03] p-4 space-y-3">
                <p className="xt-meta text-[0.65rem] text-ink-subtle">
                  Approval &amp; Export Gate
                </p>
                {selected.status !== "APPROVED_FOR_EXPORT" &&
                selected.status !== "EXPORTED" ? (
                  <>
                    <label className="flex cursor-pointer items-start gap-2.5 text-xs text-ink-muted">
                      <input
                        type="checkbox"
                        checked={approvalChecked}
                        onChange={(e) => setApprovalChecked(e.target.checked)}
                        className="mt-0.5 size-4 accent-xtrack-primary"
                      />
                      <span>
                        I have reviewed this final draft, checked any missing
                        placeholders, and understand that{" "}
                        <strong className="text-ink">
                          exporting does NOT submit a warranty claim or cancel a
                          subscription externally.
                        </strong>
                      </span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <PrimaryButton
                        size="sm"
                        disabled={isPending || !approvalChecked}
                        icon={<Check />}
                        onClick={() =>
                          handleStatusChange("APPROVED_FOR_EXPORT", true)
                        }
                      >
                        Approve for export
                      </PrimaryButton>
                      {selected.status !== "REJECTED" ? (
                        <SecondaryButton
                          size="sm"
                          disabled={isPending}
                          icon={<XCircle />}
                          onClick={() => handleStatusChange("REJECTED")}
                        >
                          Reject draft
                        </SecondaryButton>
                      ) : (
                        <SecondaryButton
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleStatusChange("PENDING_REVIEW")}
                        >
                          Reopen for review
                        </SecondaryButton>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-xtrack-primary">
                    Approved for export.{" "}
                    {selected.exported_at
                      ? `Last exported ${formatTimestampInTimezone(selected.exported_at, timezone)}.`
                      : "Choose an export format below."}
                  </p>
                )}

                <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                  <SecondaryButton
                    size="sm"
                    disabled={!exportUnlocked}
                    icon={<Copy />}
                    onClick={() => void handleCopy(selected)}
                  >
                    {copiedId === selected.id ? "Copied" : "Copy to clipboard"}
                  </SecondaryButton>
                  <SecondaryButton
                    size="sm"
                    disabled={!exportUnlocked}
                    icon={<Download />}
                    onClick={() => handleDownloadTxt(selected)}
                  >
                    Download TXT
                  </SecondaryButton>
                  <SecondaryButton
                    size="sm"
                    disabled={!exportUnlocked}
                    icon={<FileDown />}
                    onClick={() => handleExportPdf(selected)}
                  >
                    Export PDF
                  </SecondaryButton>
                </div>
                {!exportUnlocked ? (
                  <p className="text-[0.7rem] text-ink-subtle">
                    Approve the final version above to unlock copy/TXT/PDF
                    export.
                  </p>
                ) : (
                  <p className="text-[0.7rem] text-ink-subtle">
                    Exporting creates a local copy only. XTrack never sends
                    emails or cancels subscriptions automatically.
                  </p>
                )}
              </div>
            </WorkspacePanel>
          </div>
        ) : null}
      </div>
    </div>
  );
}

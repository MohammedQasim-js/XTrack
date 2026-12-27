"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowRight,
  Ban,
  Check,
  Copy,
  Download,
  FilePenLine,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import {
  IconButton,
  PrimaryButton,
  SecondaryButton,
} from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  AssetIcon,
  documentTypeIcons,
} from "@/components/workspace/asset-icons";
import {
  DocumentStatusBadge,
  DraftStatusBadge,
} from "@/components/workspace/badges";
import { stageAgentPrompt } from "@/lib/agent-prompt";
import {
  documentTypeMeta,
  draftTypeMeta,
  getDemoAsset,
  getDemoDocument,
  type DemoDraft,
  type DraftStatus,
} from "@/lib/demo/data";
import { formatDate } from "@/lib/format";

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="xt-caption shrink-0 text-ink-subtle">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-medium text-ink">
        {children}
      </dd>
    </div>
  );
}

function buildDraftPlainText(draft: DemoDraft): string {
  const lines = [
    draft.title,
    `To: ${draft.recipient}`,
    `Type: ${draftTypeMeta[draft.type]}`,
    "",
    ...draft.sections.flatMap((section) => [
      `${section.heading.toUpperCase()}`,
      section.body,
      "",
    ]),
    "---",
    "Prepared as a draft in XTrack preview (demo data). Not sent automatically.",
  ];
  return lines.join("\n");
}

interface DraftDetailSheetProps {
  draft: DemoDraft | null;
  effectiveStatus: DraftStatus | null;
  isPreviewOverride: boolean;
  onClose: () => void;
  onRequestApprove: (draft: DemoDraft) => void;
  onReturnToPending: (draftId: string) => void;
}

/**
 * Right-side detail sheet for inspecting a warranty claim or cancellation
 * draft, its structured sections, linked evidence, and preview review actions.
 */
export function DraftDetailSheet({
  draft,
  effectiveStatus,
  isPreviewOverride,
  onClose,
  onRequestApprove,
  onReturnToPending,
}: DraftDetailSheetProps) {
  return (
    <Dialog.Root
      open={draft !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="xt-glass-overlay fixed inset-0 z-50" />
        <Dialog.Content className="xt-sheet fixed inset-y-0 right-0 z-50 flex w-full max-w-[32rem] flex-col overflow-hidden">
          {draft && effectiveStatus ? (
            <SheetBody
              draft={draft}
              effectiveStatus={effectiveStatus}
              isPreviewOverride={isPreviewOverride}
              onClose={onClose}
              onRequestApprove={onRequestApprove}
              onReturnToPending={onReturnToPending}
            />
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function SheetBody({
  draft,
  effectiveStatus,
  isPreviewOverride,
  onClose,
  onRequestApprove,
  onReturnToPending,
}: {
  draft: DemoDraft;
  effectiveStatus: DraftStatus;
  isPreviewOverride: boolean;
  onClose: () => void;
  onRequestApprove: (draft: DemoDraft) => void;
  onReturnToPending: (draftId: string) => void;
}) {
  const router = useRouter();
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">(
    "idle",
  );

  const asset = getDemoAsset(draft.assetId);
  const TypeIcon = draft.type === "warranty-claim" ? ShieldCheck : Ban;
  const evidenceDocs = draft.evidenceIds
    .map((id) => getDemoDocument(id))
    .filter((doc): doc is NonNullable<typeof doc> => doc !== undefined);

  const statusNote = isPreviewOverride
    ? effectiveStatus === "approved"
      ? "Marked approved for export in this preview tab only. Nothing was saved or sent."
      : "Returned to pending review in this preview tab only. Nothing was saved or sent."
    : draft.statusNote;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildDraftPlainText(draft));
      setCopyState("copied");
      window.setTimeout(() => setCopyState("idle"), 2000);
    } catch {
      setCopyState("error");
      window.setTimeout(() => setCopyState("idle"), 2500);
    }
  };

  const askAgent = () => {
    stageAgentPrompt(`Review my ${draftTypeMeta[draft.type].toLowerCase()} draft: ${draft.title}.`);
    onClose();
    router.push("/agent");
  };

  return (
    <>
      <div className="border-b border-line px-5 py-5 sm:px-6">
        <div className="flex items-start gap-3 pr-10">
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl border border-line bg-xtrack-primary/20 text-xtrack-orange">
            {asset ? (
              <AssetIcon asset={asset} className="size-5" />
            ) : (
              <FilePenLine aria-hidden="true" className="size-5" />
            )}
          </span>
          <div className="min-w-0">
            <p className="xt-meta text-ink-subtle">
              {draftTypeMeta[draft.type]} draft
            </p>
            <Dialog.Title className="xt-heading-3 mt-1.5">
              {draft.title}
            </Dialog.Title>
            <Dialog.Description className="xt-caption mt-1 text-ink-muted">
              Recipient: {draft.recipient}
            </Dialog.Description>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <DraftStatusBadge status={effectiveStatus} />
          <StatusBadge tone="neutral" icon={TypeIcon}>
            {draftTypeMeta[draft.type]}
          </StatusBadge>
          {isPreviewOverride ? (
            <StatusBadge tone="warning">Preview change</StatusBadge>
          ) : null}
        </div>
        <IconButton
          className="absolute right-4 top-4"
          label="Close draft details"
          icon={<X />}
          size="sm"
          variant="ghost"
          onClick={onClose}
        />
      </div>

      <div className="xt-scroll min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
        <p className="rounded-2xl border border-xtrack-orange/35 bg-xtrack-orange/[0.07] px-4 py-3 text-sm leading-relaxed text-ink-muted">
          {statusNote}{" "}
          <span className="font-medium text-ink">
            XTrack never sends requests automatically.
          </span>
        </p>

        <section aria-label="Draft metadata">
          <h3 className="xt-meta mb-2 text-ink-subtle">Draft details</h3>
          <dl className="divide-y divide-line border-y border-line">
            <DetailRow label="Recipient">{draft.recipient}</DetailRow>
            <DetailRow label="Linked item">
              {asset ? (
                <Link
                  href="/vault"
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 text-xtrack-orange hover:underline"
                >
                  <span>{asset.name}</span>
                  <ArrowRight aria-hidden="true" className="size-3.5" />
                </Link>
              ) : (
                "Not linked"
              )}
            </DetailRow>
            <DetailRow label="Last updated">
              <span className="xt-tabular">{formatDate(draft.updatedAt)}</span>
            </DetailRow>
            {draft.approvedAt && !isPreviewOverride ? (
              <DetailRow label="Approved">
                <span className="xt-tabular">
                  {formatDate(draft.approvedAt)}
                </span>
              </DetailRow>
            ) : null}
            {draft.exportedAt ? (
              <DetailRow label="Exported">
                <span className="xt-tabular">
                  {formatDate(draft.exportedAt)}
                </span>
              </DetailRow>
            ) : null}
          </dl>
        </section>

        <section aria-label="Draft body">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="xt-meta text-ink-subtle">Draft contents</h3>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.04] px-3 py-1 text-xs font-medium text-ink-muted transition-colors hover:bg-white/[0.08] hover:text-ink"
            >
              {copyState === "copied" ? (
                <>
                  <Check aria-hidden="true" className="size-3.5 text-xtrack-orange" />
                  <span>Copied</span>
                </>
              ) : copyState === "error" ? (
                <span>Copy unavailable</span>
              ) : (
                <>
                  <Copy aria-hidden="true" className="size-3.5" />
                  <span>Copy text</span>
                </>
              )}
            </button>
          </div>
          <div className="space-y-3">
            {draft.sections.map((section) => (
              <div
                key={section.heading}
                className="rounded-2xl border border-line bg-white/[0.03] p-4"
              >
                <p className="xt-meta text-[0.62rem] text-ink-subtle">
                  {section.heading}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-ink">
                  {section.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section aria-label="Supporting evidence">
          <h3 className="xt-meta mb-2 text-ink-subtle">
            Evidence documents ({evidenceDocs.length})
          </h3>
          {evidenceDocs.length > 0 ? (
            <ul className="space-y-2">
              {evidenceDocs.map((doc) => {
                const DocIcon = documentTypeIcons[doc.type];
                return (
                  <li
                    key={doc.id}
                    className="flex items-center gap-3 rounded-2xl border border-line bg-white/[0.03] px-3 py-2.5"
                  >
                    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-deep-teal/40 text-ink">
                      <DocIcon aria-hidden="true" className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">
                        {doc.name}
                      </span>
                      <span className="xt-caption block text-ink-subtle">
                        {documentTypeMeta[doc.type]} · {doc.size}
                      </span>
                    </span>
                    <DocumentStatusBadge status={doc.status} />
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed border-line px-4 py-4 text-sm text-ink-muted">
              No evidence documents attached to this sample draft.
            </p>
          )}
          <Link
            href="/documents"
            onClick={onClose}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-xtrack-orange hover:underline"
          >
            Open Documents
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        </section>
      </div>

      <div className="border-t border-line px-5 py-4 sm:px-6">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          {effectiveStatus === "pending-review" ? (
            <>
              <PrimaryButton
                icon={<ShieldCheck />}
                onClick={() => onRequestApprove(draft)}
                className="flex-1"
              >
                Approve for export
              </PrimaryButton>
              <SecondaryButton icon={<Sparkles />} onClick={askAgent}>
                Agent
              </SecondaryButton>
            </>
          ) : effectiveStatus === "approved" ? (
            <>
              <PrimaryButton
                icon={<Download />}
                disabled
                title="Export is not available in this preview"
                className="flex-1"
              >
                Export unavailable
              </PrimaryButton>
              <SecondaryButton
                icon={<RotateCcw />}
                onClick={() => onReturnToPending(draft.id)}
              >
                Return to review
              </SecondaryButton>
            </>
          ) : (
            <>
              <SecondaryButton
                icon={<Copy />}
                onClick={handleCopy}
                className="flex-1"
              >
                {copyState === "copied" ? "Copied draft text" : "Copy draft text"}
              </SecondaryButton>
              <SecondaryButton icon={<Sparkles />} onClick={askAgent}>
                Open in Agent
              </SecondaryButton>
            </>
          )}
        </div>
        <p className="xt-caption mt-2.5 text-ink-subtle">
          {effectiveStatus === "pending-review"
            ? "Approving updates local preview state only. Nothing is exported or sent."
            : effectiveStatus === "approved"
              ? "Export downloads are disabled in this preview. Use Copy text to inspect the plain-text version."
              : "This sample draft is marked exported. You always send requests yourself."}
        </p>
      </div>
    </>
  );
}

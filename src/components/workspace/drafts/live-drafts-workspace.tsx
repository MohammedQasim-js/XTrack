"use client";

import {
  Check,
  Copy,
  Download,
  FilePenLine,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { updateDraftStatusAction } from "@/app/actions/drafts";
import { PrimaryButton, SecondaryButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate } from "@/lib/format";
import type { ActionDraftRow, DraftStatusValue } from "@/lib/supabase/database.types";

const SECTIONS: Array<{ key: DraftStatusValue; title: string }> = [
  { key: "pending_review", title: "Pending review" },
  { key: "approved", title: "Approved for export" },
  { key: "exported", title: "Exported drafts" },
];

export function LiveDraftsWorkspace({
  initialDrafts,
  vaultNames,
}: {
  initialDrafts: ActionDraftRow[];
  vaultNames: Record<string, string>;
}) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<ActionDraftRow[]>(initialDrafts);
  const [expandedId, setExpandedId] = useState<string | null>(
    initialDrafts[0]?.id ?? null,
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleStatus = (draft: ActionDraftRow, status: DraftStatusValue) => {
    startTransition(async () => {
      const res = await updateDraftStatusAction({ id: draft.id, status });
      if (res.ok && res.data) {
        const updated = res.data;
        setDrafts((prev) =>
          prev.map((d) => (d.id === updated.id ? updated : d)),
        );
        router.refresh();
      }
    });
  };

  const handleCopy = async (draft: ActionDraftRow) => {
    await navigator.clipboard.writeText(draft.draft_content);
    setCopiedId(draft.id);
    setTimeout(() => setCopiedId((prev) => (prev === draft.id ? null : prev)), 2000);
  };

  const handleDownload = (draft: ActionDraftRow) => {
    const blob = new Blob([draft.draft_content], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${draft.draft_type}-${draft.id.slice(0, 8)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    if (draft.status !== "exported") {
      handleStatus(draft, "exported");
    }
  };

  if (drafts.length === 0) {
    return (
      <EmptyState
        icon={FilePenLine}
        title="No drafts saved yet"
        description="Run a warranty claim or subscription cancellation workflow in AI Agent to generate an editable, review-ready draft."
        action={
          <SecondaryButton href="/agent" icon={<Sparkles />}>
            Open AI Agent
          </SecondaryButton>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      {SECTIONS.map((section) => {
        const items = drafts.filter((d) => d.status === section.key);
        return (
          <section key={section.key}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="xt-heading-3 text-ink">{section.title}</h2>
              <StatusBadge tone="neutral">{items.length}</StatusBadge>
            </div>
            {items.length === 0 ? (
              <div className="rounded-[1.5rem] border border-dashed border-line px-5 py-5 text-sm text-ink-muted">
                No drafts in {section.title.toLowerCase()}.
              </div>
            ) : (
              <ul className="space-y-4">
                {items.map((draft) => {
                  const isOpen = expandedId === draft.id;
                  return (
                    <li
                      key={draft.id}
                      className="xt-glass xt-glass-subtle rounded-[1.5rem] p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge tone="info">
                              {draft.draft_type === "warranty_claim"
                                ? "Warranty claim"
                                : "Cancellation"}
                            </StatusBadge>
                            <span className="xt-tabular text-xs text-ink-subtle">
                              Updated {formatDate(draft.updated_at.slice(0, 10))}
                            </span>
                          </div>
                          <h3 className="mt-2 text-sm font-semibold text-ink">
                            {draft.subject}
                          </h3>
                          <p className="xt-caption mt-0.5 text-ink-muted">
                            <Link
                              href={`/vault/${draft.vault_item_id}`}
                              className="hover:underline"
                            >
                              {vaultNames[draft.vault_item_id] ?? "Tracked item"}
                            </Link>
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedId(isOpen ? null : draft.id)
                          }
                          className="rounded-full border border-line bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-ink-muted hover:bg-white/[0.08] hover:text-ink"
                        >
                          {isOpen ? "Hide draft" : "Inspect draft"}
                        </button>
                      </div>

                      {isOpen ? (
                        <div className="mt-4 space-y-3 border-t border-line pt-4">
                          <pre className="xt-scroll max-h-80 overflow-y-auto whitespace-pre-wrap rounded-2xl border border-line bg-xtrack-midnight/70 p-4 font-sans text-xs leading-relaxed text-ink">
                            {draft.draft_content}
                          </pre>
                          <div className="flex flex-wrap gap-2">
                            {draft.status === "pending_review" ? (
                              <PrimaryButton
                                size="sm"
                                disabled={isPending}
                                icon={<Check />}
                                onClick={() => handleStatus(draft, "approved")}
                              >
                                Approve for export
                              </PrimaryButton>
                            ) : null}
                            <SecondaryButton
                              size="sm"
                              icon={<Copy />}
                              onClick={() => void handleCopy(draft)}
                            >
                              {copiedId === draft.id ? "Copied" : "Copy text"}
                            </SecondaryButton>
                            <SecondaryButton
                              size="sm"
                              disabled={isPending}
                              icon={<Download />}
                              onClick={() => handleDownload(draft)}
                            >
                              Download .txt
                            </SecondaryButton>
                          </div>
                          <p className="xt-caption text-ink-subtle">
                            Exporting never submits a claim or cancels a
                            subscription externally.
                          </p>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

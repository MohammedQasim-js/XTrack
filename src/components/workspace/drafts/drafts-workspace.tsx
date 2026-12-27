"use client";

import {
  ArrowRight,
  Ban,
  CheckCircle2,
  ClipboardCheck,
  FilePenLine,
  FileText,
  PackageCheck,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
  type LucideIcon,
} from "lucide-react";
import { useMemo, useState } from "react";

import { SecondaryButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { AssetIcon } from "@/components/workspace/asset-icons";
import { DraftStatusBadge } from "@/components/workspace/badges";
import {
  SearchField,
  SegmentedPills,
} from "@/components/workspace/controls";
import { DraftDetailSheet } from "@/components/workspace/drafts/draft-detail-sheet";
import {
  demoDrafts,
  draftStatusMeta,
  draftTypeMeta,
  getDemoAsset,
  type DemoDraft,
  type DraftStatus,
  type DraftType,
} from "@/lib/demo/data";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

type TypeFilter = "all" | DraftType;
type StatusFilter = "all" | DraftStatus;

const STATUS_SECTIONS: Array<{
  status: DraftStatus;
  title: string;
  description: string;
  icon: LucideIcon;
}> = [
  {
    status: "pending-review",
    title: "Pending review",
    description:
      "Drafts waiting for your check before they can be marked ready to export.",
    icon: ClipboardCheck,
  },
  {
    status: "approved",
    title: "Approved for export",
    description:
      "Drafts you approved. Export files are disabled in this preview.",
    icon: CheckCircle2,
  },
  {
    status: "exported",
    title: "Exported drafts",
    description:
      "Sample drafts previously exported. XTrack never sent these to providers.",
    icon: PackageCheck,
  },
];

function DraftCard({
  draft,
  status,
  isOverride,
  onOpen,
}: {
  draft: DemoDraft;
  status: DraftStatus;
  isOverride: boolean;
  onOpen: () => void;
}) {
  const asset = getDemoAsset(draft.assetId);
  const TypeIcon = draft.type === "warranty-claim" ? ShieldCheck : Ban;

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open draft: ${draft.title}`}
      className="xt-glass xt-glass-interactive flex h-full w-full flex-col rounded-[1.5rem] p-5 text-left"
    >
      <span className="flex items-start gap-3">
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl border border-line bg-xtrack-primary/20 text-xtrack-orange">
          {asset ? (
            <AssetIcon asset={asset} className="size-5" />
          ) : (
            <FilePenLine aria-hidden="true" className="size-5" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="neutral" icon={TypeIcon}>
              {draftTypeMeta[draft.type]}
            </StatusBadge>
            {isOverride ? (
              <StatusBadge tone="warning">Preview change</StatusBadge>
            ) : null}
          </span>
          <span className="mt-2 block text-[0.95rem] font-semibold leading-snug text-ink">
            {draft.title}
          </span>
          <span className="xt-caption mt-0.5 block text-ink-muted">
            To: {draft.recipient}
          </span>
        </span>
      </span>

      <span className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5">
        <DraftStatusBadge status={status} />
        <span className="xt-caption inline-flex items-center gap-1.5 text-ink-subtle">
          <FileText aria-hidden="true" className="size-3.5" />
          <span className="xt-tabular">
            {draft.evidenceIds.length}{" "}
            {draft.evidenceIds.length === 1 ? "doc" : "docs"}
          </span>
        </span>
      </span>

      <span className="mt-3 flex items-center justify-between gap-2 text-xs">
        <span className="xt-tabular text-ink-subtle">
          Updated {formatDate(draft.updatedAt)}
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-xtrack-orange">
          Review
          <ArrowRight aria-hidden="true" className="size-3.5" />
        </span>
      </span>
    </button>
  );
}

export function DraftsWorkspace() {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [statusOverrides, setStatusOverrides] = useState<
    Record<string, DraftStatus>
  >({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingApproval, setPendingApproval] = useState<DemoDraft | null>(
    null,
  );

  const getStatus = (draft: DemoDraft): DraftStatus =>
    statusOverrides[draft.id] ?? draft.status;

  const hasOverrides = Object.keys(statusOverrides).length > 0;
  const normalizedQuery = query.trim().toLowerCase();

  const counts = useMemo(() => {
    const byType = { "warranty-claim": 0, cancellation: 0 };
    const byStatus = { "pending-review": 0, approved: 0, exported: 0 };
    for (const draft of demoDrafts) {
      byType[draft.type] += 1;
      const status = statusOverrides[draft.id] ?? draft.status;
      byStatus[status] += 1;
    }
    return { byType, byStatus };
  }, [statusOverrides]);

  const filtered = useMemo(() => {
    return demoDrafts.filter((draft) => {
      const status = statusOverrides[draft.id] ?? draft.status;
      const assetName = getDemoAsset(draft.assetId)?.name ?? "";
      const matchesType = typeFilter === "all" || draft.type === typeFilter;
      const matchesStatus = statusFilter === "all" || status === statusFilter;
      const matchesQuery =
        normalizedQuery.length === 0 ||
        [
          draft.title,
          draft.recipient,
          assetName,
          draftTypeMeta[draft.type],
          draftStatusMeta[status].label,
        ].some((value) => value.toLowerCase().includes(normalizedQuery));
      return matchesType && matchesStatus && matchesQuery;
    });
  }, [normalizedQuery, statusFilter, statusOverrides, typeFilter]);

  const filtersActive =
    typeFilter !== "all" ||
    statusFilter !== "all" ||
    normalizedQuery.length > 0;

  const resetFilters = () => {
    setTypeFilter("all");
    setStatusFilter("all");
    setQuery("");
  };

  const resetOverrides = () => {
    setStatusOverrides({});
  };

  const selectedDraft =
    selectedId !== null
      ? (demoDrafts.find((draft) => draft.id === selectedId) ?? null)
      : null;

  const confirmApprove = () => {
    if (!pendingApproval) return;
    setStatusOverrides((previous) => ({
      ...previous,
      [pendingApproval.id]: "approved",
    }));
    setPendingApproval(null);
  };

  const returnToPending = (draftId: string) => {
    setStatusOverrides((previous) => {
      const original = demoDrafts.find((d) => d.id === draftId);
      if (original && original.status === "pending-review") {
        const next = { ...previous };
        delete next[draftId];
        return next;
      }
      return { ...previous, [draftId]: "pending-review" };
    });
  };

  const visibleSections = STATUS_SECTIONS.filter(
    (section) => statusFilter === "all" || section.status === statusFilter,
  );

  return (
    <>
      {/* Type category cards */}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {(
          [
            {
              type: "warranty-claim" as const,
              title: "Warranty claim drafts",
              description:
                "Prepared from confirmed receipts, warranty cards, and fault notes. Always review before exporting.",
              icon: ShieldCheck,
            },
            {
              type: "cancellation" as const,
              title: "Cancellation drafts",
              description:
                "Notice-aware subscription cancellation messages linked to billing notices and renewal deadlines.",
              icon: Ban,
            },
          ] as const
        ).map((category) => {
          const Icon = category.icon;
          const active = typeFilter === category.type;
          const count = counts.byType[category.type];
          return (
            <button
              key={category.type}
              type="button"
              aria-pressed={active}
              onClick={() => setTypeFilter(active ? "all" : category.type)}
              className={cn(
                "xt-glass xt-glass-interactive flex items-start gap-4 rounded-[1.5rem] p-5 text-left",
                active &&
                  "border-xtrack-primary/65 bg-xtrack-primary/20 shadow-[inset_0_1px_0_rgb(255_255_255/0.12)]",
              )}
            >
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl border border-line bg-xtrack-primary/20 text-xtrack-orange">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-3">
                  <span className="xt-heading-3 text-ink">
                    {category.title}
                  </span>
                  <span className="xt-tabular rounded-full border border-line bg-white/[0.04] px-2.5 py-0.5 text-sm font-bold text-ink">
                    {count}
                  </span>
                </span>
                <span className="xt-caption mt-1.5 block text-ink-muted">
                  {category.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="xt-glass xt-glass-subtle mt-5 rounded-2xl p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <SegmentedPills
            label="Filter by workflow status"
            value={statusFilter}
            onChange={(value) => setStatusFilter(value as StatusFilter)}
            options={[
              { value: "all", label: "All stages", count: demoDrafts.length },
              {
                value: "pending-review",
                label: "Pending review",
                count: counts.byStatus["pending-review"],
              },
              {
                value: "approved",
                label: "Approved for export",
                count: counts.byStatus.approved,
              },
              {
                value: "exported",
                label: "Exported",
                count: counts.byStatus.exported,
              },
            ]}
          />
          <SearchField
            label="Search drafts"
            placeholder="Search draft title or recipient…"
            value={query}
            onChange={setQuery}
            className="w-full lg:max-w-xs"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p
            role="status"
            aria-live="polite"
            className="xt-caption text-ink-subtle"
          >
            Showing{" "}
            <span className="xt-tabular font-semibold text-ink">
              {filtered.length}
            </span>{" "}
            of <span className="xt-tabular">{demoDrafts.length}</span> sample
            drafts. Nothing in Draft Center is ever sent automatically.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {hasOverrides ? (
              <button
                type="button"
                onClick={resetOverrides}
                className="inline-flex items-center gap-1.5 rounded-full border border-xtrack-orange/40 bg-xtrack-orange/10 px-3 py-1.5 text-xs font-medium text-xtrack-orange transition-colors hover:bg-xtrack-orange/18"
              >
                <RotateCcw aria-hidden="true" className="size-3.5" />
                Reset preview changes
              </button>
            ) : null}
            {filtersActive ? (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-white/[0.08] hover:text-ink"
              >
                <X aria-hidden="true" className="size-3.5" />
                Reset filters
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Workflow status sections */}
      {filtered.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon={Search}
            title="No drafts match these filters"
            description="Adjust the category, workflow stage, or search query to inspect the sample drafts."
            action={
              <SecondaryButton onClick={resetFilters}>
                Reset filters
              </SecondaryButton>
            }
          />
        </div>
      ) : (
        <div className="mt-7 space-y-8">
          {visibleSections.map((section) => {
            const Icon = section.icon;
            const sectionDrafts = filtered.filter(
              (draft) => getStatus(draft) === section.status,
            );
            return (
              <section
                key={section.status}
                aria-labelledby={`section-${section.status}`}
              >
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-primary/20 text-xtrack-orange">
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                    <div>
                      <h2
                        id={`section-${section.status}`}
                        className="xt-heading-3 text-ink"
                      >
                        {section.title}
                      </h2>
                      <p className="xt-caption mt-0.5 text-ink-muted">
                        {section.description}
                      </p>
                    </div>
                  </div>
                  <StatusBadge tone={draftStatusMeta[section.status].tone}>
                    {sectionDrafts.length}{" "}
                    {sectionDrafts.length === 1 ? "draft" : "drafts"}
                  </StatusBadge>
                </div>

                {sectionDrafts.length === 0 ? (
                  <div className="rounded-[1.5rem] border border-dashed border-line bg-white/[0.015] px-5 py-6 text-center">
                    <p className="text-sm font-medium text-ink">
                      No drafts in {section.title.toLowerCase()}
                    </p>
                    <p className="xt-caption mt-1 text-ink-muted">
                      Nothing in the current filter view sits in this stage.
                    </p>
                  </div>
                ) : (
                  <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                    {sectionDrafts.map((draft) => (
                      <li key={draft.id} className="min-w-0">
                        <DraftCard
                          draft={draft}
                          status={getStatus(draft)}
                          isOverride={draft.id in statusOverrides}
                          onOpen={() => setSelectedId(draft.id)}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      <DraftDetailSheet
        draft={selectedDraft}
        effectiveStatus={selectedDraft ? getStatus(selectedDraft) : null}
        isPreviewOverride={
          selectedDraft ? selectedDraft.id in statusOverrides : false
        }
        onClose={() => setSelectedId(null)}
        onRequestApprove={(draft) => setPendingApproval(draft)}
        onReturnToPending={returnToPending}
      />

      <ConfirmDialog
        open={pendingApproval !== null}
        onOpenChange={(open) => {
          if (!open) setPendingApproval(null);
        }}
        onConfirm={confirmApprove}
        title="Approve draft for export?"
        description={
          pendingApproval
            ? `This marks "${pendingApproval.title}" as approved for export in this preview tab only. Nothing is saved to a database, exported, or sent to ${pendingApproval.recipient}.`
            : ""
        }
        confirmLabel="Approve in preview"
        cancelLabel="Keep in review"
      />
    </>
  );
}

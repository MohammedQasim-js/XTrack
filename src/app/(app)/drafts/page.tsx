import type { Metadata } from "next";
import { FilePenLine, Sparkles } from "lucide-react";
import { Suspense } from "react";

import { SecondaryButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageContainer } from "@/components/ui/page-container";
import { StatusBadge } from "@/components/ui/status-badge";
import { WorkspacePageHeader } from "@/components/workspace/page-header";
import {
  WorkspaceSkeleton,
  WorkspaceStateGate,
} from "@/components/workspace/preview-state";
import { formatDate } from "@/lib/format";
import { requireUser } from "@/lib/supabase/auth";
import { listVaultItems } from "@/server/services/vault-service";
import { listActionDrafts } from "@/server/services/workspace-records-service";

export const metadata: Metadata = {
  title: "Draft Center",
};

const SECTIONS = [
  { key: "pending_review", title: "Pending review" },
  { key: "approved", title: "Approved for export" },
  { key: "exported", title: "Exported drafts" },
] as const;

async function DraftsContent() {
  await requireUser("/drafts");
  const [drafts, vaultItems] = await Promise.all([
    listActionDrafts(),
    listVaultItems(),
  ]);
  const vaultById = new Map(vaultItems.map((item) => [item.id, item]));

  return (
    <WorkspaceStateGate>
      <PageContainer size="wide" className="py-6 sm:py-8">
        <WorkspacePageHeader
          eyebrow="Draft Center"
          title="Every claim and cancellation stays a draft until you decide."
          description="Your saved warranty claim and cancellation drafts scoped to your Supabase account."
          actions={
            <SecondaryButton href="/agent" icon={<Sparkles />}>
              Ask AI Agent
            </SecondaryButton>
          }
        />

        <div className="mt-6 space-y-6">
          {drafts.length === 0 ? (
            <EmptyState
              icon={FilePenLine}
              title="No drafts saved yet"
              description="Warranty claim and cancellation drafts linked to your vault items will appear here across Pending review, Approved for export, and Exported sections."
              action={
                <SecondaryButton href="/vault">Open My Vault</SecondaryButton>
              }
            />
          ) : (
            SECTIONS.map((section) => {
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
                    <ul className="grid gap-4 sm:grid-cols-2">
                      {items.map((draft) => (
                        <li
                          key={draft.id}
                          className="xt-glass xt-glass-subtle rounded-[1.5rem] p-5"
                        >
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
                          <p className="xt-caption mt-1 text-ink-muted">
                            {vaultById.get(draft.vault_item_id)?.name ??
                              "Tracked item"}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })
          )}
        </div>
      </PageContainer>
    </WorkspaceStateGate>
  );
}

export default function DraftsPage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <DraftsContent />
    </Suspense>
  );
}

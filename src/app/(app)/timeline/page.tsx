import type { Metadata } from "next";
import { Archive, CalendarDays } from "lucide-react";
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
import { listDeadlines } from "@/server/services/workspace-records-service";

export const metadata: Metadata = {
  title: "Timeline",
};

const TYPE_LABELS: Record<string, string> = {
  warranty_expiry: "Warranty expiry",
  subscription_renewal: "Subscription renewal",
  cancellation_deadline: "Cancellation deadline",
  action_reminder: "Action reminder",
};

async function TimelineContent() {
  await requireUser("/timeline");
  const [deadlines, vaultItems] = await Promise.all([
    listDeadlines(),
    listVaultItems(),
  ]);
  const vaultById = new Map(vaultItems.map((item) => [item.id, item]));

  return (
    <WorkspaceStateGate>
      <PageContainer size="wide" className="py-6 sm:py-8">
        <WorkspacePageHeader
          eyebrow="Timeline"
          title="Every deadline, lined up before it sneaks past."
          description="Chronological deadlines stored securely in your Supabase account. No demo records are shown here."
          actions={
            <SecondaryButton href="/vault" icon={<Archive />}>
              Open My Vault
            </SecondaryButton>
          }
        />

        <div className="mt-6">
          {deadlines.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No deadlines tracked yet"
              description="Warranty expiries, subscription renewals, cancellation deadlines, and action reminders linked to your vault items will appear here."
              action={
                <SecondaryButton href="/vault" icon={<Archive />}>
                  Add an item in My Vault
                </SecondaryButton>
              }
            />
          ) : (
            <ul className="space-y-3">
              {deadlines.map((deadline) => {
                const item = vaultById.get(deadline.vault_item_id);
                return (
                  <li
                    key={deadline.id}
                    className="xt-glass xt-glass-subtle flex flex-col gap-3 rounded-[1.5rem] p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge tone="info">
                          {TYPE_LABELS[deadline.deadline_type] ??
                            deadline.deadline_type}
                        </StatusBadge>
                        <StatusBadge tone="neutral">
                          {deadline.status}
                        </StatusBadge>
                      </div>
                      <p className="mt-2 text-sm font-semibold text-ink">
                        {item?.name ?? "Tracked item"}
                      </p>
                    </div>
                    <span className="xt-tabular shrink-0 text-sm font-semibold text-xtrack-orange">
                      {formatDate(deadline.due_at.slice(0, 10))}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </PageContainer>
    </WorkspaceStateGate>
  );
}

export default function TimelinePage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <TimelineContent />
    </Suspense>
  );
}

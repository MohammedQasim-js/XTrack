import type { Metadata } from "next";
import { Archive } from "lucide-react";
import { Suspense } from "react";

import { SecondaryButton } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { WorkspacePageHeader } from "@/components/workspace/page-header";
import {
  WorkspaceSkeleton,
  WorkspaceStateGate,
} from "@/components/workspace/preview-state";
import { LiveTimelineWorkspace } from "@/components/workspace/timeline/live-timeline-workspace";
import { getLocalIsoDateInTimezone } from "@/lib/rules";
import { getAuthenticatedUserDTO } from "@/lib/supabase/auth";
import { listVaultItems } from "@/server/services/vault-service";
import {
  listDeadlines,
  listReminderEvents,
} from "@/server/services/workspace-records-service";

export const metadata: Metadata = {
  title: "Timeline",
};

async function TimelineContent() {
  const user = await getAuthenticatedUserDTO("/timeline");
  const [deadlines, reminders, vaultItems] = await Promise.all([
    listDeadlines(),
    listReminderEvents(),
    listVaultItems(),
  ]);
  const asOfDate = getLocalIsoDateInTimezone(user.timezone);

  return (
    <WorkspaceStateGate>
      <PageContainer size="wide" className="py-6 sm:py-8">
        <WorkspacePageHeader
          eyebrow={`Timeline · ${user.timezone}`}
          title="Every deadline, lined up before it sneaks past."
          description="Live Supabase deadlines synced from the deterministic warranty & renewal engines plus your manual cancellation and action reminders."
          actions={
            <SecondaryButton href="/vault" icon={<Archive />}>
              Open My Vault
            </SecondaryButton>
          }
        />
        <LiveTimelineWorkspace
          initialDeadlines={deadlines}
          initialReminders={reminders}
          vaultItems={vaultItems}
          timezone={user.timezone}
          asOfDate={asOfDate}
        />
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

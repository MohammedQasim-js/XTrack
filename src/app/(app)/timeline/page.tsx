import type { Metadata } from "next";
import { Archive } from "lucide-react";

import { SecondaryButton } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { WorkspacePageHeader } from "@/components/workspace/page-header";
import { WorkspaceStateGate } from "@/components/workspace/preview-state";
import { TimelineWorkspace } from "@/components/workspace/timeline/timeline-workspace";

export const metadata: Metadata = {
  title: "Timeline",
};

export default function TimelinePage() {
  return (
    <WorkspaceStateGate>
      <PageContainer size="wide" className="py-6 sm:py-8">
        <WorkspacePageHeader
          eyebrow="Timeline"
          title="Every deadline, lined up before it sneaks past."
          description="Track warranty expiries, subscription renewals, cancellation deadlines, and action reminders in a chronological list or month calendar. All dates use the sample demo record."
          actions={
            <SecondaryButton href="/vault" icon={<Archive />}>
              Open My Vault
            </SecondaryButton>
          }
        />
        <TimelineWorkspace />
      </PageContainer>
    </WorkspaceStateGate>
  );
}

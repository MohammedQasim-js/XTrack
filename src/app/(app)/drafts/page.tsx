import type { Metadata } from "next";
import { Sparkles } from "lucide-react";
import { Suspense } from "react";

import { SecondaryButton } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { LiveDraftsWorkspace } from "@/components/workspace/drafts/live-drafts-workspace";
import { WorkspacePageHeader } from "@/components/workspace/page-header";
import {
  WorkspaceSkeleton,
  WorkspaceStateGate,
} from "@/components/workspace/preview-state";
import { requireUser } from "@/lib/supabase/auth";
import { listVaultItems } from "@/server/services/vault-service";
import { listActionDrafts } from "@/server/services/workspace-records-service";

export const metadata: Metadata = {
  title: "Draft Center",
};

async function DraftsContent() {
  await requireUser("/drafts");
  const [drafts, vaultItems] = await Promise.all([
    listActionDrafts(),
    listVaultItems(),
  ]);
  const vaultNames = Object.fromEntries(
    vaultItems.map((item) => [item.id, item.name]),
  );

  return (
    <WorkspaceStateGate>
      <PageContainer size="wide" className="py-6 sm:py-8">
        <WorkspacePageHeader
          eyebrow="Draft Center"
          title="Every claim and cancellation stays a draft until you decide."
          description="Review, approve, copy, or export drafts prepared by XTrack's orchestrator. Nothing is ever sent externally."
          actions={
            <SecondaryButton href="/agent" icon={<Sparkles />}>
              Ask AI Agent
            </SecondaryButton>
          }
        />
        <div className="mt-6">
          <LiveDraftsWorkspace
            initialDrafts={drafts}
            vaultNames={vaultNames}
          />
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

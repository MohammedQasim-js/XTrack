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
import { listDraftsWorkspaceData } from "@/server/services/workspace-records-service";

export const metadata: Metadata = {
  title: "Draft Center",
};

async function DraftsContent() {
  await requireUser("/drafts");
  const { drafts, vaultById, documentsById, evidenceById, timezone } =
    await listDraftsWorkspaceData();

  return (
    <WorkspaceStateGate>
      <PageContainer size="wide" className="py-6 sm:py-8">
        <WorkspacePageHeader
          eyebrow={`Draft Center · ${timezone}`}
          title="Every claim and cancellation stays a draft until you decide."
          description="Edit, review evidence, explicitly approve, and export to clipboard, TXT, or PDF. Exporting never submits an external request."
          actions={
            <SecondaryButton href="/agent" icon={<Sparkles />}>
              Ask AI Agent
            </SecondaryButton>
          }
        />
        <div className="mt-6">
          <LiveDraftsWorkspace
            initialDrafts={drafts}
            vaultById={vaultById}
            documentsById={documentsById}
            evidenceById={evidenceById}
            timezone={timezone}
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

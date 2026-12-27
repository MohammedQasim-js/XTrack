import type { Metadata } from "next";
import { Sparkles } from "lucide-react";

import { SecondaryButton } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { DraftsWorkspace } from "@/components/workspace/drafts/drafts-workspace";
import { WorkspacePageHeader } from "@/components/workspace/page-header";
import { WorkspaceStateGate } from "@/components/workspace/preview-state";

export const metadata: Metadata = {
  title: "Draft Center",
};

export default function DraftsPage() {
  return (
    <WorkspaceStateGate>
      <PageContainer size="wide" className="py-6 sm:py-8">
        <WorkspacePageHeader
          eyebrow="Draft Center"
          title="Every claim and cancellation stays a draft until you decide."
          description="Review warranty claim drafts and cancellation drafts across Pending review, Approved for export, and Exported stages. XTrack never sends requests automatically."
          actions={
            <SecondaryButton href="/agent" icon={<Sparkles />}>
              Ask AI Agent
            </SecondaryButton>
          }
        />
        <DraftsWorkspace />
      </PageContainer>
    </WorkspaceStateGate>
  );
}

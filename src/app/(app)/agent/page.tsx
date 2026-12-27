import type { Metadata } from "next";
import { FilePenLine } from "lucide-react";
import { Suspense } from "react";

import { SecondaryButton } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { AgentWorkspace } from "@/components/workspace/agent/agent-workspace";
import { WorkspacePageHeader } from "@/components/workspace/page-header";
import {
  WorkspaceSkeleton,
  WorkspaceStateGate,
} from "@/components/workspace/preview-state";
import { requireUser } from "@/lib/supabase/auth";
import { listAgentRuns } from "@/server/services/workspace-records-service";

export const metadata: Metadata = {
  title: "AI Agent",
};

async function AgentContent() {
  // Enforce verified session before reading persisted agent_runs.
  await requireUser("/agent");
  await listAgentRuns();

  return (
    <WorkspaceStateGate>
      <PageContainer size="wide" className="py-6 sm:py-8">
        <WorkspacePageHeader
          eyebrow="AI Agent"
          title="Evidence-first help, never guesswork."
          description="Protected by your verified session. No AI model or tool runner is connected yet; prompts stay local in this tab."
          actions={
            <SecondaryButton href="/drafts" icon={<FilePenLine />}>
              Open Draft Center
            </SecondaryButton>
          }
        />
        <AgentWorkspace />
      </PageContainer>
    </WorkspaceStateGate>
  );
}

export default function AgentPage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <AgentContent />
    </Suspense>
  );
}

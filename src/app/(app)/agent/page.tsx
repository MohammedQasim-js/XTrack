import type { Metadata } from "next";
import { FilePenLine } from "lucide-react";
import { Suspense } from "react";

import { SecondaryButton } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { LiveAgentWorkspace } from "@/components/workspace/agent/live-agent-workspace";
import { WorkspacePageHeader } from "@/components/workspace/page-header";
import {
  WorkspaceSkeleton,
  WorkspaceStateGate,
} from "@/components/workspace/preview-state";
import { isOpenRouterConfigured } from "@/lib/ai/openrouter-client";
import { requireUser } from "@/lib/supabase/auth";
import { listAgentRuns } from "@/server/services/workspace-records-service";

export const metadata: Metadata = {
  title: "AI Agent",
};

async function AgentContent() {
  await requireUser("/agent");
  const runs = await listAgentRuns();

  return (
    <WorkspaceStateGate>
      <PageContainer size="wide" className="py-6 sm:py-8">
        <WorkspacePageHeader
          eyebrow="AI Agent"
          title="Evidence-first help, never guesswork."
          description="Perplexity Decider V1.3 classifies your intent with strict rate-limit controls, then XTrack runs real RLS-scoped lookups against your vault, documents, and deadlines."
          actions={
            <SecondaryButton href="/drafts" icon={<FilePenLine />}>
              Open Draft Center
            </SecondaryButton>
          }
        />
        <LiveAgentWorkspace
          aiConfigured={isOpenRouterConfigured()}
          initialRuns={runs}
        />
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

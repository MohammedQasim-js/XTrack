import type { Metadata } from "next";
import { FilePenLine } from "lucide-react";

import { SecondaryButton } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { AgentWorkspace } from "@/components/workspace/agent/agent-workspace";
import { WorkspacePageHeader } from "@/components/workspace/page-header";
import { WorkspaceStateGate } from "@/components/workspace/preview-state";

export const metadata: Metadata = {
  title: "AI Agent",
};

export default function AgentPage() {
  return (
    <WorkspaceStateGate>
      <PageContainer size="wide" className="py-6 sm:py-8">
        <WorkspacePageHeader
          eyebrow="AI Agent"
          title="Evidence-first help, never guesswork."
          description="Stage prompts and inspect the agent execution, tool status, retrieved evidence, and clarification panels. No AI model or tools are connected in this preview."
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

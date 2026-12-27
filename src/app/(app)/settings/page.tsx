import type { Metadata } from "next";
import { LayoutDashboard } from "lucide-react";

import { SecondaryButton } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { WorkspacePageHeader } from "@/components/workspace/page-header";
import { WorkspaceStateGate } from "@/components/workspace/preview-state";
import { SettingsWorkspace } from "@/components/workspace/settings/settings-workspace";

export const metadata: Metadata = {
  title: "Settings",
};

export default function SettingsPage() {
  return (
    <WorkspaceStateGate>
      <PageContainer size="wide" className="py-6 sm:py-8">
        <WorkspacePageHeader
          eyebrow="Settings"
          title="Workspace preferences, kept simple and transparent."
          description="Manage profile details, currency, timezone, reminder preferences, security, and account management. Changes stay in this browser tab only."
          actions={
            <SecondaryButton href="/overview" icon={<LayoutDashboard />}>
              Back to Overview
            </SecondaryButton>
          }
        />
        <SettingsWorkspace />
      </PageContainer>
    </WorkspaceStateGate>
  );
}

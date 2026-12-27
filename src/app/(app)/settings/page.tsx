import type { Metadata } from "next";
import { LayoutDashboard } from "lucide-react";
import { Suspense } from "react";

import { SecondaryButton } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { WorkspacePageHeader } from "@/components/workspace/page-header";
import {
  WorkspaceSkeleton,
  WorkspaceStateGate,
} from "@/components/workspace/preview-state";
import { LiveSettingsWorkspace } from "@/components/workspace/settings/live-settings-workspace";
import { getProfileForCurrentUser } from "@/server/services/profile-service";

export const metadata: Metadata = {
  title: "Settings",
};

async function SettingsContent() {
  const user = await getProfileForCurrentUser();

  return (
    <WorkspaceStateGate>
      <PageContainer size="wide" className="py-6 sm:py-8">
        <WorkspacePageHeader
          eyebrow="Settings"
          title="Workspace preferences, kept simple and transparent."
          description="Manage your Supabase profile, currency, timezone, password, session, and data export."
          actions={
            <SecondaryButton href="/overview" icon={<LayoutDashboard />}>
              Back to Overview
            </SecondaryButton>
          }
        />
        <LiveSettingsWorkspace user={user} />
      </PageContainer>
    </WorkspaceStateGate>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <SettingsContent />
    </Suspense>
  );
}

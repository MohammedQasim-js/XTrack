import type { Metadata } from "next";
import { Upload } from "lucide-react";

import { SecondaryButton } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { WorkspacePageHeader } from "@/components/workspace/page-header";
import { WorkspaceStateGate } from "@/components/workspace/preview-state";
import { VaultWorkspace } from "@/components/workspace/vault/vault-workspace";

export const metadata: Metadata = {
  title: "My Vault",
};

export default function VaultPage() {
  return (
    <WorkspaceStateGate>
      <PageContainer size="wide" className="py-6 sm:py-8">
        <WorkspacePageHeader
          eyebrow="My Vault"
          title="Every product and subscription, one calm record."
          description="Search and filter your products and subscriptions. Open any card to see its details, evidence documents, and related dates. All records here are demo data."
          actions={
            <SecondaryButton href="/documents" icon={<Upload />}>
              Add a document
            </SecondaryButton>
          }
        />
        <VaultWorkspace />
      </PageContainer>
    </WorkspaceStateGate>
  );
}

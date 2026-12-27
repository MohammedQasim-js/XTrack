import type { Metadata } from "next";
import { Upload } from "lucide-react";
import { Suspense } from "react";

import { SecondaryButton } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { WorkspacePageHeader } from "@/components/workspace/page-header";
import {
  WorkspaceSkeleton,
  WorkspaceStateGate,
} from "@/components/workspace/preview-state";
import { LiveVaultWorkspace } from "@/components/workspace/vault/live-vault-workspace";
import { getAuthenticatedUserDTO } from "@/lib/supabase/auth";
import { listDocuments } from "@/server/services/documents-service";
import { listVaultItems } from "@/server/services/vault-service";

export const metadata: Metadata = {
  title: "My Vault",
};

async function VaultContent() {
  const user = await getAuthenticatedUserDTO("/vault");
  const [items, documents] = await Promise.all([
    listVaultItems(),
    listDocuments(),
  ]);

  return (
    <WorkspaceStateGate>
      <PageContainer size="wide" className="py-6 sm:py-8">
        <WorkspacePageHeader
          eyebrow="My Vault"
          title="Every product and subscription, one calm record."
          description="Create, search, filter, archive, and manage your products and subscriptions stored privately in Supabase."
          actions={
            <SecondaryButton href="/documents" icon={<Upload />}>
              Add a document
            </SecondaryButton>
          }
        />
        <LiveVaultWorkspace
          initialItems={items}
          documents={documents}
          defaultCurrency={user.currency}
        />
      </PageContainer>
    </WorkspaceStateGate>
  );
}

export default function VaultPage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <VaultContent />
    </Suspense>
  );
}

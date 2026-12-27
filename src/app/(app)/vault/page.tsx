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
import { listVaultItemsWithEvaluations } from "@/server/services/vault-service";

export const metadata: Metadata = {
  title: "My Vault",
};

async function VaultContent() {
  const user = await getAuthenticatedUserDTO("/vault");
  const { items, evaluations, documents, timezone, asOfDate } =
    await listVaultItemsWithEvaluations();

  return (
    <WorkspaceStateGate>
      <PageContainer size="wide" className="py-6 sm:py-8">
        <WorkspacePageHeader
          eyebrow={`My Vault · ${timezone}`}
          title="Every product and subscription, one calm record."
          description="Create, search, filter, sort, archive, and open detailed evidence and deterministic warranty/renewal checks."
          actions={
            <SecondaryButton href="/documents" icon={<Upload />}>
              Add a document
            </SecondaryButton>
          }
        />
        <LiveVaultWorkspace
          initialItems={items}
          evaluations={evaluations}
          documents={documents}
          defaultCurrency={user.currency}
          timezone={timezone}
          asOfDate={asOfDate}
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

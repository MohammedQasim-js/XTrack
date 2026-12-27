import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PageContainer } from "@/components/ui/page-container";
import { WorkspaceSkeleton } from "@/components/workspace/preview-state";
import { VaultItemDetail } from "@/components/workspace/vault/vault-item-detail";
import { requireUser } from "@/lib/supabase/auth";
import { getVaultItemDetailForCurrentUser } from "@/server/services/vault-service";

export const metadata: Metadata = {
  title: "Vault item detail",
};

async function VaultItemDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireUser(`/vault/${id}`);

  const detail = await getVaultItemDetailForCurrentUser(id);
  if (!detail) {
    notFound();
  }

  return (
    <PageContainer size="wide" className="py-6 sm:py-8">
      <VaultItemDetail
        item={detail.item}
        evaluation={detail.evaluation}
        linkedDocuments={detail.linkedDocuments}
        allDocuments={detail.allDocuments}
        evidence={detail.evidence}
        deadlines={detail.deadlines}
        cases={detail.cases}
        drafts={detail.drafts}
        activity={detail.activity}
        timezone={detail.timezone}
        asOfDate={detail.asOfDate}
      />
    </PageContainer>
  );
}

export default function VaultItemDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <VaultItemDetailContent params={params} />
    </Suspense>
  );
}

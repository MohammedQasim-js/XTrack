import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PageContainer } from "@/components/ui/page-container";
import { DocumentReviewWorkspace } from "@/components/workspace/documents/document-review-workspace";
import { WorkspaceSkeleton } from "@/components/workspace/preview-state";
import { requireUser } from "@/lib/supabase/auth";
import { getDocumentWithEvidence } from "@/server/services/documents-service";

export const metadata: Metadata = {
  title: "Review document",
};

async function DocumentReviewContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireUser(`/documents/${id}`);

  let result;
  try {
    result = await getDocumentWithEvidence(id);
  } catch {
    notFound();
  }

  if (!result) {
    notFound();
  }

  return (
    <PageContainer size="wide" className="py-6 sm:py-8">
      <DocumentReviewWorkspace
        initialDocument={result.document}
        initialEvidence={result.evidence}
      />
    </PageContainer>
  );
}

export default function DocumentReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <DocumentReviewContent params={params} />
    </Suspense>
  );
}

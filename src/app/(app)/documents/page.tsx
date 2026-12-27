import type { Metadata } from "next";
import { Suspense } from "react";

import { PageContainer } from "@/components/ui/page-container";
import { LiveDocumentsWorkspace } from "@/components/workspace/documents/live-documents-workspace";
import { WorkspacePageHeader } from "@/components/workspace/page-header";
import {
  WorkspaceSkeleton,
  WorkspaceStateGate,
} from "@/components/workspace/preview-state";
import { requireUser } from "@/lib/supabase/auth";
import { listDocuments } from "@/server/services/documents-service";

export const metadata: Metadata = {
  title: "Documents",
};

async function DocumentsContent() {
  await requireUser("/documents");
  const documents = await listDocuments();

  return (
    <WorkspaceStateGate>
      <PageContainer size="wide" className="py-6 sm:py-8">
        <WorkspacePageHeader
          eyebrow="Documents"
          title="Every receipt and notice, kept with its source."
          description="Upload PDF, JPG, or PNG documents to extract text with PDF.js, run OCR with Tesseract.js when scanned, review evidence snippets, and confirm data before saving to My Vault."
        />
        <LiveDocumentsWorkspace initialDocuments={documents} />
      </PageContainer>
    </WorkspaceStateGate>
  );
}

export default function DocumentsPage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <DocumentsContent />
    </Suspense>
  );
}

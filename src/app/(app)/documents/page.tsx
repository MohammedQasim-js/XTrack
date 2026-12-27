import type { Metadata } from "next";

import { PageContainer } from "@/components/ui/page-container";
import { WorkspacePageHeader } from "@/components/workspace/page-header";
import { WorkspaceStateGate } from "@/components/workspace/preview-state";
import { DocumentsWorkspace } from "@/components/workspace/documents/documents-workspace";

export const metadata: Metadata = {
  title: "Documents",
};

export default function DocumentsPage() {
  return (
    <WorkspaceStateGate>
      <PageContainer size="wide" className="py-6 sm:py-8">
        <WorkspacePageHeader
          eyebrow="Documents"
          title="Every receipt and notice, kept with its source."
          description="Upload receipts, warranty cards, invoices, and renewal notices. Each document shows its processing status, type, and linked record. Storage and uploads are not connected in this preview."
        />
        <DocumentsWorkspace />
      </PageContainer>
    </WorkspaceStateGate>
  );
}

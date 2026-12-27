import "server-only";

import type { AgentStateTracker } from "../state-machine";
import { extractSearchTerms, type ToolContext } from "../tool-registry";
import type {
  AgentClarificationRequest,
  AgentContextPacket,
  AgentEvidencePreview,
  AgentExecutionEvent,
  RegisteredToolName,
} from "../types";

export async function runDocumentLookupPlaybook(params: {
  ctx: ToolContext;
  tracker: AgentStateTracker;
  contextPacket: AgentContextPacket;
}): Promise<{
  summary: string;
  events: AgentExecutionEvent[];
  toolsRun: RegisteredToolName[];
  evidence: AgentEvidencePreview[];
  clarification: AgentClarificationRequest | null;
}> {
  const { contextPacket, tracker } = params;
  const events: AgentExecutionEvent[] = [];
  const terms = extractSearchTerms(contextPacket.query);
  const tStart = performance.now();

  const docs =
    terms.length > 0
      ? contextPacket.documents.filter((doc) => {
          const hay = `${doc.file_name} ${doc.document_type}`.toLowerCase();
          return terms.some((t) => hay.includes(t));
        })
      : contextPacket.documents;

  const matched = docs.length > 0 ? docs : contextPacket.documents.slice(0, 6);
  const needsReview = matched.filter(
    (d) =>
      d.processing_status === "NEEDS_REVIEW" ||
      d.processing_status === "OCR_FAILED",
  );

  events.push({
    id: `doc-lookup-${Math.random().toString(36).slice(2, 8)}`,
    stage: "EVIDENCE_CHECKED",
    label: "Documents searched",
    status: "done",
    tool: "get_asset_evidence",
    detail: `Matched ${matched.length} document(s) (${needsReview.length} need review or retry).`,
    durationMs: Math.round(performance.now() - tStart),
    at: new Date().toISOString(),
  });
  tracker.transition("EVIDENCE_CHECKED");

  const evidence: AgentEvidencePreview[] = matched.slice(0, 6).map((doc) => ({
    id: `doc-${doc.id}`,
    kind: "document",
    title: doc.file_name,
    detail: `${doc.document_type} · ${doc.processing_status}`,
    status: doc.processing_status,
    href: `/documents/${doc.id}`,
  }));

  if (matched.length === 0) {
    tracker.transition("NEEDS_INFORMATION");
    return {
      summary:
        "No uploaded documents found in your account yet. Upload a PDF, JPG, or PNG in Documents.",
      events,
      toolsRun: ["get_asset_evidence"],
      evidence,
      clarification: {
        id: "no-docs",
        title: "Upload a document",
        question: "Drop a receipt, invoice, warranty card, or renewal notice in Documents.",
        missingFields: ["source_document"],
        href: "/documents",
        cta: "Open Documents",
      },
    };
  }

  tracker.transition("COMPLETED");
  return {
    summary: `Found ${matched.length} document(s) in your private vault${needsReview.length > 0 ? ` (${needsReview.length} require review or OCR retry)` : ""}.`,
    events,
    toolsRun: ["get_asset_evidence"],
    evidence,
    clarification: null,
  };
}

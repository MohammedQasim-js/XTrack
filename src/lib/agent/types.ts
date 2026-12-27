import type { UserIntentKey } from "../ai/decision-schemas";
import type { EvaluatedVaultItem } from "../rules";
import type {
  ActionDraftRow,
  CaseRow,
  DeadlineRow,
  DocumentRow,
  EvidenceRow,
  VaultItemRow,
} from "../supabase/database.types";

export const AGENT_RUN_STATES = [
  "RECEIVED",
  "CLASSIFIED",
  "CONTEXT_RETRIEVED",
  "EVIDENCE_CHECKED",
  "NEEDS_INFORMATION",
  "READY_FOR_DRAFT",
  "PENDING_APPROVAL",
  "APPROVED_FOR_EXPORT",
  "EXPORTED",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
] as const;

export type AgentRunState = (typeof AGENT_RUN_STATES)[number];

export type RegisteredToolName =
  | "classify_document"
  | "extract_document_fields"
  | "get_user_vault"
  | "get_asset_evidence"
  | "calculate_warranty_status"
  | "calculate_next_renewal"
  | "create_case"
  | "create_claim_draft"
  | "create_cancellation_draft"
  | "create_in_app_reminder"
  | "request_clarification";

export type ToolResult<T> =
  | {
      ok: true;
      data: T;
      summary: string;
      rowCount?: number;
      evidenceIds?: string[];
    }
  | {
      ok: false;
      code: string;
      message: string;
      retryable: boolean;
    };

export interface AgentExecutionEvent {
  id: string;
  stage: AgentRunState;
  label: string;
  status: "done" | "waiting" | "skipped" | "failed";
  tool?: RegisteredToolName;
  detail: string;
  durationMs: number;
  at: string;
}

export interface AgentEvidencePreview {
  id: string;
  kind: "document" | "evidence" | "vault_item";
  title: string;
  detail: string;
  status: string;
  href: string;
  pageNumber?: number | null;
  span?: [number, number] | null;
}

export interface AgentCandidateItem {
  id: string;
  name: string;
  itemType: "product" | "subscription";
  merchant: string | null;
  status: string;
  readinessLabel: string;
}

export interface AgentClarificationRequest {
  id: string;
  title: string;
  question: string;
  missingFields: string[];
  candidates?: AgentCandidateItem[];
  href?: string;
  cta?: string;
}

export interface AgentDraftSummary {
  id: string;
  vaultItemId: string;
  caseId: string | null;
  draftType: "warranty_claim" | "cancellation";
  subject: string;
  draftContent: string;
  status: string;
}

export interface AgentReminderSummary {
  id: string;
  deadlineId: string;
  reminderKey: string;
  scheduledFor: string;
  status: string;
}

export interface AgentContextPacket {
  userId: string;
  timezone: string;
  asOfDate: string;
  query: string;
  matchedItems: VaultItemRow[];
  evaluationsById: Record<string, EvaluatedVaultItem>;
  documents: DocumentRow[];
  evidence: EvidenceRow[];
  deadlines: DeadlineRow[];
  cases: CaseRow[];
  drafts: ActionDraftRow[];
  recentActivity: Array<{
    kind: string;
    title: string;
    at: string;
  }>;
}

export interface OrchestratorRequest {
  userId: string;
  message: string;
  selectedVaultItemId?: string | null;
  manualIntent?: UserIntentKey | null;
  /** Optional ISO date for reminder_playbook when explicitly provided by user. */
  reminderDate?: string | null;
}

export interface OrchestratorResponse {
  runId: string | null;
  status: AgentRunState;
  lastSuccessfulStage: AgentRunState | null;
  aiMode: "live" | "manual" | "failed" | "unconfigured";
  model: string | null;
  requestId: string | null;
  intentKey: UserIntentKey | null;
  intentConfidence: number | null;
  isCancellation: {
    answered: boolean;
    probabilityTrue: number | null;
  };
  summary: string;
  events: AgentExecutionEvent[];
  toolsRun: RegisteredToolName[];
  evidence: AgentEvidencePreview[];
  clarification: AgentClarificationRequest | null;
  createdCase: { id: string; caseType: string; status: string } | null;
  createdDraft: AgentDraftSummary | null;
  createdReminder: AgentReminderSummary | null;
  error: {
    code: string;
    message: string;
    retryable: boolean;
  } | null;
  canRetry: boolean;
  manualContinuationIntents: Array<{
    intent: UserIntentKey;
    label: string;
  }>;
  durationMs: number;
  cooldownSeconds: number;
}

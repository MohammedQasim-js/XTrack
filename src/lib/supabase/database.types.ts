/**
 * Hand-maintained TypeScript database schema matching:
 * - supabase/migrations/20261227000001_initial_xtrack_schema.sql
 * - supabase/migrations/20261227000002_document_ingestion_pipeline.sql
 * - supabase/migrations/20261227000003_ownership_vault_rules.sql
 * - supabase/migrations/20261227000004_agent_orchestrator_states.sql
 * - supabase/migrations/20261227000005_draft_center_reminders.sql
 *
 * Replace or regenerate with `supabase gen types typescript` once linked to a
 * live Supabase project.
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type DocumentTypeValue =
  | "purchase-receipt"
  | "invoice"
  | "warranty-card"
  | "warranty-policy"
  | "subscription-renewal-notice"
  | "other";

export type DocumentProcessingStatus =
  | "UPLOADED"
  | "PROCESSING"
  | "EXTRACTED"
  | "NEEDS_REVIEW"
  | "CONFIRMED"
  | "OCR_FAILED";

export type ExtractionMethodValue =
  | "pdf-text"
  | "pdf-ocr"
  | "image-ocr"
  | "mixed";

export type EvidenceExtractionMethodValue =
  | "pdf-text"
  | "pdf-ocr"
  | "image-ocr"
  | "manual";

export type VaultItemType = "product" | "subscription";

export type WarrantyStartRule =
  | "purchase_date"
  | "delivery_date"
  | "registration_date"
  | "custom";

export type BillingCycleValue =
  | "weekly"
  | "monthly"
  | "quarterly"
  | "half_yearly"
  | "yearly"
  | "custom";

export type VaultItemStatus =
  | "active"
  | "expiring"
  | "expired"
  | "unconfirmed"
  | "canceled"
  | "archived";

export type EvidenceReviewStatus =
  | "pending"
  | "confirmed"
  | "rejected"
  | "conflicting";

export type DeadlineTypeValue =
  | "warranty_expiry"
  | "subscription_renewal"
  | "cancellation_deadline"
  | "action_reminder";

export type DeadlineOriginValue = "manual" | "rules_engine";
export type DeadlineStatusValue =
  | "upcoming"
  | "completed"
  | "dismissed"
  | "missed";

export type CaseTypeValue =
  | "warranty_claim"
  | "cancellation"
  | "refund"
  | "dispute"
  | "other";

export type CaseStatusValue = "open" | "in_review" | "resolved" | "closed";

export type DraftTypeValue = "warranty_claim" | "cancellation";

export type DraftStatusValue =
  | "DRAFTED"
  | "PENDING_REVIEW"
  | "EDITED"
  | "APPROVED_FOR_EXPORT"
  | "REJECTED"
  | "EXPORTED";

export type AgentRunStatusValue =
  | "RECEIVED"
  | "CLASSIFIED"
  | "CONTEXT_RETRIEVED"
  | "EVIDENCE_CHECKED"
  | "NEEDS_INFORMATION"
  | "READY_FOR_DRAFT"
  | "PENDING_APPROVAL"
  | "APPROVED_FOR_EXPORT"
  | "EXPORTED"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export type ReminderStatusValue =
  | "scheduled"
  | "snoozed"
  | "completed"
  | "dismissed"
  | "sent"
  | "failed";

export type ReminderTypeValue =
  | "warranty_expiry_approaching"
  | "subscription_renewal_approaching"
  | "cancellation_action_required"
  | "missing_document_information"
  | "action_required";

export type ProfileRow = {
  id: string;
  full_name: string;
  timezone: string;
  currency: string;
  created_at: string;
  updated_at: string;
};

export type DocumentRow = {
  id: string;
  user_id: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  sha256: string;
  document_type: DocumentTypeValue;
  processing_status: DocumentProcessingStatus;
  extracted_text: string | null;
  page_count: number | null;
  extraction_method: ExtractionMethodValue | null;
  ocr_confidence: number | null;
  quality_warning: string | null;
  processing_error: string | null;
  processing_metadata: { [key: string]: Json | undefined };
  image_width: number | null;
  image_height: number | null;
  created_at: string;
  updated_at: string;
};

export type VaultItemRow = {
  id: string;
  user_id: string;
  document_id: string | null;
  item_type: VaultItemType;
  name: string;
  merchant: string | null;
  category: string | null;
  amount: number | null;
  currency: string;
  purchase_date: string | null;
  warranty_duration_months: number | null;
  warranty_start_rule: WarrantyStartRule | null;
  warranty_expiry_date: string | null;
  warranty_coverage_summary: string | null;
  billing_cycle: BillingCycleValue | null;
  last_billing_date: string | null;
  next_renewal_date: string | null;
  cancellation_terms: string | null;
  notes: string | null;
  field_provenance: { [key: string]: string | undefined };
  status: VaultItemStatus;
  created_at: string;
  updated_at: string;
};

export type EvidenceRow = {
  id: string;
  user_id: string;
  document_id: string;
  vault_item_id: string | null;
  field_name: string;
  raw_value: string | null;
  normalised_value: string | null;
  source_text: string | null;
  page_number: number | null;
  character_start: number | null;
  character_end: number | null;
  confidence: number | null;
  review_status: EvidenceReviewStatus;
  extraction_model: string | null;
  extraction_method: EvidenceExtractionMethodValue | null;
  is_ambiguous: boolean;
  clarification_prompt: string | null;
  clarification_options: string[] | null;
  confirmed_by: string | null;
  confirmed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type DeadlineRow = {
  id: string;
  user_id: string;
  vault_item_id: string;
  deadline_type: DeadlineTypeValue;
  due_at: string;
  status: DeadlineStatusValue;
  source_evidence_id: string | null;
  origin: DeadlineOriginValue;
  title: string | null;
  created_at: string;
  updated_at: string;
};

export type CaseRow = {
  id: string;
  user_id: string;
  vault_item_id: string;
  case_type: CaseTypeValue;
  issue_description: string;
  status: CaseStatusValue;
  created_at: string;
  updated_at: string;
};

export type ActionDraftRow = {
  id: string;
  user_id: string;
  case_id: string | null;
  vault_item_id: string;
  draft_type: DraftTypeValue;
  subject: string;
  draft_content: string;
  status: DraftStatusValue;
  template_version: string;
  original_subject: string | null;
  original_content: string | null;
  is_user_edited: boolean;
  missing_fields: string[];
  supporting_evidence_ids: string[];
  approved_at: string | null;
  approved_by: string | null;
  exported_at: string | null;
  created_at: string;
  updated_at: string;
};

export type AgentRunRow = {
  id: string;
  user_id: string;
  intent: string;
  execution_steps: Json[];
  decision_results: { [key: string]: Json | undefined };
  status: AgentRunStatusValue;
  last_successful_stage: AgentRunStatusValue | null;
  error_code: string | null;
  error_message: string | null;
  started_at: string;
  completed_at: string | null;
  updated_at: string;
};

export type ReminderEventRow = {
  id: string;
  user_id: string;
  deadline_id: string;
  reminder_key: string;
  reminder_type: ReminderTypeValue;
  title: string | null;
  scheduled_for: string;
  snoozed_until: string | null;
  completed_at: string | null;
  status: ReminderStatusValue;
  created_at: string;
  updated_at: string;
};

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: {
          id: string;
          full_name?: string;
          timezone?: string;
          currency?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          full_name?: string;
          timezone?: string;
          currency?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      documents: {
        Row: DocumentRow;
        Insert: {
          id?: string;
          user_id: string;
          storage_path: string;
          file_name: string;
          mime_type: string;
          size_bytes: number;
          sha256: string;
          document_type?: DocumentTypeValue;
          processing_status?: DocumentProcessingStatus;
          extracted_text?: string | null;
          page_count?: number | null;
          extraction_method?: ExtractionMethodValue | null;
          ocr_confidence?: number | null;
          quality_warning?: string | null;
          processing_error?: string | null;
          processing_metadata?: { [key: string]: Json | undefined };
          image_width?: number | null;
          image_height?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          document_type?: DocumentTypeValue;
          processing_status?: DocumentProcessingStatus;
          extracted_text?: string | null;
          page_count?: number | null;
          extraction_method?: ExtractionMethodValue | null;
          ocr_confidence?: number | null;
          quality_warning?: string | null;
          processing_error?: string | null;
          processing_metadata?: { [key: string]: Json | undefined };
          image_width?: number | null;
          image_height?: number | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      vault_items: {
        Row: VaultItemRow;
        Insert: {
          id?: string;
          user_id: string;
          document_id?: string | null;
          item_type: VaultItemType;
          name: string;
          merchant?: string | null;
          category?: string | null;
          amount?: number | null;
          currency?: string;
          purchase_date?: string | null;
          warranty_duration_months?: number | null;
          warranty_start_rule?: WarrantyStartRule | null;
          warranty_expiry_date?: string | null;
          warranty_coverage_summary?: string | null;
          billing_cycle?: BillingCycleValue | null;
          last_billing_date?: string | null;
          next_renewal_date?: string | null;
          cancellation_terms?: string | null;
          notes?: string | null;
          field_provenance?: { [key: string]: string | undefined };
          status?: VaultItemStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          document_id?: string | null;
          item_type?: VaultItemType;
          name?: string;
          merchant?: string | null;
          category?: string | null;
          amount?: number | null;
          currency?: string;
          purchase_date?: string | null;
          warranty_duration_months?: number | null;
          warranty_start_rule?: WarrantyStartRule | null;
          warranty_expiry_date?: string | null;
          warranty_coverage_summary?: string | null;
          billing_cycle?: BillingCycleValue | null;
          last_billing_date?: string | null;
          next_renewal_date?: string | null;
          cancellation_terms?: string | null;
          notes?: string | null;
          field_provenance?: { [key: string]: string | undefined };
          status?: VaultItemStatus;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "vault_items_document_fk";
            columns: ["document_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "documents";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      evidence: {
        Row: EvidenceRow;
        Insert: {
          id?: string;
          user_id: string;
          document_id: string;
          vault_item_id?: string | null;
          field_name: string;
          raw_value?: string | null;
          normalised_value?: string | null;
          source_text?: string | null;
          page_number?: number | null;
          character_start?: number | null;
          character_end?: number | null;
          confidence?: number | null;
          review_status?: EvidenceReviewStatus;
          extraction_model?: string | null;
          extraction_method?: EvidenceExtractionMethodValue | null;
          is_ambiguous?: boolean;
          clarification_prompt?: string | null;
          clarification_options?: string[] | null;
          confirmed_by?: string | null;
          confirmed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          vault_item_id?: string | null;
          raw_value?: string | null;
          normalised_value?: string | null;
          source_text?: string | null;
          page_number?: number | null;
          character_start?: number | null;
          character_end?: number | null;
          confidence?: number | null;
          review_status?: EvidenceReviewStatus;
          extraction_model?: string | null;
          extraction_method?: EvidenceExtractionMethodValue | null;
          is_ambiguous?: boolean;
          clarification_prompt?: string | null;
          clarification_options?: string[] | null;
          confirmed_by?: string | null;
          confirmed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      deadlines: {
        Row: DeadlineRow;
        Insert: {
          id?: string;
          user_id: string;
          vault_item_id: string;
          deadline_type: DeadlineTypeValue;
          due_at: string;
          status?: DeadlineStatusValue;
          source_evidence_id?: string | null;
          origin?: DeadlineOriginValue;
          title?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          deadline_type?: DeadlineTypeValue;
          due_at?: string;
          status?: DeadlineStatusValue;
          source_evidence_id?: string | null;
          origin?: DeadlineOriginValue;
          title?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      cases: {
        Row: CaseRow;
        Insert: {
          id?: string;
          user_id: string;
          vault_item_id: string;
          case_type: CaseTypeValue;
          issue_description: string;
          status?: CaseStatusValue;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          case_type?: CaseTypeValue;
          issue_description?: string;
          status?: CaseStatusValue;
          updated_at?: string;
        };
        Relationships: [];
      };
      action_drafts: {
        Row: ActionDraftRow;
        Insert: {
          id?: string;
          user_id: string;
          case_id?: string | null;
          vault_item_id: string;
          draft_type: DraftTypeValue;
          subject: string;
          draft_content: string;
          status?: DraftStatusValue;
          template_version?: string;
          original_subject?: string | null;
          original_content?: string | null;
          is_user_edited?: boolean;
          missing_fields?: string[];
          supporting_evidence_ids?: string[];
          approved_at?: string | null;
          approved_by?: string | null;
          exported_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          case_id?: string | null;
          draft_type?: DraftTypeValue;
          subject?: string;
          draft_content?: string;
          status?: DraftStatusValue;
          template_version?: string;
          original_subject?: string | null;
          original_content?: string | null;
          is_user_edited?: boolean;
          missing_fields?: string[];
          supporting_evidence_ids?: string[];
          approved_at?: string | null;
          approved_by?: string | null;
          exported_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      agent_runs: {
        Row: AgentRunRow;
        Insert: {
          id?: string;
          user_id: string;
          intent: string;
          execution_steps?: Json[];
          decision_results?: { [key: string]: Json | undefined };
          status?: AgentRunStatusValue;
          last_successful_stage?: AgentRunStatusValue | null;
          error_code?: string | null;
          error_message?: string | null;
          started_at?: string;
          completed_at?: string | null;
          updated_at?: string;
        };
        Update: {
          intent?: string;
          execution_steps?: Json[];
          decision_results?: { [key: string]: Json | undefined };
          status?: AgentRunStatusValue;
          last_successful_stage?: AgentRunStatusValue | null;
          error_code?: string | null;
          error_message?: string | null;
          completed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      reminder_events: {
        Row: ReminderEventRow;
        Insert: {
          id?: string;
          user_id: string;
          deadline_id: string;
          reminder_key: string;
          reminder_type?: ReminderTypeValue;
          title?: string | null;
          scheduled_for: string;
          snoozed_until?: string | null;
          completed_at?: string | null;
          status?: ReminderStatusValue;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          reminder_type?: ReminderTypeValue;
          title?: string | null;
          scheduled_for?: string;
          snoozed_until?: string | null;
          completed_at?: string | null;
          status?: ReminderStatusValue;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

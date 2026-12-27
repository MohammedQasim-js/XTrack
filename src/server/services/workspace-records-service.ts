import "server-only";

import * as z from "zod";

import { canTransitionDraftStatus } from "@/lib/drafts/approval-state-machine";
import { buildReminderCandidates } from "@/lib/reminders/generator";
import {
  evaluateVaultItem,
  getLocalIsoDateInTimezone,
  isoDateToUtcTimestamp,
} from "@/lib/rules";
import type {
  ActionDraftRow,
  AgentRunRow,
  CaseRow,
  Database,
  DeadlineRow,
  DocumentRow,
  EvidenceRow,
  Json,
  ReminderEventRow,
  VaultItemRow,
} from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createActionDraftSchema,
  createAgentRunSchema,
  createCaseSchema,
  createDeadlineSchema,
  createEvidenceSchema,
  createReminderEventSchema,
  updateActionDraftContentSchema,
  updateActionDraftStatusSchema,
  updateAgentRunSchema,
  updateDeadlineStatusSchema,
  updateReminderEventStatusSchema,
} from "@/lib/validation/domain";
import { mapPostgresError, ServiceError } from "@/server/services/errors";
import {
  getUserTimezone,
  normalizeVaultItemRow,
} from "@/server/services/rules-sync";
import { requireServiceUser } from "@/server/services/session";

export async function listEvidence(): Promise<EvidenceRow[]> {
  const user = await requireServiceUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("evidence")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw mapPostgresError(error, "listing evidence");
  return (data ?? []) as EvidenceRow[];
}

export async function createEvidence(rawInput: unknown): Promise<EvidenceRow> {
  const user = await requireServiceUser();
  const parsed = createEvidenceSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Invalid evidence record.",
      400,
      z.flattenError(parsed.error).fieldErrors,
    );
  }
  const input = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("evidence")
    .insert({
      user_id: user.id,
      document_id: input.documentId,
      vault_item_id: input.vaultItemId ?? null,
      field_name: input.fieldName,
      raw_value: input.rawValue ?? null,
      normalised_value: input.normalisedValue ?? null,
      source_text: input.sourceText ?? null,
      page_number: input.pageNumber ?? null,
      character_start: input.characterStart ?? null,
      character_end: input.characterEnd ?? null,
      confidence: input.confidence ?? null,
      review_status: input.reviewStatus,
      extraction_model: input.extractionModel ?? null,
    })
    .select("*")
    .single();

  if (error || !data) throw mapPostgresError(error ?? {}, "creating evidence");
  return data as EvidenceRow;
}

export async function listDeadlines(): Promise<DeadlineRow[]> {
  const user = await requireServiceUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("deadlines")
    .select("*")
    .eq("user_id", user.id)
    .order("due_at", { ascending: true });

  if (error) throw mapPostgresError(error, "listing deadlines");
  return (data ?? []) as DeadlineRow[];
}

export async function createDeadline(rawInput: unknown): Promise<DeadlineRow> {
  const user = await requireServiceUser();
  const parsed = createDeadlineSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Invalid deadline record.",
      400,
      z.flattenError(parsed.error).fieldErrors,
    );
  }
  const input = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("deadlines")
    .insert({
      user_id: user.id,
      vault_item_id: input.vaultItemId,
      deadline_type: input.deadlineType,
      due_at: input.dueAt,
      status: input.status,
      source_evidence_id: input.sourceEvidenceId ?? null,
      origin: input.origin,
      title: input.title ?? null,
    })
    .select("*")
    .single();

  if (error || !data) throw mapPostgresError(error ?? {}, "creating deadline");
  return data as DeadlineRow;
}

export async function updateDeadlineStatus(
  rawInput: unknown,
): Promise<DeadlineRow> {
  const user = await requireServiceUser();
  const parsed = updateDeadlineStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid deadline update.", 400);
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("deadlines")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) throw mapPostgresError(error ?? {}, "updating deadline");
  return data as DeadlineRow;
}

export async function deleteDeadline(id: string): Promise<void> {
  const user = await requireServiceUser();
  const parsedId = z.uuid().safeParse(id);
  if (!parsedId.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid deadline ID.", 400);
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("deadlines")
    .delete()
    .eq("id", parsedId.data)
    .eq("user_id", user.id);

  if (error) throw mapPostgresError(error, "deleting deadline");
}

export async function listCases(): Promise<CaseRow[]> {
  const user = await requireServiceUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("cases")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw mapPostgresError(error, "listing cases");
  return (data ?? []) as CaseRow[];
}

export async function createCase(rawInput: unknown): Promise<CaseRow> {
  const user = await requireServiceUser();
  const parsed = createCaseSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Invalid case record.",
      400,
      z.flattenError(parsed.error).fieldErrors,
    );
  }
  const input = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("cases")
    .insert({
      user_id: user.id,
      vault_item_id: input.vaultItemId,
      case_type: input.caseType,
      issue_description: input.issueDescription,
      status: input.status,
    })
    .select("*")
    .single();

  if (error || !data) throw mapPostgresError(error ?? {}, "creating case");
  return data as CaseRow;
}

export async function listActionDrafts(): Promise<ActionDraftRow[]> {
  const user = await requireServiceUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("action_drafts")
    .select("*")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  if (error) throw mapPostgresError(error, "listing drafts");
  return (data ?? []) as ActionDraftRow[];
}

export async function createActionDraft(
  rawInput: unknown,
): Promise<ActionDraftRow> {
  const user = await requireServiceUser();
  const parsed = createActionDraftSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Invalid draft payload.",
      400,
      z.flattenError(parsed.error).fieldErrors,
    );
  }
  const input = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("action_drafts")
    .insert({
      user_id: user.id,
      case_id: input.caseId ?? null,
      vault_item_id: input.vaultItemId,
      draft_type: input.draftType,
      subject: input.subject,
      draft_content: input.draftContent,
      original_subject: input.originalSubject ?? input.subject,
      original_content: input.originalContent ?? input.draftContent,
      template_version: input.templateVersion,
      is_user_edited: false,
      missing_fields: input.missingFields,
      supporting_evidence_ids: input.supportingEvidenceIds,
      status: input.status,
    })
    .select("*")
    .single();

  if (error || !data) throw mapPostgresError(error ?? {}, "creating draft");
  return data as ActionDraftRow;
}

export async function updateActionDraftContent(
  rawInput: unknown,
): Promise<ActionDraftRow> {
  const user = await requireServiceUser();
  const parsed = updateActionDraftContentSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid draft edits.",
      400,
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: existing, error: loadErr } = await supabase
    .from("action_drafts")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (loadErr) throw mapPostgresError(loadErr, "loading draft");
  if (!existing) throw new ServiceError("NOT_FOUND", "Draft not found.", 404);

  const current = existing as ActionDraftRow;
  if (current.status !== "EDITED" && !canTransitionDraftStatus(current.status, "EDITED")) {
    throw new ServiceError(
      "CONFLICT",
      `Draft cannot be edited from status ${current.status}.`,
      409,
    );
  }

  const { data, error } = await supabase
    .from("action_drafts")
    .update({
      subject: parsed.data.subject,
      draft_content: parsed.data.draftContent,
      original_subject: current.original_subject ?? current.subject,
      original_content: current.original_content ?? current.draft_content,
      is_user_edited: true,
      status: "EDITED",
    })
    .eq("id", current.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) throw mapPostgresError(error ?? {}, "saving draft edits");
  return data as ActionDraftRow;
}

export async function restoreOriginalActionDraft(
  id: string,
): Promise<ActionDraftRow> {
  const user = await requireServiceUser();
  const parsedId = z.uuid().safeParse(id);
  if (!parsedId.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid draft ID.", 400);
  }

  const supabase = await createSupabaseServerClient();
  const { data: existing, error: loadErr } = await supabase
    .from("action_drafts")
    .select("*")
    .eq("id", parsedId.data)
    .eq("user_id", user.id)
    .maybeSingle();

  if (loadErr) throw mapPostgresError(loadErr, "loading draft");
  if (!existing) throw new ServiceError("NOT_FOUND", "Draft not found.", 404);

  const current = existing as ActionDraftRow;
  const restoredSubject = current.original_subject ?? current.subject;
  const restoredContent = current.original_content ?? current.draft_content;

  const { data, error } = await supabase
    .from("action_drafts")
    .update({
      subject: restoredSubject,
      draft_content: restoredContent,
      is_user_edited: false,
      status: "PENDING_REVIEW",
    })
    .eq("id", current.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) throw mapPostgresError(error ?? {}, "restoring draft");
  return data as ActionDraftRow;
}

export async function updateActionDraftStatus(
  rawInput: unknown,
): Promise<ActionDraftRow> {
  const user = await requireServiceUser();
  const parsed = updateActionDraftStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid draft status.", 400);
  }

  const supabase = await createSupabaseServerClient();
  const { data: existing, error: loadErr } = await supabase
    .from("action_drafts")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (loadErr) throw mapPostgresError(loadErr, "loading draft");
  if (!existing) throw new ServiceError("NOT_FOUND", "Draft not found.", 404);

  const current = existing as ActionDraftRow;
  const next = parsed.data.status;

  if (current.status !== next && !canTransitionDraftStatus(current.status, next)) {
    throw new ServiceError(
      "CONFLICT",
      `Invalid draft status transition: ${current.status} -> ${next}.`,
      409,
    );
  }

  if (next === "APPROVED_FOR_EXPORT" && !parsed.data.approvedConfirmed) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Explicit approval confirmation is required before approving a draft for export.",
      400,
    );
  }

  const nowIso = new Date().toISOString();
  const patch: Database["public"]["Tables"]["action_drafts"]["Update"] = {
    status: next,
  };
  if (next === "APPROVED_FOR_EXPORT") {
    patch.approved_at = nowIso;
    patch.approved_by = user.id;
  } else if (next === "EXPORTED") {
    patch.exported_at = nowIso;
  }

  const { data, error } = await supabase
    .from("action_drafts")
    .update(patch)
    .eq("id", current.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) throw mapPostgresError(error ?? {}, "updating draft");
  return data as ActionDraftRow;
}

export async function listDraftsWorkspaceData(): Promise<{
  drafts: ActionDraftRow[];
  vaultById: Record<string, VaultItemRow>;
  documentsById: Record<string, DocumentRow>;
  evidenceById: Record<string, EvidenceRow>;
  timezone: string;
}> {
  const user = await requireServiceUser();
  const supabase = await createSupabaseServerClient();

  const [timezone, draftsRes, vaultRes, docsRes, evRes] = await Promise.all([
    getUserTimezone(user.id),
    supabase
      .from("action_drafts")
      .select("*")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false }),
    supabase.from("vault_items").select("*").eq("user_id", user.id),
    supabase.from("documents").select("*").eq("user_id", user.id),
    supabase.from("evidence").select("*").eq("user_id", user.id),
  ]);

  const vaultById: Record<string, VaultItemRow> = {};
  for (const r of vaultRes.data ?? []) {
    const norm = normalizeVaultItemRow(r as VaultItemRow);
    vaultById[norm.id] = norm;
  }
  const documentsById: Record<string, DocumentRow> = {};
  for (const d of (docsRes.data ?? []) as DocumentRow[]) {
    documentsById[d.id] = d;
  }
  const evidenceById: Record<string, EvidenceRow> = {};
  for (const e of (evRes.data ?? []) as EvidenceRow[]) {
    evidenceById[e.id] = e;
  }

  return {
    drafts: (draftsRes.data ?? []) as ActionDraftRow[],
    vaultById,
    documentsById,
    evidenceById,
    timezone,
  };
}

export async function listAgentRuns(): Promise<AgentRunRow[]> {
  const user = await requireServiceUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("agent_runs")
    .select("*")
    .eq("user_id", user.id)
    .order("started_at", { ascending: false });

  if (error) throw mapPostgresError(error, "listing agent runs");
  return (data ?? []) as AgentRunRow[];
}

export async function createAgentRun(rawInput: unknown): Promise<AgentRunRow> {
  const user = await requireServiceUser();
  const parsed = createAgentRunSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid agent run payload.", 400);
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("agent_runs")
    .insert({
      user_id: user.id,
      intent: parsed.data.intent,
      execution_steps: parsed.data.executionSteps as Json[],
      decision_results: parsed.data.decisionResults as {
        [key: string]: Json | undefined;
      },
      status: parsed.data.status,
      last_successful_stage: parsed.data.lastSuccessfulStage ?? null,
      error_code: parsed.data.errorCode ?? null,
      error_message: parsed.data.errorMessage ?? null,
      completed_at: parsed.data.completedAt ?? null,
    })
    .select("*")
    .single();

  if (error || !data) throw mapPostgresError(error ?? {}, "creating agent run");
  return data as AgentRunRow;
}

export async function getAgentRunById(id: string): Promise<AgentRunRow | null> {
  const user = await requireServiceUser();
  const parsedId = z.uuid().safeParse(id);
  if (!parsedId.success) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("agent_runs")
    .select("*")
    .eq("id", parsedId.data)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw mapPostgresError(error, "loading agent run");
  return (data as AgentRunRow | null) ?? null;
}

export async function updateAgentRun(rawInput: unknown): Promise<AgentRunRow> {
  const user = await requireServiceUser();
  const parsed = updateAgentRunSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid agent run update.", 400);
  }
  const patch: Database["public"]["Tables"]["agent_runs"]["Update"] = {};
  if (parsed.data.intent !== undefined) patch.intent = parsed.data.intent;
  if (parsed.data.executionSteps !== undefined) {
    patch.execution_steps = parsed.data.executionSteps as Json[];
  }
  if (parsed.data.decisionResults !== undefined) {
    patch.decision_results = parsed.data.decisionResults as {
      [key: string]: Json | undefined;
    };
  }
  if (parsed.data.status !== undefined) patch.status = parsed.data.status;
  if (parsed.data.lastSuccessfulStage !== undefined) {
    patch.last_successful_stage = parsed.data.lastSuccessfulStage;
  }
  if (parsed.data.errorCode !== undefined) {
    patch.error_code = parsed.data.errorCode;
  }
  if (parsed.data.errorMessage !== undefined) {
    patch.error_message = parsed.data.errorMessage;
  }
  if (parsed.data.completedAt !== undefined) {
    patch.completed_at = parsed.data.completedAt;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("agent_runs")
    .update(patch)
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) throw mapPostgresError(error ?? {}, "updating agent run");
  return data as AgentRunRow;
}

export async function listReminderEvents(): Promise<ReminderEventRow[]> {
  const user = await requireServiceUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("reminder_events")
    .select("*")
    .eq("user_id", user.id)
    .order("scheduled_for", { ascending: true });

  if (error) throw mapPostgresError(error, "listing reminder events");
  return (data ?? []) as ReminderEventRow[];
}

export async function createReminderEvent(
  rawInput: unknown,
): Promise<ReminderEventRow> {
  const user = await requireServiceUser();
  const parsed = createReminderEventSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid reminder event.", 400);
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("reminder_events")
    .insert({
      user_id: user.id,
      deadline_id: parsed.data.deadlineId,
      reminder_key: parsed.data.reminderKey,
      reminder_type: parsed.data.reminderType,
      title: parsed.data.title ?? null,
      scheduled_for: parsed.data.scheduledFor,
      status: parsed.data.status,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? {}, "creating reminder event");
  }
  return data as ReminderEventRow;
}

export async function updateReminderEventStatus(
  rawInput: unknown,
): Promise<ReminderEventRow> {
  const user = await requireServiceUser();
  const parsed = updateReminderEventStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid reminder action.", 400);
  }

  const patch: Database["public"]["Tables"]["reminder_events"]["Update"] = {};
  if (parsed.data.action === "complete") {
    patch.status = "completed";
    patch.completed_at = new Date().toISOString();
    patch.snoozed_until = null;
  } else if (parsed.data.action === "dismiss") {
    patch.status = "dismissed";
    patch.snoozed_until = null;
  } else {
    patch.status = "snoozed";
    const defaultSnooze = new Date(Date.now() + 3 * 86_400_000).toISOString();
    patch.snoozed_until = parsed.data.snoozedUntil ?? defaultSnooze;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("reminder_events")
    .update(patch)
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? {}, "updating reminder");
  }
  return data as ReminderEventRow;
}

/**
 * Idempotently generates all eligible in-app reminders using stable unique
 * `reminder_key` values. Safe to call repeatedly without duplicating rows.
 */
export async function syncRemindersForCurrentUser(): Promise<{
  createdCount: number;
  reminders: ReminderEventRow[];
}> {
  const user = await requireServiceUser();
  const supabase = await createSupabaseServerClient();

  const [timezone, vaultRes, evRes, docsRes, dlRes, existingRemRes] =
    await Promise.all([
      getUserTimezone(user.id),
      supabase.from("vault_items").select("*").eq("user_id", user.id),
      supabase.from("evidence").select("*").eq("user_id", user.id),
      supabase
        .from("documents")
        .select("id, processing_status")
        .eq("user_id", user.id),
      supabase.from("deadlines").select("*").eq("user_id", user.id),
      supabase.from("reminder_events").select("*").eq("user_id", user.id),
    ]);

  const asOfDate = getLocalIsoDateInTimezone(timezone);
  const items = (vaultRes.data ?? []).map((r) =>
    normalizeVaultItemRow(r as VaultItemRow),
  );
  const evidence = (evRes.data ?? []) as EvidenceRow[];
  const docStatusById = new Map<string, string>(
    (docsRes.data ?? []).map((d) => [d.id as string, d.processing_status as string]),
  );
  const deadlines = (dlRes.data ?? []) as DeadlineRow[];
  const existingKeys = new Set(
    ((existingRemRes.data ?? []) as ReminderEventRow[]).map(
      (r) => r.reminder_key,
    ),
  );

  const evaluations = Object.fromEntries(
    items.map((item) => [
      item.id,
      evaluateVaultItem({
        item,
        evidenceRows: evidence,
        asOfDate,
        linkedDocumentStatus: item.document_id
          ? (docStatusById.get(item.document_id) ?? null)
          : null,
      }),
    ]),
  );

  const candidates = buildReminderCandidates({
    items,
    evaluations,
    deadlines,
    asOfDate,
  });

  let createdCount = 0;
  for (const candidate of candidates) {
    if (existingKeys.has(candidate.reminderKey)) continue;

    // Locate an existing upcoming deadline or create a lightweight manual one.
    let deadlineId = deadlines.find(
      (d) =>
        d.vault_item_id === candidate.vaultItemId &&
        d.deadline_type === candidate.deadlineType &&
        d.status === "upcoming",
    )?.id;

    if (!deadlineId) {
      const { data: createdDl } = await supabase
        .from("deadlines")
        .insert({
          user_id: user.id,
          vault_item_id: candidate.vaultItemId,
          deadline_type: candidate.deadlineType,
          due_at: candidate.scheduledFor || isoDateToUtcTimestamp(asOfDate),
          status: "upcoming",
          origin: "rules_engine",
          title: candidate.title,
        })
        .select("id")
        .single();
      deadlineId = createdDl?.id as string | undefined;
    }

    if (!deadlineId) continue;

    const { error } = await supabase
      .from("reminder_events")
      .upsert(
        {
          user_id: user.id,
          deadline_id: deadlineId,
          reminder_key: candidate.reminderKey,
          reminder_type: candidate.reminderType,
          title: candidate.title,
          scheduled_for: candidate.scheduledFor,
          status: "scheduled",
        },
        { onConflict: "user_id,deadline_id,reminder_key", ignoreDuplicates: true },
      );

    if (!error) {
      existingKeys.add(candidate.reminderKey);
      createdCount += 1;
    }
  }

  const reminders = await listReminderEvents();
  return { createdCount, reminders };
}

export interface UnifiedActivityItem {
  id: string;
  kind:
    | "upload"
    | "confirmation"
    | "asset_created"
    | "asset_updated"
    | "assessment"
    | "draft"
    | "approval"
    | "export"
    | "reminder"
    | "agent";
  timestamp: string;
  title: string;
  description: string;
  href: string;
}

/**
 * Builds a chronological audit trail from real persisted Supabase records
 * across uploads, confirmations, vault changes, evaluations, drafts, approvals,
 * exports, reminders, and agent runs.
 */
export async function listUnifiedActivityHistory(
  limit = 20,
): Promise<UnifiedActivityItem[]> {
  const user = await requireServiceUser();
  const supabase = await createSupabaseServerClient();

  const [docsRes, evRes, vaultRes, draftsRes, remindersRes, runsRes] =
    await Promise.all([
      supabase
        .from("documents")
        .select("id, file_name, processing_status, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(8),
      supabase
        .from("evidence")
        .select("id, document_id, field_name, extraction_method, confirmed_at")
        .eq("user_id", user.id)
        .not("confirmed_at", "is", null)
        .order("confirmed_at", { ascending: false })
        .limit(8),
      supabase
        .from("vault_items")
        .select("id, name, item_type, created_at, updated_at")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false })
        .limit(8),
      supabase
        .from("action_drafts")
        .select(
          "id, subject, draft_type, status, is_user_edited, created_at, updated_at, approved_at, exported_at",
        )
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false })
        .limit(10),
      supabase
        .from("reminder_events")
        .select("id, title, reminder_type, status, created_at, updated_at")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false })
        .limit(8),
      supabase
        .from("agent_runs")
        .select("id, intent, status, started_at, completed_at")
        .eq("user_id", user.id)
        .order("started_at", { ascending: false })
        .limit(8),
    ]);

  const items: UnifiedActivityItem[] = [];

  for (const d of docsRes.data ?? []) {
    items.push({
      id: `doc-${d.id}`,
      kind: "upload",
      timestamp: d.created_at as string,
      title: `Document uploaded: ${d.file_name}`,
      description: `Status: ${d.processing_status}`,
      href: `/documents/${d.id}`,
    });
  }
  for (const ev of evRes.data ?? []) {
    if (!ev.confirmed_at) continue;
    items.push({
      id: `ev-${ev.id}`,
      kind: "confirmation",
      timestamp: ev.confirmed_at as string,
      title: `Evidence confirmed: ${ev.field_name}`,
      description:
        ev.extraction_method === "manual"
          ? "Confirmed as USER_PROVIDED"
          : `Confirmed as VERIFIED (${ev.extraction_method ?? "document"})`,
      href: `/documents/${ev.document_id}`,
    });
  }
  for (const v of vaultRes.data ?? []) {
    items.push({
      id: `vault-c-${v.id}`,
      kind: "asset_created",
      timestamp: v.created_at as string,
      title: `${v.item_type === "product" ? "Product" : "Subscription"} created: ${v.name}`,
      description: "Saved to My Vault",
      href: `/vault/${v.id}`,
    });
    if (v.updated_at !== v.created_at) {
      items.push({
        id: `vault-u-${v.id}`,
        kind: "asset_updated",
        timestamp: v.updated_at as string,
        title: `Asset updated: ${v.name}`,
        description: "Rules & deadlines recalculated",
        href: `/vault/${v.id}`,
      });
    }
  }
  for (const dr of draftsRes.data ?? []) {
    items.push({
      id: `draft-gen-${dr.id}`,
      kind: "draft",
      timestamp: dr.created_at as string,
      title: `Draft generated: ${dr.subject}`,
      description: `${dr.draft_type === "warranty_claim" ? "Warranty claim" : "Cancellation"} · ${dr.status}`,
      href: "/drafts",
    });
    if (dr.is_user_edited) {
      items.push({
        id: `draft-edit-${dr.id}`,
        kind: "draft",
        timestamp: dr.updated_at as string,
        title: `Draft edited: ${dr.subject}`,
        description: "User-edited content saved",
        href: "/drafts",
      });
    }
    if (dr.approved_at) {
      items.push({
        id: `draft-app-${dr.id}`,
        kind: "approval",
        timestamp: dr.approved_at as string,
        title: `Draft approved for export: ${dr.subject}`,
        description: "Explicit human approval recorded",
        href: "/drafts",
      });
    }
    if (dr.exported_at) {
      items.push({
        id: `draft-exp-${dr.id}`,
        kind: "export",
        timestamp: dr.exported_at as string,
        title: `Draft exported: ${dr.subject}`,
        description: "Exported locally (not submitted externally)",
        href: "/drafts",
      });
    }
  }
  for (const r of remindersRes.data ?? []) {
    items.push({
      id: `rem-${r.id}`,
      kind: "reminder",
      timestamp: (r.updated_at ?? r.created_at) as string,
      title: `Reminder (${r.status}): ${r.title ?? r.reminder_type}`,
      description: `Type: ${String(r.reminder_type).replace(/_/g, " ")}`,
      href: "/timeline",
    });
  }
  for (const run of runsRes.data ?? []) {
    items.push({
      id: `run-${run.id}`,
      kind: "agent",
      timestamp: (run.completed_at ?? run.started_at) as string,
      title: `Agent workflow: ${run.intent}`,
      description: `State: ${run.status}`,
      href: "/agent",
    });
  }

  return items
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, limit);
}

/**
 * Exports all records belonging to the authenticated user strictly under RLS.
 */
export async function exportCurrentUserData() {
  const user = await requireServiceUser();
  const supabase = await createSupabaseServerClient();

  const [
    profile,
    documents,
    vaultItems,
    evidence,
    deadlines,
    cases,
    actionDrafts,
    agentRuns,
    reminderEvents,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("documents").select("*").eq("user_id", user.id),
    supabase.from("vault_items").select("*").eq("user_id", user.id),
    supabase.from("evidence").select("*").eq("user_id", user.id),
    supabase.from("deadlines").select("*").eq("user_id", user.id),
    supabase.from("cases").select("*").eq("user_id", user.id),
    supabase.from("action_drafts").select("*").eq("user_id", user.id),
    supabase.from("agent_runs").select("*").eq("user_id", user.id),
    supabase.from("reminder_events").select("*").eq("user_id", user.id),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    userId: user.id,
    email: user.email,
    profile: profile.data ?? null,
    documents: documents.data ?? [],
    vault_items: vaultItems.data ?? [],
    evidence: evidence.data ?? [],
    deadlines: deadlines.data ?? [],
    cases: cases.data ?? [],
    action_drafts: actionDrafts.data ?? [],
    agent_runs: agentRuns.data ?? [],
    reminder_events: reminderEvents.data ?? [],
  };
}

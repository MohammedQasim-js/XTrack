import "server-only";

import * as z from "zod";

import type {
  ActionDraftRow,
  AgentRunRow,
  CaseRow,
  Database,
  DeadlineRow,
  EvidenceRow,
  Json,
  ReminderEventRow,
} from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createActionDraftSchema,
  createAgentRunSchema,
  createCaseSchema,
  createDeadlineSchema,
  createEvidenceSchema,
  createReminderEventSchema,
  updateActionDraftStatusSchema,
  updateAgentRunSchema,
  updateDeadlineStatusSchema,
} from "@/lib/validation/domain";
import { mapPostgresError, ServiceError } from "@/server/services/errors";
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
      status: input.status,
    })
    .select("*")
    .single();

  if (error || !data) throw mapPostgresError(error ?? {}, "creating draft");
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
  const { data, error } = await supabase
    .from("action_drafts")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) throw mapPostgresError(error ?? {}, "updating draft");
  return data as ActionDraftRow;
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

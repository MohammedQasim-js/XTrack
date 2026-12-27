"use server";

import { revalidatePath } from "next/cache";

import type {
  ActionDraftRow,
  DraftStatusValue,
  ReminderEventRow,
} from "@/lib/supabase/database.types";
import { ServiceError } from "@/server/services/errors";
import {
  restoreOriginalActionDraft,
  syncRemindersForCurrentUser,
  updateActionDraftContent,
  updateActionDraftStatus,
  updateReminderEventStatus,
} from "@/server/services/workspace-records-service";

interface ActionResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

function toError<T>(error: unknown): ActionResult<T> {
  if (error instanceof ServiceError) {
    return { ok: false, error: error.message };
  }
  return { ok: false, error: "Unable to complete action right now." };
}

function revalidateActionPaths(vaultItemId?: string) {
  revalidatePath("/drafts");
  revalidatePath("/overview");
  revalidatePath("/timeline");
  if (vaultItemId) revalidatePath(`/vault/${vaultItemId}`);
}

export async function saveDraftEditsAction(input: {
  id: string;
  subject: string;
  draftContent: string;
}): Promise<ActionResult<ActionDraftRow>> {
  try {
    const updated = await updateActionDraftContent(input);
    revalidateActionPaths(updated.vault_item_id);
    return { ok: true, data: updated };
  } catch (error) {
    return toError(error);
  }
}

export async function restoreOriginalDraftAction(
  id: string,
): Promise<ActionResult<ActionDraftRow>> {
  try {
    const updated = await restoreOriginalActionDraft(id);
    revalidateActionPaths(updated.vault_item_id);
    return { ok: true, data: updated };
  } catch (error) {
    return toError(error);
  }
}

export async function updateDraftStatusAction(input: {
  id: string;
  status: DraftStatusValue;
  approvedConfirmed?: boolean;
}): Promise<ActionResult<ActionDraftRow>> {
  try {
    const updated = await updateActionDraftStatus(input);
    revalidateActionPaths(updated.vault_item_id);
    return { ok: true, data: updated };
  } catch (error) {
    return toError(error);
  }
}

export async function syncRemindersAction(): Promise<
  ActionResult<{ createdCount: number; reminders: ReminderEventRow[] }>
> {
  try {
    const result = await syncRemindersForCurrentUser();
    revalidateActionPaths();
    return { ok: true, data: result };
  } catch (error) {
    return toError(error);
  }
}

export async function updateReminderAction(input: {
  id: string;
  action: "complete" | "dismiss" | "snooze";
  snoozedUntil?: string | null;
}): Promise<ActionResult<ReminderEventRow>> {
  try {
    const updated = await updateReminderEventStatus(input);
    revalidateActionPaths();
    return { ok: true, data: updated };
  } catch (error) {
    return toError(error);
  }
}

"use server";

import { revalidatePath } from "next/cache";

import type {
  CaseRow,
  DeadlineRow,
  VaultItemRow,
} from "@/lib/supabase/database.types";
import { ServiceError } from "@/server/services/errors";
import {
  archiveVaultItemForCurrentUser,
  confirmVaultFieldForCurrentUser,
  createVaultItemForCurrentUser,
  deleteVaultItemForCurrentUser,
  updateVaultItemForCurrentUser,
} from "@/server/services/vault-service";
import {
  createCase,
  createDeadline,
  deleteDeadline,
  updateDeadlineStatus,
} from "@/server/services/workspace-records-service";

export interface VaultActionResult<T = VaultItemRow> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
  fieldErrors?: Record<string, string[] | undefined>;
}

function toErrorResult(error: unknown): VaultActionResult<never> {
  if (error instanceof ServiceError) {
    return {
      ok: false,
      error: error.message,
      code: error.code,
      fieldErrors: error.fieldErrors,
    };
  }
  return {
    ok: false,
    error: "Something went wrong while updating your vault.",
    code: "DATABASE_ERROR",
  };
}

function revalidateVaultPaths(itemId?: string) {
  revalidatePath("/vault");
  revalidatePath("/overview");
  revalidatePath("/timeline");
  if (itemId) {
    revalidatePath(`/vault/${itemId}`);
  }
}

export async function createVaultItemAction(
  input: unknown,
): Promise<VaultActionResult> {
  try {
    const item = await createVaultItemForCurrentUser(input);
    revalidateVaultPaths(item.id);
    return { ok: true, data: item };
  } catch (error) {
    return toErrorResult(error);
  }
}

export async function updateVaultItemAction(
  input: unknown,
): Promise<VaultActionResult> {
  try {
    const item = await updateVaultItemForCurrentUser(input);
    revalidateVaultPaths(item.id);
    return { ok: true, data: item };
  } catch (error) {
    return toErrorResult(error);
  }
}

export async function confirmVaultFieldAction(input: {
  itemId: string;
  fieldName: string;
}): Promise<VaultActionResult> {
  try {
    const item = await confirmVaultFieldForCurrentUser(input);
    revalidateVaultPaths(item.id);
    return { ok: true, data: item };
  } catch (error) {
    return toErrorResult(error);
  }
}

export async function archiveVaultItemAction(
  id: string,
): Promise<VaultActionResult> {
  try {
    const item = await archiveVaultItemForCurrentUser(id);
    revalidateVaultPaths(item.id);
    return { ok: true, data: item };
  } catch (error) {
    return toErrorResult(error);
  }
}

export async function deleteVaultItemAction(
  id: string,
): Promise<VaultActionResult<null>> {
  try {
    await deleteVaultItemForCurrentUser(id);
    revalidateVaultPaths(id);
    return { ok: true, data: null };
  } catch (error) {
    return toErrorResult(error);
  }
}

export async function createVaultCaseAction(
  input: unknown,
): Promise<VaultActionResult<CaseRow>> {
  try {
    const created = await createCase(input);
    revalidateVaultPaths(created.vault_item_id);
    return { ok: true, data: created };
  } catch (error) {
    return toErrorResult(error);
  }
}

export async function createVaultDeadlineAction(
  input: unknown,
): Promise<VaultActionResult<DeadlineRow>> {
  try {
    const created = await createDeadline(input);
    revalidateVaultPaths(created.vault_item_id);
    return { ok: true, data: created };
  } catch (error) {
    return toErrorResult(error);
  }
}

export async function updateDeadlineStatusAction(
  input: unknown,
): Promise<VaultActionResult<DeadlineRow>> {
  try {
    const updated = await updateDeadlineStatus(input);
    revalidateVaultPaths(updated.vault_item_id);
    return { ok: true, data: updated };
  } catch (error) {
    return toErrorResult(error);
  }
}

export async function deleteDeadlineAction(
  id: string,
): Promise<VaultActionResult<null>> {
  try {
    await deleteDeadline(id);
    revalidateVaultPaths();
    return { ok: true, data: null };
  } catch (error) {
    return toErrorResult(error);
  }
}

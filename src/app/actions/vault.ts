"use server";

import { revalidatePath } from "next/cache";

import type { VaultItemRow } from "@/lib/supabase/database.types";
import { ServiceError } from "@/server/services/errors";
import {
  archiveVaultItemForCurrentUser,
  createVaultItemForCurrentUser,
  deleteVaultItemForCurrentUser,
  updateVaultItemForCurrentUser,
} from "@/server/services/vault-service";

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

export async function createVaultItemAction(
  input: unknown,
): Promise<VaultActionResult> {
  try {
    const item = await createVaultItemForCurrentUser(input);
    revalidatePath("/vault");
    revalidatePath("/overview");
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
    revalidatePath("/vault");
    revalidatePath("/overview");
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
    revalidatePath("/vault");
    revalidatePath("/overview");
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
    revalidatePath("/vault");
    revalidatePath("/overview");
    return { ok: true, data: null };
  } catch (error) {
    return toErrorResult(error);
  }
}

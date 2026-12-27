import "server-only";

import * as z from "zod";

import type { Database, VaultItemRow } from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createVaultItemSchema,
  updateVaultItemSchema,
  vaultItemIdSchema,
} from "@/lib/validation/vault";
import { mapPostgresError, ServiceError } from "@/server/services/errors";
import { requireServiceUser } from "@/server/services/session";

const VAULT_COLUMNS =
  "id, user_id, document_id, item_type, name, merchant, category, amount, currency, purchase_date, warranty_duration_months, warranty_start_rule, warranty_expiry_date, billing_cycle, next_renewal_date, status, created_at, updated_at";

export async function listVaultItems(): Promise<VaultItemRow[]> {
  const user = await requireServiceUser();
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("vault_items")
    .select(VAULT_COLUMNS)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    throw mapPostgresError(error, "listing vault items");
  }

  return (data ?? []) as VaultItemRow[];
}

export async function getVaultItemById(id: string): Promise<VaultItemRow | null> {
  const user = await requireServiceUser();
  const parsedId = vaultItemIdSchema.safeParse(id);
  if (!parsedId.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid vault item ID.", 400);
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("vault_items")
    .select(VAULT_COLUMNS)
    .eq("id", parsedId.data)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    throw mapPostgresError(error, "loading vault item");
  }

  return (data as VaultItemRow | null) ?? null;
}

export async function createVaultItemForCurrentUser(
  rawInput: unknown,
): Promise<VaultItemRow> {
  const user = await requireServiceUser();
  const parsed = createVaultItemSchema.safeParse(rawInput);

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Check item details.";
    throw new ServiceError(
      "VALIDATION_ERROR",
      firstIssue,
      400,
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const input = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("vault_items")
    .insert({
      user_id: user.id,
      document_id: input.documentId ?? null,
      item_type: input.itemType,
      name: input.name,
      merchant: input.merchant ?? null,
      category: input.category ?? null,
      amount: input.amount ?? null,
      currency: input.currency,
      purchase_date: input.purchaseDate ?? null,
      warranty_duration_months: input.warrantyDurationMonths ?? null,
      warranty_start_rule: input.warrantyStartRule ?? null,
      warranty_expiry_date: input.warrantyExpiryDate ?? null,
      billing_cycle: input.billingCycle ?? null,
      next_renewal_date: input.nextRenewalDate ?? null,
      status: input.status,
    })
    .select(VAULT_COLUMNS)
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? {}, "creating vault item");
  }

  return data as VaultItemRow;
}

export async function updateVaultItemForCurrentUser(
  rawInput: unknown,
): Promise<VaultItemRow> {
  const user = await requireServiceUser();
  const parsed = updateVaultItemSchema.safeParse(rawInput);

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid update.";
    throw new ServiceError(
      "VALIDATION_ERROR",
      firstIssue,
      400,
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const input = parsed.data;
  const patch: Database["public"]["Tables"]["vault_items"]["Update"] = {};

  if (input.documentId !== undefined) patch.document_id = input.documentId;
  if (input.itemType !== undefined) patch.item_type = input.itemType;
  if (input.name !== undefined) patch.name = input.name;
  if (input.merchant !== undefined) patch.merchant = input.merchant;
  if (input.category !== undefined) patch.category = input.category;
  if (input.amount !== undefined) patch.amount = input.amount;
  if (input.currency !== undefined) patch.currency = input.currency;
  if (input.purchaseDate !== undefined) patch.purchase_date = input.purchaseDate;
  if (input.warrantyDurationMonths !== undefined) {
    patch.warranty_duration_months = input.warrantyDurationMonths;
  }
  if (input.warrantyStartRule !== undefined) {
    patch.warranty_start_rule = input.warrantyStartRule;
  }
  if (input.warrantyExpiryDate !== undefined) {
    patch.warranty_expiry_date = input.warrantyExpiryDate;
  }
  if (input.billingCycle !== undefined) patch.billing_cycle = input.billingCycle;
  if (input.nextRenewalDate !== undefined) {
    patch.next_renewal_date = input.nextRenewalDate;
  }
  if (input.status !== undefined) patch.status = input.status;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("vault_items")
    .update(patch)
    .eq("id", input.id)
    .eq("user_id", user.id)
    .select(VAULT_COLUMNS)
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? {}, "updating vault item");
  }

  return data as VaultItemRow;
}

export async function archiveVaultItemForCurrentUser(
  id: string,
): Promise<VaultItemRow> {
  return updateVaultItemForCurrentUser({ id, status: "archived" });
}

export async function deleteVaultItemForCurrentUser(id: string): Promise<void> {
  const user = await requireServiceUser();
  const parsedId = vaultItemIdSchema.safeParse(id);
  if (!parsedId.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid vault item ID.", 400);
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("vault_items")
    .delete()
    .eq("id", parsedId.data)
    .eq("user_id", user.id);

  if (error) {
    throw mapPostgresError(error, "deleting vault item");
  }
}

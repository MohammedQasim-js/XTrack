import "server-only";

import {
  evaluateVaultItem,
  getLocalIsoDateInTimezone,
  isoDateToUtcTimestamp,
  type EvaluatedVaultItem,
} from "@/lib/rules";
import type {
  DeadlineRow,
  DeadlineStatusValue,
  DeadlineTypeValue,
  EvidenceRow,
  VaultItemRow,
} from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export function normalizeVaultItemRow(raw: Partial<VaultItemRow> & Pick<VaultItemRow, "id" | "user_id" | "item_type" | "name" | "currency" | "status" | "created_at" | "updated_at">): VaultItemRow {
  return {
    id: raw.id,
    user_id: raw.user_id,
    document_id: raw.document_id ?? null,
    item_type: raw.item_type,
    name: raw.name,
    merchant: raw.merchant ?? null,
    category: raw.category ?? null,
    amount: raw.amount !== null && raw.amount !== undefined ? Number(raw.amount) : null,
    currency: raw.currency,
    purchase_date: raw.purchase_date ?? null,
    warranty_duration_months: raw.warranty_duration_months ?? null,
    warranty_start_rule: raw.warranty_start_rule ?? null,
    warranty_expiry_date: raw.warranty_expiry_date ?? null,
    warranty_coverage_summary: raw.warranty_coverage_summary ?? null,
    billing_cycle: raw.billing_cycle ?? null,
    last_billing_date: raw.last_billing_date ?? null,
    next_renewal_date: raw.next_renewal_date ?? null,
    cancellation_terms: raw.cancellation_terms ?? null,
    notes: raw.notes ?? null,
    field_provenance:
      raw.field_provenance && typeof raw.field_provenance === "object"
        ? raw.field_provenance
        : {},
    status: raw.status,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  };
}

export async function getUserTimezone(userId: string): Promise<string> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", userId)
    .maybeSingle();
  return data?.timezone || "UTC";
}

/**
 * Idempotently syncs `origin = 'rules_engine'` rows in `public.deadlines` for
 * a vault item based strictly on deterministic rules evaluation.
 * Never touches user-created (`origin = 'manual'`), `completed`, or `dismissed`
 * deadlines.
 */
export async function syncDeadlinesForVaultItem(params: {
  userId: string;
  item: VaultItemRow;
  evidenceRows: EvidenceRow[];
  timezone?: string;
}): Promise<EvaluatedVaultItem> {
  const timezone = params.timezone ?? (await getUserTimezone(params.userId));
  const asOfDate = getLocalIsoDateInTimezone(timezone);
  const evaluation = evaluateVaultItem({
    item: params.item,
    evidenceRows: params.evidenceRows,
    asOfDate,
  });

  const supabase = await createSupabaseServerClient();
  const { data: existingRows, error: listError } = await supabase
    .from("deadlines")
    .select("*")
    .eq("user_id", params.userId)
    .eq("vault_item_id", params.item.id)
    .eq("origin", "rules_engine");

  if (listError) {
    // Do not throw if migration 000003 hasn't been applied yet? Wait — bubble clearly only if real DB failure.
    // Re-throw so we never pretend deadlines were synced when persistence failed.
    throw listError;
  }

  const existing = (existingRows ?? []) as DeadlineRow[];

  let desired: {
    deadlineType: DeadlineTypeValue;
    dueAt: string;
    status: DeadlineStatusValue;
    sourceEvidenceId: string | null;
    title: string;
  } | null = null;

  const isInactive =
    params.item.status === "archived" || params.item.status === "canceled";

  if (!isInactive && params.item.item_type === "product" && evaluation.warranty) {
    if (
      evaluation.warranty.expiryDate &&
      (evaluation.warranty.status === "within_period" ||
        evaluation.warranty.status === "expired")
    ) {
      desired = {
        deadlineType: "warranty_expiry",
        dueAt: isoDateToUtcTimestamp(evaluation.warranty.expiryDate),
        status:
          evaluation.warranty.status === "expired" ? "missed" : "upcoming",
        sourceEvidenceId: evaluation.warranty.evidenceIds[0] ?? null,
        title: `${params.item.name} warranty expiry`,
      };
    }
  } else if (
    !isInactive &&
    params.item.item_type === "subscription" &&
    evaluation.subscription
  ) {
    if (
      evaluation.subscription.nextRenewalDate &&
      (evaluation.subscription.status === "upcoming" ||
        evaluation.subscription.status === "due_soon" ||
        evaluation.subscription.status === "expired")
    ) {
      desired = {
        deadlineType: "subscription_renewal",
        dueAt: isoDateToUtcTimestamp(evaluation.subscription.nextRenewalDate),
        status:
          evaluation.subscription.status === "expired" ? "missed" : "upcoming",
        sourceEvidenceId: evaluation.subscription.evidenceIds[0] ?? null,
        title: `${params.item.name} renewal`,
      };
    }
  }

  const matching = desired
    ? existing.find((row) => row.deadline_type === desired.deadlineType)
    : undefined;

  // Remove obsolete rules-managed upcoming/missed rows that no longer apply.
  const obsoleteIds = existing
    .filter(
      (row) =>
        row.status !== "completed" &&
        row.status !== "dismissed" &&
        (!matching || row.id !== matching.id),
    )
    .map((row) => row.id);

  if (obsoleteIds.length > 0) {
    await supabase
      .from("deadlines")
      .delete()
      .eq("user_id", params.userId)
      .in("id", obsoleteIds);
  }

  if (desired) {
    if (matching) {
      if (matching.status !== "completed" && matching.status !== "dismissed") {
        await supabase
          .from("deadlines")
          .update({
            due_at: desired.dueAt,
            status: desired.status,
            source_evidence_id: desired.sourceEvidenceId,
            title: desired.title,
          })
          .eq("id", matching.id)
          .eq("user_id", params.userId);
      }
    } else {
      await supabase.from("deadlines").insert({
        user_id: params.userId,
        vault_item_id: params.item.id,
        deadline_type: desired.deadlineType,
        due_at: desired.dueAt,
        status: desired.status,
        source_evidence_id: desired.sourceEvidenceId,
        origin: "rules_engine",
        title: desired.title,
      });
    }
  }

  return evaluation;
}

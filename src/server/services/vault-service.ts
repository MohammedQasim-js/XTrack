import "server-only";

import * as z from "zod";

import { isDraftOpenForReview } from "@/lib/drafts/approval-state-machine";
import {
  calculateNextRenewal,
  calculateWarrantyStatus,
  evaluateVaultItem,
  getLocalIsoDateInTimezone,
  type EvaluatedVaultItem,
} from "@/lib/rules";
import type {
  ActionDraftRow,
  CaseRow,
  Database,
  DeadlineRow,
  DocumentRow,
  EvidenceRow,
  VaultItemRow,
} from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  confirmVaultFieldSchema,
  createVaultItemSchema,
  updateVaultItemSchema,
  vaultItemIdSchema,
} from "@/lib/validation/vault";
import { mapPostgresError, ServiceError } from "@/server/services/errors";
import {
  getUserTimezone,
  normalizeVaultItemRow,
  syncDeadlinesForVaultItem,
} from "@/server/services/rules-sync";
import { requireServiceUser } from "@/server/services/session";

const PROVENANCE_FIELDS = [
  "name",
  "merchant",
  "category",
  "amount",
  "currency",
  "purchase_date",
  "warranty_duration_months",
  "warranty_start_rule",
  "warranty_coverage_summary",
  "billing_cycle",
  "last_billing_date",
  "next_renewal_date",
  "cancellation_terms",
] as const;

export async function listVaultItems(): Promise<VaultItemRow[]> {
  const user = await requireServiceUser();
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("vault_items")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    throw mapPostgresError(error, "listing vault items");
  }

  return (data ?? []).map((row) => normalizeVaultItemRow(row as VaultItemRow));
}

export async function listVaultItemsWithEvaluations(): Promise<{
  items: VaultItemRow[];
  evaluations: Record<string, EvaluatedVaultItem>;
  documents: DocumentRow[];
  evidence: EvidenceRow[];
  deadlines: DeadlineRow[];
  cases: CaseRow[];
  drafts: ActionDraftRow[];
  timezone: string;
  asOfDate: string;
}> {
  const user = await requireServiceUser();
  const supabase = await createSupabaseServerClient();

  const [
    profileRes,
    vaultRes,
    docsRes,
    evRes,
    deadlinesRes,
    casesRes,
    draftsRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("timezone")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("vault_items")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("documents")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("evidence")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("deadlines")
      .select("*")
      .eq("user_id", user.id)
      .order("due_at", { ascending: true }),
    supabase
      .from("cases")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("action_drafts")
      .select("*")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false }),
  ]);

  if (vaultRes.error) {
    throw mapPostgresError(vaultRes.error, "listing vault items");
  }

  const timezone = profileRes.data?.timezone || "UTC";
  const asOfDate = getLocalIsoDateInTimezone(timezone);
  const items = (vaultRes.data ?? []).map((row) =>
    normalizeVaultItemRow(row as VaultItemRow),
  );
  const documents = (docsRes.data ?? []) as DocumentRow[];
  const evidence = (evRes.data ?? []) as EvidenceRow[];
  const deadlines = (deadlinesRes.data ?? []) as DeadlineRow[];
  const cases = (casesRes.data ?? []) as CaseRow[];
  const drafts = (draftsRes.data ?? []) as ActionDraftRow[];

  const docsById = new Map(documents.map((d) => [d.id, d]));
  const evaluations: Record<string, EvaluatedVaultItem> = {};

  for (const item of items) {
    const linkedDoc = item.document_id
      ? docsById.get(item.document_id)
      : undefined;
    const openCaseCount = cases.filter(
      (c) =>
        c.vault_item_id === item.id &&
        (c.status === "open" || c.status === "in_review"),
    ).length;
    const pendingDraftCount = drafts.filter(
      (d) => d.vault_item_id === item.id && isDraftOpenForReview(d.status),
    ).length;

    evaluations[item.id] = evaluateVaultItem({
      item,
      evidenceRows: evidence,
      asOfDate,
      linkedDocumentStatus: linkedDoc?.processing_status ?? null,
      openCaseCount,
      pendingDraftCount,
    });
  }

  return {
    items,
    evaluations,
    documents,
    evidence,
    deadlines,
    cases,
    drafts,
    timezone,
    asOfDate,
  };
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
    .select("*")
    .eq("id", parsedId.data)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    throw mapPostgresError(error, "loading vault item");
  }

  return data ? normalizeVaultItemRow(data as VaultItemRow) : null;
}

export interface VaultActivityEntry {
  id: string;
  kind: "item" | "document" | "evidence" | "case" | "draft" | "deadline";
  timestamp: string;
  title: string;
  description: string;
  href?: string;
}

export async function getVaultItemDetailForCurrentUser(id: string): Promise<{
  item: VaultItemRow;
  evaluation: EvaluatedVaultItem;
  linkedDocuments: DocumentRow[];
  allDocuments: DocumentRow[];
  evidence: EvidenceRow[];
  deadlines: DeadlineRow[];
  cases: CaseRow[];
  drafts: ActionDraftRow[];
  activity: VaultActivityEntry[];
  timezone: string;
  asOfDate: string;
} | null> {
  const user = await requireServiceUser();
  const parsedId = vaultItemIdSchema.safeParse(id);
  if (!parsedId.success) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const { data: rawItem, error } = await supabase
    .from("vault_items")
    .select("*")
    .eq("id", parsedId.data)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw mapPostgresError(error, "loading vault item");
  if (!rawItem) return null;

  const item = normalizeVaultItemRow(rawItem as VaultItemRow);

  const [timezone, docsRes, evRes, deadlinesRes, casesRes, draftsRes] =
    await Promise.all([
      getUserTimezone(user.id),
      supabase
        .from("documents")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("evidence")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("deadlines")
        .select("*")
        .eq("user_id", user.id)
        .eq("vault_item_id", item.id)
        .order("due_at", { ascending: true }),
      supabase
        .from("cases")
        .select("*")
        .eq("user_id", user.id)
        .eq("vault_item_id", item.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("action_drafts")
        .select("*")
        .eq("user_id", user.id)
        .eq("vault_item_id", item.id)
        .order("updated_at", { ascending: false }),
    ]);

  const asOfDate = getLocalIsoDateInTimezone(timezone);
  const allDocuments = (docsRes.data ?? []) as DocumentRow[];
  const allEvidence = (evRes.data ?? []) as EvidenceRow[];
  const evidence = allEvidence.filter(
    (row) =>
      row.vault_item_id === item.id ||
      (item.document_id !== null && row.document_id === item.document_id),
  );
  const linkedDocIds = new Set<string>();
  if (item.document_id) linkedDocIds.add(item.document_id);
  for (const row of evidence) linkedDocIds.add(row.document_id);
  const linkedDocuments = allDocuments.filter((doc) => linkedDocIds.has(doc.id));

  const deadlines = (deadlinesRes.data ?? []) as DeadlineRow[];
  const cases = (casesRes.data ?? []) as CaseRow[];
  const drafts = (draftsRes.data ?? []) as ActionDraftRow[];

  const primaryDoc = item.document_id
    ? allDocuments.find((d) => d.id === item.document_id)
    : undefined;
  const openCaseCount = cases.filter(
    (c) => c.status === "open" || c.status === "in_review",
  ).length;
  const pendingDraftCount = drafts.filter((d) =>
    isDraftOpenForReview(d.status),
  ).length;

  const evaluation = evaluateVaultItem({
    item,
    evidenceRows: evidence,
    asOfDate,
    linkedDocumentStatus: primaryDoc?.processing_status ?? null,
    openCaseCount,
    pendingDraftCount,
  });

  const activity: VaultActivityEntry[] = [
    {
      id: `item-created-${item.id}`,
      kind: "item",
      timestamp: item.created_at,
      title: `${item.item_type === "product" ? "Product" : "Subscription"} added to vault`,
      description: item.name,
    },
  ];
  if (item.updated_at !== item.created_at) {
    activity.push({
      id: `item-updated-${item.id}`,
      kind: "item",
      timestamp: item.updated_at,
      title: "Record updated",
      description: `Status: ${item.status}`,
    });
  }
  for (const doc of linkedDocuments) {
    activity.push({
      id: `doc-${doc.id}`,
      kind: "document",
      timestamp: doc.created_at,
      title: `Document linked: ${doc.file_name}`,
      description: `Processing status: ${doc.processing_status}`,
      href: `/documents/${doc.id}`,
    });
  }
  for (const ev of evidence) {
    if (ev.confirmed_at) {
      activity.push({
        id: `ev-confirm-${ev.id}`,
        kind: "evidence",
        timestamp: ev.confirmed_at,
        title: `Evidence confirmed: ${ev.field_name}`,
        description:
          ev.extraction_method === "manual"
            ? "Confirmed as USER_PROVIDED"
            : `Confirmed as VERIFIED (${ev.extraction_method ?? "document"})`,
        href: `/documents/${ev.document_id}`,
      });
    }
  }
  for (const c of cases) {
    activity.push({
      id: `case-${c.id}`,
      kind: "case",
      timestamp: c.created_at,
      title: `Issue reported (${c.case_type.replace("_", " ")})`,
      description: c.issue_description.slice(0, 120),
    });
  }
  for (const d of drafts) {
    activity.push({
      id: `draft-${d.id}`,
      kind: "draft",
      timestamp: d.updated_at,
      title: `Draft: ${d.subject}`,
      description: `${d.draft_type === "warranty_claim" ? "Warranty claim" : "Cancellation"} · ${d.status.replace("_", " ")}`,
      href: "/drafts",
    });
  }
  for (const dl of deadlines) {
    activity.push({
      id: `deadline-${dl.id}`,
      kind: "deadline",
      timestamp: dl.updated_at,
      title: dl.title ?? `Deadline: ${dl.deadline_type.replace("_", " ")}`,
      description: `Due ${dl.due_at.slice(0, 10)} · ${dl.status} (${dl.origin === "rules_engine" ? "calculated" : "manual"})`,
      href: "/timeline",
    });
  }
  activity.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  return {
    item,
    evaluation,
    linkedDocuments,
    allDocuments,
    evidence,
    deadlines,
    cases,
    drafts,
    activity,
    timezone,
    asOfDate,
  };
}

function buildFieldProvenanceForWrite(params: {
  existing: Record<string, string | undefined>;
  values: Record<string, unknown>;
  confirmEnteredValues: boolean;
  modifiedKeys?: Set<string>;
}): Record<string, string | undefined> {
  const next: Record<string, string | undefined> = { ...params.existing };
  for (const key of PROVENANCE_FIELDS) {
    if (params.modifiedKeys && !params.modifiedKeys.has(key)) continue;
    const val = params.values[key];
    const hasVal =
      val !== null &&
      val !== undefined &&
      !(typeof val === "string" && val.trim().length === 0);
    if (!hasVal) {
      delete next[key];
      continue;
    }
    if (params.confirmEnteredValues) {
      next[key] = "USER_PROVIDED";
    } else if (params.modifiedKeys?.has(key)) {
      delete next[key];
    }
  }
  return next;
}

function computeDeterministicDatesForWrite(params: {
  itemType: "product" | "subscription";
  purchaseDate: string | null;
  warrantyDurationMonths: number | null;
  warrantyStartRule: string | null;
  explicitWarrantyExpiry: string | null;
  billingCycle: string | null;
  lastBillingDate: string | null;
  explicitNextRenewal: string | null;
  status: string;
  fieldProvenance: Record<string, string | undefined>;
  evidenceRows: EvidenceRow[];
  asOfDate: string;
}): { warrantyExpiryDate: string | null; nextRenewalDate: string | null } {
  const tempItem: VaultItemRow = {
    id: "temp",
    user_id: "temp",
    document_id: null,
    item_type: params.itemType,
    name: "temp",
    merchant: null,
    category: null,
    amount: null,
    currency: "USD",
    purchase_date: params.purchaseDate,
    warranty_duration_months: params.warrantyDurationMonths,
    warranty_start_rule:
      params.warrantyStartRule as VaultItemRow["warranty_start_rule"],
    warranty_expiry_date: params.explicitWarrantyExpiry,
    warranty_coverage_summary: null,
    billing_cycle: params.billingCycle as VaultItemRow["billing_cycle"],
    last_billing_date: params.lastBillingDate,
    next_renewal_date: params.explicitNextRenewal,
    cancellation_terms: null,
    notes: null,
    field_provenance: params.fieldProvenance,
    status: params.status as VaultItemRow["status"],
    created_at: "",
    updated_at: "",
  };
  const evaluated = evaluateVaultItem({
    item: tempItem,
    evidenceRows: params.evidenceRows,
    asOfDate: params.asOfDate,
  });

  if (params.itemType === "product") {
    const warranty = calculateWarrantyStatus({
      purchaseDate: params.purchaseDate,
      purchaseDateStatus: evaluated.fields.purchase_date.status,
      warrantyDurationMonths: params.warrantyDurationMonths,
      warrantyDurationStatus: evaluated.fields.warranty_duration_months.status,
      warrantyStartRule: params.warrantyStartRule,
      warrantyStartRuleStatus: evaluated.fields.warranty_start_rule.status,
      asOfDate: params.asOfDate,
    });
    return {
      warrantyExpiryDate:
        warranty.expiryDate ?? params.explicitWarrantyExpiry ?? null,
      nextRenewalDate: null,
    };
  }

  const sub = calculateNextRenewal({
    billingCycle: params.billingCycle,
    billingCycleStatus: evaluated.fields.billing_cycle.status,
    lastBillingDate: params.lastBillingDate,
    lastBillingDateStatus: evaluated.fields.last_billing_date.status,
    explicitNextRenewalDate: params.explicitNextRenewal,
    explicitNextRenewalDateStatus: evaluated.fields.next_renewal_date.status,
    asOfDate: params.asOfDate,
    itemStatus: params.status,
  });
  return {
    warrantyExpiryDate: null,
    nextRenewalDate: sub.nextRenewalDate ?? params.explicitNextRenewal ?? null,
  };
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
  const timezone = await getUserTimezone(user.id);
  const asOfDate = getLocalIsoDateInTimezone(timezone);

  const valueMap: Record<string, unknown> = {
    name: input.name,
    merchant: input.merchant ?? null,
    category: input.category ?? null,
    amount: input.amount ?? null,
    currency: input.currency,
    purchase_date: input.purchaseDate ?? null,
    warranty_duration_months: input.warrantyDurationMonths ?? null,
    warranty_start_rule: input.warrantyStartRule ?? null,
    warranty_coverage_summary: input.warrantyCoverageSummary ?? null,
    billing_cycle: input.billingCycle ?? null,
    last_billing_date: input.lastBillingDate ?? null,
    next_renewal_date: input.nextRenewalDate ?? null,
    cancellation_terms: input.cancellationTerms ?? null,
  };

  const fieldProvenance = buildFieldProvenanceForWrite({
    existing: {},
    values: valueMap,
    confirmEnteredValues: input.confirmEnteredValues,
  });

  const computed = computeDeterministicDatesForWrite({
    itemType: input.itemType,
    purchaseDate: input.purchaseDate ?? null,
    warrantyDurationMonths: input.warrantyDurationMonths ?? null,
    warrantyStartRule: input.warrantyStartRule ?? null,
    explicitWarrantyExpiry: input.warrantyExpiryDate ?? null,
    billingCycle: input.billingCycle ?? null,
    lastBillingDate: input.lastBillingDate ?? null,
    explicitNextRenewal: input.nextRenewalDate ?? null,
    status: input.status,
    fieldProvenance,
    evidenceRows: [],
    asOfDate,
  });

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
      warranty_expiry_date: computed.warrantyExpiryDate,
      warranty_coverage_summary: input.warrantyCoverageSummary ?? null,
      billing_cycle: input.billingCycle ?? null,
      last_billing_date: input.lastBillingDate ?? null,
      next_renewal_date: computed.nextRenewalDate,
      cancellation_terms: input.cancellationTerms ?? null,
      notes: input.notes ?? null,
      field_provenance: fieldProvenance,
      status: input.status,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? {}, "creating vault item");
  }

  const saved = normalizeVaultItemRow(data as VaultItemRow);
  await syncDeadlinesForVaultItem({
    userId: user.id,
    item: saved,
    evidenceRows: [],
    timezone,
  });
  return saved;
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
  const supabase = await createSupabaseServerClient();
  const { data: existingRaw, error: loadErr } = await supabase
    .from("vault_items")
    .select("*")
    .eq("id", input.id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (loadErr) throw mapPostgresError(loadErr, "loading vault item");
  if (!existingRaw) throw new ServiceError("NOT_FOUND", "Vault item not found.", 404);
  const existing = normalizeVaultItemRow(existingRaw as VaultItemRow);

  const [timezone, evRes] = await Promise.all([
    getUserTimezone(user.id),
    supabase
      .from("evidence")
      .select("*")
      .eq("user_id", user.id),
  ]);
  const asOfDate = getLocalIsoDateInTimezone(timezone);
  const evidenceRows = ((evRes.data ?? []) as EvidenceRow[]).filter(
    (row) =>
      row.vault_item_id === existing.id ||
      (existing.document_id !== null &&
        row.document_id === existing.document_id),
  );

  const patch: Database["public"]["Tables"]["vault_items"]["Update"] = {};
  const modifiedKeys = new Set<string>();

  if (input.documentId !== undefined) patch.document_id = input.documentId;
  if (input.itemType !== undefined) patch.item_type = input.itemType;
  if (input.name !== undefined) {
    patch.name = input.name;
    modifiedKeys.add("name");
  }
  if (input.merchant !== undefined) {
    patch.merchant = input.merchant;
    modifiedKeys.add("merchant");
  }
  if (input.category !== undefined) {
    patch.category = input.category;
    modifiedKeys.add("category");
  }
  if (input.amount !== undefined) {
    patch.amount = input.amount;
    modifiedKeys.add("amount");
  }
  if (input.currency !== undefined) {
    patch.currency = input.currency;
    modifiedKeys.add("currency");
  }
  if (input.purchaseDate !== undefined) {
    patch.purchase_date = input.purchaseDate;
    modifiedKeys.add("purchase_date");
  }
  if (input.warrantyDurationMonths !== undefined) {
    patch.warranty_duration_months = input.warrantyDurationMonths;
    modifiedKeys.add("warranty_duration_months");
  }
  if (input.warrantyStartRule !== undefined) {
    patch.warranty_start_rule = input.warrantyStartRule;
    modifiedKeys.add("warranty_start_rule");
  }
  if (input.warrantyCoverageSummary !== undefined) {
    patch.warranty_coverage_summary = input.warrantyCoverageSummary;
    modifiedKeys.add("warranty_coverage_summary");
  }
  if (input.billingCycle !== undefined) {
    patch.billing_cycle = input.billingCycle;
    modifiedKeys.add("billing_cycle");
  }
  if (input.lastBillingDate !== undefined) {
    patch.last_billing_date = input.lastBillingDate;
    modifiedKeys.add("last_billing_date");
  }
  if (input.nextRenewalDate !== undefined) {
    patch.next_renewal_date = input.nextRenewalDate;
    modifiedKeys.add("next_renewal_date");
  }
  if (input.cancellationTerms !== undefined) {
    patch.cancellation_terms = input.cancellationTerms;
    modifiedKeys.add("cancellation_terms");
  }
  if (input.notes !== undefined) patch.notes = input.notes;
  if (input.status !== undefined) patch.status = input.status;

  const mergedValues: Record<string, unknown> = {
    name: patch.name !== undefined ? patch.name : existing.name,
    merchant: patch.merchant !== undefined ? patch.merchant : existing.merchant,
    category: patch.category !== undefined ? patch.category : existing.category,
    amount: patch.amount !== undefined ? patch.amount : existing.amount,
    currency: patch.currency !== undefined ? patch.currency : existing.currency,
    purchase_date:
      patch.purchase_date !== undefined
        ? patch.purchase_date
        : existing.purchase_date,
    warranty_duration_months:
      patch.warranty_duration_months !== undefined
        ? patch.warranty_duration_months
        : existing.warranty_duration_months,
    warranty_start_rule:
      patch.warranty_start_rule !== undefined
        ? patch.warranty_start_rule
        : existing.warranty_start_rule,
    warranty_coverage_summary:
      patch.warranty_coverage_summary !== undefined
        ? patch.warranty_coverage_summary
        : existing.warranty_coverage_summary,
    billing_cycle:
      patch.billing_cycle !== undefined
        ? patch.billing_cycle
        : existing.billing_cycle,
    last_billing_date:
      patch.last_billing_date !== undefined
        ? patch.last_billing_date
        : existing.last_billing_date,
    next_renewal_date:
      patch.next_renewal_date !== undefined
        ? patch.next_renewal_date
        : existing.next_renewal_date,
    cancellation_terms:
      patch.cancellation_terms !== undefined
        ? patch.cancellation_terms
        : existing.cancellation_terms,
  };

  const keysForProvenance = input.confirmEnteredValues
    ? new Set<string>(PROVENANCE_FIELDS)
    : modifiedKeys;

  const nextProvenance = buildFieldProvenanceForWrite({
    existing: existing.field_provenance,
    values: mergedValues,
    confirmEnteredValues: Boolean(input.confirmEnteredValues),
    modifiedKeys: keysForProvenance,
  });
  patch.field_provenance = nextProvenance;

  const nextType = patch.item_type ?? existing.item_type;
  const nextStatus = patch.status ?? existing.status;

  if (
    modifiedKeys.has("purchase_date") ||
    modifiedKeys.has("warranty_duration_months") ||
    modifiedKeys.has("warranty_start_rule") ||
    modifiedKeys.has("billing_cycle") ||
    modifiedKeys.has("last_billing_date") ||
    modifiedKeys.has("next_renewal_date") ||
    input.warrantyExpiryDate !== undefined ||
    input.confirmEnteredValues
  ) {
    const computed = computeDeterministicDatesForWrite({
      itemType: nextType,
      purchaseDate: (mergedValues.purchase_date as string | null) ?? null,
      warrantyDurationMonths:
        (mergedValues.warranty_duration_months as number | null) ?? null,
      warrantyStartRule:
        (mergedValues.warranty_start_rule as string | null) ?? null,
      explicitWarrantyExpiry:
        input.warrantyExpiryDate !== undefined
          ? input.warrantyExpiryDate
          : existing.warranty_expiry_date,
      billingCycle: (mergedValues.billing_cycle as string | null) ?? null,
      lastBillingDate:
        (mergedValues.last_billing_date as string | null) ?? null,
      explicitNextRenewal:
        (mergedValues.next_renewal_date as string | null) ?? null,
      status: nextStatus,
      fieldProvenance: nextProvenance,
      evidenceRows,
      asOfDate,
    });
    if (nextType === "product") {
      patch.warranty_expiry_date = computed.warrantyExpiryDate;
    } else {
      patch.next_renewal_date = computed.nextRenewalDate;
    }
  }

  const { data, error } = await supabase
    .from("vault_items")
    .update(patch)
    .eq("id", input.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? {}, "updating vault item");
  }

  const saved = normalizeVaultItemRow(data as VaultItemRow);
  await syncDeadlinesForVaultItem({
    userId: user.id,
    item: saved,
    evidenceRows,
    timezone,
  });
  return saved;
}

export async function confirmVaultFieldForCurrentUser(
  rawInput: unknown,
): Promise<VaultItemRow> {
  const user = await requireServiceUser();
  const parsed = confirmVaultFieldSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ServiceError("VALIDATION_ERROR", "Invalid field confirmation.", 400);
  }

  const supabase = await createSupabaseServerClient();
  const { data: rawItem, error: loadErr } = await supabase
    .from("vault_items")
    .select("*")
    .eq("id", parsed.data.itemId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (loadErr) throw mapPostgresError(loadErr, "loading vault item");
  if (!rawItem) throw new ServiceError("NOT_FOUND", "Vault item not found.", 404);
  const existing = normalizeVaultItemRow(rawItem as VaultItemRow);

  const [timezone, evRes] = await Promise.all([
    getUserTimezone(user.id),
    supabase.from("evidence").select("*").eq("user_id", user.id),
  ]);
  const asOfDate = getLocalIsoDateInTimezone(timezone);
  const evidenceRows = ((evRes.data ?? []) as EvidenceRow[]).filter(
    (row) =>
      row.vault_item_id === existing.id ||
      (existing.document_id !== null &&
        row.document_id === existing.document_id),
  );

  const nextProvenance = {
    ...existing.field_provenance,
    [parsed.data.fieldName]: "USER_PROVIDED",
  };

  const computed = computeDeterministicDatesForWrite({
    itemType: existing.item_type,
    purchaseDate: existing.purchase_date,
    warrantyDurationMonths: existing.warranty_duration_months,
    warrantyStartRule: existing.warranty_start_rule,
    explicitWarrantyExpiry: existing.warranty_expiry_date,
    billingCycle: existing.billing_cycle,
    lastBillingDate: existing.last_billing_date,
    explicitNextRenewal: existing.next_renewal_date,
    status: existing.status,
    fieldProvenance: nextProvenance,
    evidenceRows,
    asOfDate,
  });

  const patch: Database["public"]["Tables"]["vault_items"]["Update"] = {
    field_provenance: nextProvenance,
    ...(existing.item_type === "product"
      ? { warranty_expiry_date: computed.warrantyExpiryDate }
      : { next_renewal_date: computed.nextRenewalDate }),
  };

  const { data, error } = await supabase
    .from("vault_items")
    .update(patch)
    .eq("id", existing.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? {}, "confirming vault field");
  }

  const saved = normalizeVaultItemRow(data as VaultItemRow);
  await syncDeadlinesForVaultItem({
    userId: user.id,
    item: saved,
    evidenceRows,
    timezone,
  });
  return saved;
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

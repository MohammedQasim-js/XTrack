import "server-only";

import * as z from "zod";

import { classifyDocumentWithDecider } from "@/lib/ai/classification";
import { isDraftOpenForReview } from "@/lib/drafts/approval-state-machine";
import {
  buildCancellationTemplate,
  buildWarrantyClaimTemplate,
} from "@/lib/drafts/templates";
import {
  calculateNextRenewal,
  calculateWarrantyStatus,
  evaluateVaultItem,
  formatDateForDisplay,
  isTrustedEvidenceStatus,
  isoDateToUtcTimestamp,
  type EvaluatedVaultItem,
  type SubscriptionRenewalResult,
  type WarrantyStatusResult,
} from "@/lib/rules";
import type {
  ActionDraftRow,
  CaseRow,
  DeadlineRow,
  DocumentRow,
  EvidenceRow,
  ReminderEventRow,
  VaultItemRow,
} from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getExtractionProvider } from "@/server/extraction";
import { normalizeVaultItemRow } from "@/server/services/rules-sync";
import type {
  AgentClarificationRequest,
  RegisteredToolName,
  ToolResult,
} from "./types";

/**
 * Execution context provided strictly by the server orchestrator.
 * `userId` comes from the verified server session — never from model arguments.
 */
export interface ToolContext {
  userId: string;
  timezone: string;
  asOfDate: string;
}

const STOP_WORDS = new Set([
  "my",
  "the",
  "a",
  "an",
  "this",
  "that",
  "these",
  "those",
  "is",
  "are",
  "was",
  "still",
  "can",
  "you",
  "check",
  "whether",
  "have",
  "has",
  "stopped",
  "working",
  "on",
  "left",
  "right",
  "side",
  "help",
  "me",
  "want",
  "dont",
  "don't",
  "continue",
  "before",
  "next",
  "payment",
  "for",
  "about",
  "with",
  "from",
  "and",
  "or",
  "to",
  "of",
  "in",
  "it",
  "they",
  "their",
  "warranty",
  "covered",
  "claim",
  "draft",
  "cancel",
  "cancellation",
  "subscription",
  "product",
  "item",
  "document",
  "receipt",
  "reminder",
  "renew",
  "renewal",
  "please",
  "find",
  "show",
]);

export function extractSearchTerms(query: string): string[] {
  return Array.from(
    new Set(
      query
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((token) => token.length >= 3 && !STOP_WORDS.has(token)),
    ),
  );
}

/* -------------------------------------------------------------------------- */
/* Zod Schemas for all 11 Registered Tools                                    */
/* -------------------------------------------------------------------------- */

export const classifyDocumentInputSchema = z.object({
  documentText: z.string().trim().min(1).max(40_000),
});

export const extractDocumentFieldsInputSchema = z.object({
  documentType: z.string().trim().default("other"),
  fileName: z.string().trim().min(1).max(200).default("document.pdf"),
  documentText: z.string().trim().min(1).max(40_000),
  pageCount: z.number().int().positive().default(1),
});

export const getUserVaultInputSchema = z.object({
  itemType: z.enum(["product", "subscription"]).optional(),
  query: z.string().max(1000).optional(),
  selectedVaultItemId: z.uuid().nullable().optional(),
});

export const getAssetEvidenceInputSchema = z.object({
  vaultItemId: z.uuid(),
});

export const calculateWarrantyInputSchema = z.object({
  vaultItemId: z.uuid(),
});

export const calculateNextRenewalInputSchema = z.object({
  vaultItemId: z.uuid(),
});

export const createCaseInputSchema = z.object({
  vaultItemId: z.uuid(),
  caseType: z.enum([
    "warranty_claim",
    "cancellation",
    "refund",
    "dispute",
    "other",
  ]),
  issueDescription: z.string().trim().min(3).max(4000),
});

export const createClaimDraftInputSchema = z.object({
  vaultItemId: z.uuid(),
  caseId: z.uuid().nullable().optional(),
  issueDescription: z.string().trim().min(3).max(4000),
});

export const createCancellationDraftInputSchema = z.object({
  vaultItemId: z.uuid(),
  reason: z.string().trim().max(1000).optional(),
});

export const createInAppReminderInputSchema = z.object({
  vaultItemId: z.uuid(),
  deadlineType: z.enum([
    "warranty_expiry",
    "subscription_renewal",
    "cancellation_deadline",
    "action_reminder",
  ]),
  dueDateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reminderKey: z.string().trim().min(1).max(160),
  title: z.string().trim().min(1).max(180),
});

export const requestClarificationInputSchema = z.object({
  id: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(160),
  question: z.string().trim().min(1).max(600),
  missingFields: z.array(z.string()).default([]),
  candidates: z
    .array(
      z.object({
        id: z.uuid(),
        name: z.string(),
        itemType: z.enum(["product", "subscription"]),
        merchant: z.string().nullable(),
        status: z.string(),
        readinessLabel: z.string(),
      }),
    )
    .optional(),
  href: z.string().optional(),
  cta: z.string().optional(),
});

/* -------------------------------------------------------------------------- */
/* Helper: Load owned item + linked records strictly under userId             */
/* -------------------------------------------------------------------------- */

async function loadOwnedAssetBundle(userId: string, vaultItemId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: rawItem, error: itemErr } = await supabase
    .from("vault_items")
    .select("*")
    .eq("id", vaultItemId)
    .eq("user_id", userId)
    .maybeSingle();

  if (itemErr) return { error: itemErr.message as string };
  if (!rawItem) return { notFound: true as const };

  const item = normalizeVaultItemRow(rawItem as VaultItemRow);

  const [docsRes, evRes, deadlinesRes, casesRes, draftsRes] = await Promise.all([
    supabase
      .from("documents")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("evidence")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("deadlines")
      .select("*")
      .eq("user_id", userId)
      .eq("vault_item_id", item.id)
      .order("due_at", { ascending: true }),
    supabase
      .from("cases")
      .select("*")
      .eq("user_id", userId)
      .eq("vault_item_id", item.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("action_drafts")
      .select("*")
      .eq("user_id", userId)
      .eq("vault_item_id", item.id)
      .order("updated_at", { ascending: false }),
  ]);

  const allDocs = (docsRes.data ?? []) as DocumentRow[];
  const allEvidence = (evRes.data ?? []) as EvidenceRow[];
  const evidence = allEvidence.filter(
    (row) =>
      row.vault_item_id === item.id ||
      (item.document_id !== null && row.document_id === item.document_id),
  );
  const docIds = new Set<string>();
  if (item.document_id) docIds.add(item.document_id);
  for (const row of evidence) docIds.add(row.document_id);

  return {
    item,
    documents: allDocs.filter((d) => docIds.has(d.id)),
    evidence,
    deadlines: (deadlinesRes.data ?? []) as DeadlineRow[],
    cases: (casesRes.data ?? []) as CaseRow[],
    drafts: (draftsRes.data ?? []) as ActionDraftRow[],
  };
}

/* -------------------------------------------------------------------------- */
/* Individual Registered Tool Implementations                                 */
/* -------------------------------------------------------------------------- */

export async function toolClassifyDocument(
  _ctx: ToolContext,
  rawInput: unknown,
): Promise<ToolResult<{ category: string; dbCategory: string | null }>> {
  const parsed = classifyDocumentInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid document text.",
      retryable: false,
    };
  }
  try {
    const res = await classifyDocumentWithDecider(parsed.data.documentText);
    return {
      ok: true,
      data: {
        category: res.deciderCategory ?? "unanswered",
        dbCategory: res.dbCategory,
      },
      summary: `Classified document as ${res.dbCategory ?? "unanswered"}.`,
    };
  } catch (err) {
    return {
      ok: false,
      code: "CLASSIFY_FAILED",
      message: err instanceof Error ? err.message : "Classification failed.",
      retryable: true,
    };
  }
}

export async function toolExtractDocumentFields(
  _ctx: ToolContext,
  rawInput: unknown,
): Promise<ToolResult<{ fieldCount: number; provider: string }>> {
  const parsed = extractDocumentFieldsInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid extraction input.",
      retryable: false,
    };
  }
  try {
    const provider = getExtractionProvider();
    const res = await provider.extract({
      documentType: parsed.data.documentType,
      fileName: parsed.data.fileName,
      pages: [
        {
          pageNumber: 1,
          text: parsed.data.documentText,
          method: "pdf-text",
        },
      ],
    });
    return {
      ok: true,
      data: {
        fieldCount: res.evidence.length,
        provider: res.providerName,
      },
      summary: `Located ${res.evidence.length} candidate field(s) via ${res.providerName}.`,
    };
  } catch (err) {
    return {
      ok: false,
      code: "EXTRACTION_FAILED",
      message: err instanceof Error ? err.message : "Extraction failed.",
      retryable: true,
    };
  }
}

export async function toolGetUserVault(
  ctx: ToolContext,
  rawInput: unknown,
): Promise<
  ToolResult<{
    items: VaultItemRow[];
    matchedItems: VaultItemRow[];
    evaluationsById: Record<string, EvaluatedVaultItem>;
  }>
> {
  const parsed = getUserVaultInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid vault query.",
      retryable: false,
    };
  }

  const supabase = await createSupabaseServerClient();
  const [vaultRes, evRes, docsRes, casesRes, draftsRes] = await Promise.all([
    supabase
      .from("vault_items")
      .select("*")
      .eq("user_id", ctx.userId)
      .order("created_at", { ascending: false }),
    supabase.from("evidence").select("*").eq("user_id", ctx.userId),
    supabase.from("documents").select("id, processing_status").eq("user_id", ctx.userId),
    supabase.from("cases").select("vault_item_id, status").eq("user_id", ctx.userId),
    supabase
      .from("action_drafts")
      .select("vault_item_id, status")
      .eq("user_id", ctx.userId),
  ]);

  if (vaultRes.error) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Could not read user vault.",
      retryable: true,
    };
  }

  const allItems = (vaultRes.data ?? [])
    .map((r) => normalizeVaultItemRow(r as VaultItemRow))
    .filter((i) => i.status !== "archived");

  const scopedItems = parsed.data.itemType
    ? allItems.filter((i) => i.item_type === parsed.data.itemType)
    : allItems;

  const evidenceRows = (evRes.data ?? []) as EvidenceRow[];
  const docStatusById = new Map<string, string>(
    (docsRes.data ?? []).map((d) => [d.id as string, d.processing_status as string]),
  );

  const evaluationsById: Record<string, EvaluatedVaultItem> = {};
  for (const item of allItems) {
    evaluationsById[item.id] = evaluateVaultItem({
      item,
      evidenceRows,
      asOfDate: ctx.asOfDate,
      linkedDocumentStatus: item.document_id
        ? (docStatusById.get(item.document_id) ?? null)
        : null,
      openCaseCount: (casesRes.data ?? []).filter(
        (c) =>
          c.vault_item_id === item.id &&
          (c.status === "open" || c.status === "in_review"),
      ).length,
      pendingDraftCount: (draftsRes.data ?? []).filter(
        (d) =>
          d.vault_item_id === item.id &&
          isDraftOpenForReview(d.status as string),
      ).length,
    });
  }

  let matchedItems = scopedItems;
  if (parsed.data.selectedVaultItemId) {
    matchedItems = allItems.filter(
      (i) => i.id === parsed.data.selectedVaultItemId,
    );
  } else if (parsed.data.query) {
    const terms = extractSearchTerms(parsed.data.query);
    if (terms.length > 0) {
      const scored = scopedItems
        .map((item) => {
          const hay = `${item.name} ${item.merchant ?? ""} ${item.category ?? ""}`.toLowerCase();
          const score = terms.filter((t) => hay.includes(t)).length;
          return { item, score };
        })
        .filter((s) => s.score > 0)
        .sort((a, b) => b.score - a.score);
      if (scored.length > 0) {
        const bestScore = scored[0].score;
        matchedItems = scored
          .filter((s) => s.score === bestScore)
          .map((s) => s.item);
      }
    }
  }

  return {
    ok: true,
    data: { items: allItems, matchedItems, evaluationsById },
    rowCount: matchedItems.length,
    summary: `Found ${matchedItems.length} matching item(s) across ${allItems.length} active vault record(s).`,
  };
}

export async function toolGetAssetEvidence(
  ctx: ToolContext,
  rawInput: unknown,
): Promise<
  ToolResult<{
    item: VaultItemRow;
    documents: DocumentRow[];
    evidence: EvidenceRow[];
    deadlines: DeadlineRow[];
    cases: CaseRow[];
    drafts: ActionDraftRow[];
    evaluation: EvaluatedVaultItem;
  }>
> {
  const parsed = getAssetEvidenceInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Invalid vaultItemId.",
      retryable: false,
    };
  }

  const bundle = await loadOwnedAssetBundle(
    ctx.userId,
    parsed.data.vaultItemId,
  );
  if ("error" in bundle) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: bundle.error ?? "Unable to load asset evidence.",
      retryable: true,
    };
  }
  if ("notFound" in bundle) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Vault item not found or not owned by your account.",
      retryable: false,
    };
  }

  const primaryDoc = bundle.item.document_id
    ? bundle.documents.find((d) => d.id === bundle.item.document_id)
    : undefined;
  const evaluation = evaluateVaultItem({
    item: bundle.item,
    evidenceRows: bundle.evidence,
    asOfDate: ctx.asOfDate,
    linkedDocumentStatus: primaryDoc?.processing_status ?? null,
    openCaseCount: bundle.cases.filter(
      (c) => c.status === "open" || c.status === "in_review",
    ).length,
    pendingDraftCount: bundle.drafts.filter((d) =>
      isDraftOpenForReview(d.status),
    ).length,
  });

  return {
    ok: true,
    data: { ...bundle, evaluation },
    rowCount: bundle.documents.length + bundle.evidence.length,
    evidenceIds: bundle.evidence.map((e) => e.id),
    summary: `Retrieved ${bundle.documents.length} linked document(s) and ${bundle.evidence.length} evidence row(s) for ${bundle.item.name}.`,
  };
}

export async function toolCalculateWarrantyStatus(
  ctx: ToolContext,
  rawInput: unknown,
): Promise<ToolResult<WarrantyStatusResult>> {
  const parsed = calculateWarrantyInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Invalid vaultItemId.",
      retryable: false,
    };
  }
  const evRes = await toolGetAssetEvidence(ctx, {
    vaultItemId: parsed.data.vaultItemId,
  });
  if (!evRes.ok) return evRes;

  const { item, evaluation } = evRes.data;
  const knownTerms: string[] = [];
  if (item.warranty_duration_months !== null) {
    knownTerms.push(`${item.warranty_duration_months} calendar month(s)`);
  }
  if (item.warranty_start_rule) {
    knownTerms.push(`Start rule: ${item.warranty_start_rule}`);
  }
  if (item.warranty_coverage_summary?.trim()) {
    knownTerms.push(item.warranty_coverage_summary.trim());
  }

  const result = calculateWarrantyStatus({
    purchaseDate: item.purchase_date,
    purchaseDateStatus: evaluation.fields.purchase_date?.status,
    warrantyDurationMonths: item.warranty_duration_months,
    warrantyDurationStatus: evaluation.fields.warranty_duration_months?.status,
    warrantyStartRule: item.warranty_start_rule,
    warrantyStartRuleStatus: evaluation.fields.warranty_start_rule?.status,
    asOfDate: ctx.asOfDate,
    knownTerms,
    evidenceIds: evRes.evidenceIds ?? [],
  });

  return {
    ok: true,
    data: result,
    evidenceIds: result.evidenceIds,
    summary:
      result.status === "within_period"
        ? `Within stated warranty period until ${formatDateForDisplay(result.expiryDate, ctx.timezone)}.`
        : result.status === "expired"
          ? `Stated warranty period ended on ${formatDateForDisplay(result.expiryDate, ctx.timezone)}.`
          : `Warranty status is UNKNOWN (missing: ${result.missingFields.join(", ")}).`,
  };
}

export async function toolCalculateNextRenewal(
  ctx: ToolContext,
  rawInput: unknown,
): Promise<ToolResult<SubscriptionRenewalResult>> {
  const parsed = calculateNextRenewalInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Invalid vaultItemId.",
      retryable: false,
    };
  }
  const evRes = await toolGetAssetEvidence(ctx, {
    vaultItemId: parsed.data.vaultItemId,
  });
  if (!evRes.ok) return evRes;

  const { item, evaluation } = evRes.data;
  const result = calculateNextRenewal({
    billingCycle: item.billing_cycle,
    billingCycleStatus: evaluation.fields.billing_cycle?.status,
    lastBillingDate: item.last_billing_date,
    lastBillingDateStatus: evaluation.fields.last_billing_date?.status,
    explicitNextRenewalDate: item.next_renewal_date,
    explicitNextRenewalDateStatus: evaluation.fields.next_renewal_date?.status,
    asOfDate: ctx.asOfDate,
    itemStatus: item.status,
    cancellationTerms: item.cancellation_terms,
    evidenceIds: evRes.evidenceIds ?? [],
  });

  return {
    ok: true,
    data: result,
    evidenceIds: result.evidenceIds,
    summary: result.nextRenewalDate
      ? `Next renewal: ${formatDateForDisplay(result.nextRenewalDate, ctx.timezone)} (${result.status}).`
      : `Renewal date is UNKNOWN (missing: ${result.missingFields.join(", ")}).`,
  };
}

export async function toolCreateCase(
  ctx: ToolContext,
  rawInput: unknown,
): Promise<ToolResult<CaseRow>> {
  const parsed = createCaseInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid case input.",
      retryable: false,
    };
  }

  const supabase = await createSupabaseServerClient();
  // Verify ownership explicitly before inserting.
  const { data: owned } = await supabase
    .from("vault_items")
    .select("id")
    .eq("id", parsed.data.vaultItemId)
    .eq("user_id", ctx.userId)
    .maybeSingle();

  if (!owned) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Vault item not found or not owned by your account.",
      retryable: false,
    };
  }

  const { data, error } = await supabase
    .from("cases")
    .insert({
      user_id: ctx.userId,
      vault_item_id: parsed.data.vaultItemId,
      case_type: parsed.data.caseType,
      issue_description: parsed.data.issueDescription,
      status: "open",
    })
    .select("*")
    .single();

  if (error || !data) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Could not persist issue case.",
      retryable: true,
    };
  }

  return {
    ok: true,
    data: data as CaseRow,
    rowCount: 1,
    summary: `Created ${parsed.data.caseType.replace("_", " ")} case for review.`,
  };
}

export async function toolCreateClaimDraft(
  ctx: ToolContext,
  rawInput: unknown,
): Promise<ToolResult<ActionDraftRow>> {
  const parsed = createClaimDraftInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid claim draft input.",
      retryable: false,
    };
  }

  const evRes = await toolGetAssetEvidence(ctx, {
    vaultItemId: parsed.data.vaultItemId,
  });
  if (!evRes.ok) return evRes;

  const { item, documents, evaluation } = evRes.data;
  const warranty = evaluation.warranty;
  const supabase = await createSupabaseServerClient();

  // Duplicate open-draft protection per (vault_item_id, draft_type).
  const { data: existingDrafts } = await supabase
    .from("action_drafts")
    .select("*")
    .eq("user_id", ctx.userId)
    .eq("vault_item_id", item.id)
    .eq("draft_type", "warranty_claim")
    .in("status", ["DRAFTED", "PENDING_REVIEW", "EDITED"])
    .order("updated_at", { ascending: false })
    .limit(1);

  if (existingDrafts && existingDrafts.length > 0) {
    const existing = existingDrafts[0] as ActionDraftRow;
    return {
      ok: true,
      data: existing,
      rowCount: 0,
      evidenceIds: evRes.evidenceIds ?? [],
      summary: `Reused existing open draft "${existing.subject}" (${existing.status}) instead of creating a duplicate.`,
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", ctx.userId)
    .maybeSingle();

  const generated = buildWarrantyClaimTemplate({
    productName: item.name,
    merchant: item.merchant,
    merchantConfirmed: isTrustedEvidenceStatus(evaluation.fields.merchant.status),
    purchaseDate: item.purchase_date,
    purchaseDateConfirmed: isTrustedEvidenceStatus(
      evaluation.fields.purchase_date.status,
    ),
    warrantyDurationMonths: item.warranty_duration_months,
    warrantyDurationConfirmed: isTrustedEvidenceStatus(
      evaluation.fields.warranty_duration_months.status,
    ),
    warrantyStartRule: item.warranty_start_rule,
    warrantyStartRuleConfirmed: isTrustedEvidenceStatus(
      evaluation.fields.warranty_start_rule.status,
    ),
    warrantyExpiryDate: warranty?.expiryDate ?? null,
    warrantyPeriodStatus: warranty?.status ?? "unknown",
    coverageWording: item.warranty_coverage_summary,
    coverageWordingConfirmed: isTrustedEvidenceStatus(
      evaluation.fields.warranty_coverage_summary.status,
    ),
    issueDescription: parsed.data.issueDescription,
    customerName: profile?.full_name || null,
    timezone: ctx.timezone,
    supportingDocumentNames: documents.map((d) => d.file_name),
  });

  const { data, error } = await supabase
    .from("action_drafts")
    .insert({
      user_id: ctx.userId,
      case_id: parsed.data.caseId ?? null,
      vault_item_id: item.id,
      draft_type: "warranty_claim",
      subject: generated.subject,
      draft_content: generated.content,
      original_subject: generated.subject,
      original_content: generated.content,
      template_version: generated.templateVersion,
      is_user_edited: false,
      missing_fields: generated.missingFields,
      supporting_evidence_ids: evRes.evidenceIds ?? [],
      status: "PENDING_REVIEW",
    })
    .select("*")
    .single();

  if (error || !data) {
    const detail = error
      ? `${error.code ?? "DB"}: ${error.message}`
      : "No row returned.";
    console.error("[toolCreateClaimDraft] insert failed:", detail);
    return {
      ok: false,
      code: error?.code ?? "DATABASE_ERROR",
      message: `Could not save warranty claim draft (${detail}).`,
      retryable: true,
    };
  }

  return {
    ok: true,
    data: data as ActionDraftRow,
    rowCount: 1,
    evidenceIds: evRes.evidenceIds ?? [],
    summary: `Prepared ${generated.templateVersion} claim draft "${generated.subject}" in PENDING_REVIEW status.`,
  };
}

export async function toolCreateCancellationDraft(
  ctx: ToolContext,
  rawInput: unknown,
): Promise<ToolResult<ActionDraftRow>> {
  const parsed = createCancellationDraftInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid cancellation draft input.",
      retryable: false,
    };
  }

  const evRes = await toolGetAssetEvidence(ctx, {
    vaultItemId: parsed.data.vaultItemId,
  });
  if (!evRes.ok) return evRes;

  const { item, evaluation } = evRes.data;
  const sub = evaluation.subscription;
  const supabase = await createSupabaseServerClient();

  // Duplicate open-draft protection per (vault_item_id, draft_type).
  const { data: existingDrafts } = await supabase
    .from("action_drafts")
    .select("*")
    .eq("user_id", ctx.userId)
    .eq("vault_item_id", item.id)
    .eq("draft_type", "cancellation")
    .in("status", ["DRAFTED", "PENDING_REVIEW", "EDITED"])
    .order("updated_at", { ascending: false })
    .limit(1);

  if (existingDrafts && existingDrafts.length > 0) {
    const existing = existingDrafts[0] as ActionDraftRow;
    return {
      ok: true,
      data: existing,
      rowCount: 0,
      evidenceIds: evRes.evidenceIds ?? [],
      summary: `Reused existing open cancellation draft "${existing.subject}" (${existing.status}) instead of creating a duplicate. Subscription remains ACTIVE.`,
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", ctx.userId)
    .maybeSingle();

  const generated = buildCancellationTemplate({
    subscriptionName: item.name,
    provider: item.merchant,
    providerConfirmed: isTrustedEvidenceStatus(evaluation.fields.merchant.status),
    accountIdentifier: null,
    accountIdentifierConfirmed: false,
    renewalDate: sub?.nextRenewalDate ?? null,
    renewalDateConfirmed: Boolean(sub?.nextRenewalDate && sub.status !== "unknown"),
    billingCycle: item.billing_cycle,
    billingCycleConfirmed: isTrustedEvidenceStatus(
      evaluation.fields.billing_cycle.status,
    ),
    billingAmount:
      item.amount !== null ? `${item.currency} ${item.amount}` : null,
    billingAmountConfirmed: isTrustedEvidenceStatus(
      evaluation.fields.amount.status,
    ),
    cancellationTerms: item.cancellation_terms,
    cancellationTermsConfirmed: isTrustedEvidenceStatus(
      evaluation.fields.cancellation_terms.status,
    ),
    customerName: profile?.full_name || null,
    reason: parsed.data.reason ?? null,
    timezone: ctx.timezone,
  });

  const { data, error } = await supabase
    .from("action_drafts")
    .insert({
      user_id: ctx.userId,
      case_id: null,
      vault_item_id: item.id,
      draft_type: "cancellation",
      subject: generated.subject,
      draft_content: generated.content,
      original_subject: generated.subject,
      original_content: generated.content,
      template_version: generated.templateVersion,
      is_user_edited: false,
      missing_fields: generated.missingFields,
      supporting_evidence_ids: evRes.evidenceIds ?? [],
      status: "PENDING_REVIEW",
    })
    .select("*")
    .single();

  if (error || !data) {
    const detail = error
      ? `${error.code ?? "DB"}: ${error.message}`
      : "No row returned.";
    console.error("[toolCreateCancellationDraft] insert failed:", detail);
    return {
      ok: false,
      code: error?.code ?? "DATABASE_ERROR",
      message: `Could not save cancellation draft (${detail}).`,
      retryable: true,
    };
  }

  return {
    ok: true,
    data: data as ActionDraftRow,
    rowCount: 1,
    evidenceIds: evRes.evidenceIds ?? [],
    summary: `Prepared ${generated.templateVersion} cancellation draft "${generated.subject}" in PENDING_REVIEW status. Subscription kept ACTIVE.`,
  };
}

export async function toolCreateInAppReminder(
  ctx: ToolContext,
  rawInput: unknown,
): Promise<ToolResult<ReminderEventRow & { deadlineId: string }>> {
  const parsed = createInAppReminderInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid reminder input.",
      retryable: false,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: owned } = await supabase
    .from("vault_items")
    .select("id")
    .eq("id", parsed.data.vaultItemId)
    .eq("user_id", ctx.userId)
    .maybeSingle();

  if (!owned) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Vault item not found or not owned by your account.",
      retryable: false,
    };
  }

  const dueAt = isoDateToUtcTimestamp(parsed.data.dueDateIso);

  // Reuse an existing upcoming deadline of same type/date or create a manual one.
  const { data: existingDeadlines } = await supabase
    .from("deadlines")
    .select("*")
    .eq("user_id", ctx.userId)
    .eq("vault_item_id", parsed.data.vaultItemId)
    .eq("deadline_type", parsed.data.deadlineType)
    .eq("status", "upcoming")
    .order("due_at", { ascending: true });

  let deadlineId = existingDeadlines?.[0]?.id as string | undefined;
  if (!deadlineId) {
    const { data: newDeadline, error: dlErr } = await supabase
      .from("deadlines")
      .insert({
        user_id: ctx.userId,
        vault_item_id: parsed.data.vaultItemId,
        deadline_type: parsed.data.deadlineType,
        due_at: dueAt,
        status: "upcoming",
        origin: "manual",
        title: parsed.data.title,
      })
      .select("id")
      .single();

    if (dlErr || !newDeadline) {
      return {
        ok: false,
        code: "DATABASE_ERROR",
        message: "Could not create deadline for reminder.",
        retryable: true,
      };
    }
    deadlineId = newDeadline.id as string;
  }

  // Idempotent upsert on (user_id, deadline_id, reminder_key).
  const { data: reminder, error: remErr } = await supabase
    .from("reminder_events")
    .upsert(
      {
        user_id: ctx.userId,
        deadline_id: deadlineId,
        reminder_key: parsed.data.reminderKey,
        scheduled_for: dueAt,
        status: "scheduled",
      },
      { onConflict: "user_id,deadline_id,reminder_key" },
    )
    .select("*")
    .single();

  if (remErr || !reminder) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Could not persist in-app reminder.",
      retryable: true,
    };
  }

  return {
    ok: true,
    data: { ...(reminder as ReminderEventRow), deadlineId },
    rowCount: 1,
    summary: `In-app reminder scheduled for ${formatDateForDisplay(parsed.data.dueDateIso, ctx.timezone)}.`,
  };
}

export async function toolRequestClarification(
  _ctx: ToolContext,
  rawInput: unknown,
): Promise<ToolResult<AgentClarificationRequest>> {
  const parsed = requestClarificationInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Invalid clarification request.",
      retryable: false,
    };
  }
  return {
    ok: true,
    data: parsed.data,
    summary: `Requested clarification: ${parsed.data.title}`,
  };
}

/* -------------------------------------------------------------------------- */
/* Fixed Tool Registry (No arbitrary model-generated tool names allowed)      */
/* -------------------------------------------------------------------------- */

export const TOOL_REGISTRY: Record<
  RegisteredToolName,
  {
    name: RegisteredToolName;
    description: string;
    execute: (ctx: ToolContext, input: unknown) => Promise<ToolResult<unknown>>;
  }
> = {
  classify_document: {
    name: "classify_document",
    description: "Classify untrusted document text into fixed document categories.",
    execute: toolClassifyDocument,
  },
  extract_document_fields: {
    name: "extract_document_fields",
    description: "Locate explicit candidate field text spans from extracted text.",
    execute: toolExtractDocumentFields,
  },
  get_user_vault: {
    name: "get_user_vault",
    description: "Search active products and subscriptions owned by the user.",
    execute: toolGetUserVault,
  },
  get_asset_evidence: {
    name: "get_asset_evidence",
    description: "Load linked documents, evidence, cases, drafts, and deadlines.",
    execute: toolGetAssetEvidence,
  },
  calculate_warranty_status: {
    name: "calculate_warranty_status",
    description: "Run deterministic calendar-month warranty status calculation.",
    execute: toolCalculateWarrantyStatus,
  },
  calculate_next_renewal: {
    name: "calculate_next_renewal",
    description: "Run deterministic subscription renewal calculation.",
    execute: toolCalculateNextRenewal,
  },
  create_case: {
    name: "create_case",
    description: "Record an internal warranty claim or cancellation case.",
    execute: toolCreateCase,
  },
  create_claim_draft: {
    name: "create_claim_draft",
    description: "Prepare a deterministic warranty claim draft for review.",
    execute: toolCreateClaimDraft,
  },
  create_cancellation_draft: {
    name: "create_cancellation_draft",
    description: "Prepare a deterministic cancellation draft (keeps subscription active).",
    execute: toolCreateCancellationDraft,
  },
  create_in_app_reminder: {
    name: "create_in_app_reminder",
    description: "Create an idempotent in-app reminder event.",
    execute: toolCreateInAppReminder,
  },
  request_clarification: {
    name: "request_clarification",
    description: "Pause workflow and ask the user for missing/disambiguating facts.",
    execute: toolRequestClarification,
  },
};

export function isRegisteredTool(name: string): name is RegisteredToolName {
  return name in TOOL_REGISTRY;
}

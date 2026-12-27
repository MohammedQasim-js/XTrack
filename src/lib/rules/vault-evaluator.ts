/**
 * Evaluates a complete vault item with field-level evidence status,
 * deterministic warranty/renewal rules, and qualitative Action Readiness.
 */

import {
  resolveFieldEvidenceStatus,
  type CanonicalEvidenceStatus,
  type EvidenceRecordLike,
  type FieldProvenanceMap,
  type ResolvedFieldEvidence,
} from "./evidence-status";
import {
  computeActionReadiness,
  type ActionReadinessResult,
} from "./readiness";
import {
  calculateNextRenewal,
  type SubscriptionRenewalResult,
} from "./subscription";
import { calculateWarrantyStatus, type WarrantyStatusResult } from "./warranty";

export interface VaultItemLike {
  id: string;
  document_id: string | null;
  item_type: "product" | "subscription";
  name: string;
  merchant: string | null;
  category: string | null;
  amount: number | null;
  currency: string;
  purchase_date: string | null;
  warranty_duration_months: number | null;
  warranty_start_rule: string | null;
  warranty_expiry_date: string | null;
  warranty_coverage_summary?: string | null;
  billing_cycle: string | null;
  last_billing_date?: string | null;
  next_renewal_date: string | null;
  cancellation_terms?: string | null;
  field_provenance?: FieldProvenanceMap | null;
  status: string;
}

export interface EvaluatedVaultItem {
  itemId: string;
  itemType: "product" | "subscription";
  fields: Record<string, ResolvedFieldEvidence>;
  evidenceSummary: {
    status: CanonicalEvidenceStatus;
    counts: Record<CanonicalEvidenceStatus, number>;
  };
  warranty: WarrantyStatusResult | null;
  subscription: SubscriptionRenewalResult | null;
  readiness: ActionReadinessResult;
}

function summarizeEvidenceStatuses(
  statuses: CanonicalEvidenceStatus[],
): EvaluatedVaultItem["evidenceSummary"] {
  const counts: Record<CanonicalEvidenceStatus, number> = {
    VERIFIED: 0,
    USER_PROVIDED: 0,
    NEEDS_REVIEW: 0,
    MISSING: 0,
    CONFLICT: 0,
  };
  for (const s of statuses) counts[s] += 1;

  let overall: CanonicalEvidenceStatus = "MISSING";
  if (counts.CONFLICT > 0) overall = "CONFLICT";
  else if (counts.NEEDS_REVIEW > 0) overall = "NEEDS_REVIEW";
  else if (counts.MISSING > 0 && counts.VERIFIED === 0 && counts.USER_PROVIDED === 0) {
    overall = "MISSING";
  } else if (counts.VERIFIED > 0) overall = "VERIFIED";
  else if (counts.USER_PROVIDED > 0) overall = "USER_PROVIDED";

  return { status: overall, counts };
}

export function evaluateVaultItem(params: {
  item: VaultItemLike;
  evidenceRows: EvidenceRecordLike[];
  asOfDate: string;
  linkedDocumentStatus?: string | null;
  openCaseCount?: number;
  pendingDraftCount?: number;
}): EvaluatedVaultItem {
  const { item, asOfDate } = params;
  // Filter evidence rows linked to this item or its primary linked document.
  const relevantEvidence = params.evidenceRows.filter(
    (row) =>
      row.vault_item_id === item.id ||
      (item.document_id !== null && row.document_id === item.document_id),
  );
  const prov = item.field_provenance ?? null;

  const fieldDefs: Array<[string, unknown]> =
    item.item_type === "product"
      ? [
          ["name", item.name],
          ["merchant", item.merchant],
          ["category", item.category],
          ["purchase_date", item.purchase_date],
          ["amount", item.amount],
          ["currency", item.currency],
          ["warranty_duration_months", item.warranty_duration_months],
          ["warranty_start_rule", item.warranty_start_rule],
          ["warranty_coverage_summary", item.warranty_coverage_summary ?? null],
        ]
      : [
          ["name", item.name],
          ["merchant", item.merchant],
          ["category", item.category],
          ["amount", item.amount],
          ["currency", item.currency],
          ["billing_cycle", item.billing_cycle],
          ["last_billing_date", item.last_billing_date ?? null],
          ["next_renewal_date", item.next_renewal_date],
          ["cancellation_terms", item.cancellation_terms ?? null],
        ];

  const fields: Record<string, ResolvedFieldEvidence> = {};
  for (const [fieldName, value] of fieldDefs) {
    fields[fieldName] = resolveFieldEvidenceStatus({
      fieldName,
      value,
      evidenceRows: relevantEvidence,
      fieldProvenance: prov,
    });
  }

  const ruleRelevantStatuses =
    item.item_type === "product"
      ? [
          fields.purchase_date.status,
          fields.warranty_duration_months.status,
          fields.warranty_start_rule.status,
          fields.merchant.status,
          fields.amount.status,
        ]
      : [
          fields.billing_cycle.status,
          fields.last_billing_date.status,
          fields.next_renewal_date.status,
          fields.merchant.status,
          fields.amount.status,
        ];

  const evidenceIds = Array.from(
    new Set(relevantEvidence.map((row) => row.id)),
  );

  let warranty: WarrantyStatusResult | null = null;
  let subscription: SubscriptionRenewalResult | null = null;

  if (item.item_type === "product") {
    const knownTerms: string[] = [];
    if (item.warranty_duration_months !== null) {
      knownTerms.push(`${item.warranty_duration_months} calendar month(s)`);
    }
    if (item.warranty_start_rule) {
      knownTerms.push(`Starts on: ${item.warranty_start_rule}`);
    }
    if (item.warranty_coverage_summary?.trim()) {
      knownTerms.push(item.warranty_coverage_summary.trim());
    }

    warranty = calculateWarrantyStatus({
      purchaseDate: item.purchase_date,
      purchaseDateStatus: fields.purchase_date.status,
      warrantyDurationMonths: item.warranty_duration_months,
      warrantyDurationStatus: fields.warranty_duration_months.status,
      warrantyStartRule: item.warranty_start_rule,
      warrantyStartRuleStatus: fields.warranty_start_rule.status,
      asOfDate,
      knownTerms,
      evidenceIds: Array.from(
        new Set([
          ...fields.purchase_date.evidenceIds,
          ...fields.warranty_duration_months.evidenceIds,
          ...fields.warranty_start_rule.evidenceIds,
        ]),
      ),
    });
  } else {
    subscription = calculateNextRenewal({
      billingCycle: item.billing_cycle,
      billingCycleStatus: fields.billing_cycle.status,
      lastBillingDate: item.last_billing_date ?? null,
      lastBillingDateStatus: fields.last_billing_date.status,
      explicitNextRenewalDate: item.next_renewal_date,
      explicitNextRenewalDateStatus: fields.next_renewal_date.status,
      asOfDate,
      itemStatus: item.status,
      cancellationTerms: item.cancellation_terms ?? null,
      evidenceIds,
    });
  }

  const allStatuses = Object.values(fields).map((f) => f.status);
  const evidenceSummary = summarizeEvidenceStatuses(allStatuses);

  const readiness = computeActionReadiness({
    itemType: item.item_type,
    itemStatus: item.status,
    fieldStatuses: ruleRelevantStatuses,
    hasLinkedDocument: item.document_id !== null,
    linkedDocumentStatus: params.linkedDocumentStatus,
    warranty,
    subscription,
    openCaseCount: params.openCaseCount,
    pendingDraftCount: params.pendingDraftCount,
  });

  return {
    itemId: item.id,
    itemType: item.item_type,
    fields,
    evidenceSummary,
    warranty,
    subscription,
    readiness,
  };
}

/**
 * Qualitative Action Readiness indicator for vault items.
 *
 * IMPORTANT: Never computes or displays an invented numerical probability of
 * claim approval or warranty success.
 */

import type { CanonicalEvidenceStatus } from "./evidence-status";
import type { SubscriptionRenewalResult } from "./subscription";
import type { WarrantyStatusResult } from "./warranty";

export type ActionReadinessLabel =
  | "VERIFIED"
  | "NEEDS REVIEW"
  | "MISSING INFORMATION"
  | "ACTION REQUIRED";

export type ReadinessTone = "success" | "warning" | "info" | "danger";

export interface ActionReadinessResult {
  label: ActionReadinessLabel;
  tone: ReadinessTone;
  reasons: string[];
}

export function computeActionReadiness(params: {
  itemType: "product" | "subscription";
  itemStatus: string;
  fieldStatuses: CanonicalEvidenceStatus[];
  hasLinkedDocument: boolean;
  linkedDocumentStatus?: string | null;
  warranty?: WarrantyStatusResult | null;
  subscription?: SubscriptionRenewalResult | null;
  openCaseCount?: number;
  pendingDraftCount?: number;
}): ActionReadinessResult {
  const reasons: string[] = [];
  const hasConflict = params.fieldStatuses.includes("CONFLICT");
  const hasNeedsReview = params.fieldStatuses.includes("NEEDS_REVIEW");
  const openCases = params.openCaseCount ?? 0;
  const pendingDrafts = params.pendingDraftCount ?? 0;

  if (params.itemStatus === "archived" || params.itemStatus === "canceled") {
    return {
      label: "VERIFIED",
      tone: "info",
      reasons: [`Item is ${params.itemStatus}; no active follow-up required.`],
    };
  }

  // 1. ACTION REQUIRED: conflicts, open issues, pending drafts, expiring soon, or past due.
  if (hasConflict) {
    reasons.push("Conflicting evidence must be resolved before acting.");
  }
  if (openCases > 0) {
    reasons.push(`${openCases} open issue case(s) need attention.`);
  }
  if (pendingDrafts > 0) {
    reasons.push(`${pendingDrafts} draft(s) awaiting your review.`);
  }
  if (params.itemType === "product" && params.warranty) {
    if (
      params.warranty.status === "within_period" &&
      params.warranty.daysRemaining !== null &&
      params.warranty.daysRemaining <= 30
    ) {
      reasons.push(
        `Stated warranty period expires in ${params.warranty.daysRemaining} day(s).`,
      );
    }
    if (params.warranty.status === "expired" && openCases > 0) {
      reasons.push("Warranty period has expired on an item with an open issue.");
    }
  }
  if (params.itemType === "subscription" && params.subscription) {
    if (params.subscription.status === "due_soon") {
      reasons.push(
        `Renewal is due in ${params.subscription.daysUntilRenewal} day(s).`,
      );
    }
    if (params.subscription.status === "expired") {
      reasons.push(
        "Renewal date has passed; confirm the new billing date or mark canceled.",
      );
    }
  }
  if (reasons.length > 0) {
    return {
      label: "ACTION REQUIRED",
      tone: hasConflict ? "danger" : "warning",
      reasons,
    };
  }

  // 2. NEEDS REVIEW: unconfirmed manual/extracted fields or pending/failed document.
  if (hasNeedsReview) {
    reasons.push("One or more fields await user confirmation.");
  }
  if (
    params.linkedDocumentStatus === "NEEDS_REVIEW" ||
    params.linkedDocumentStatus === "OCR_FAILED"
  ) {
    reasons.push(
      params.linkedDocumentStatus === "OCR_FAILED"
        ? "Linked document failed OCR and needs retry or manual entry."
        : "Linked document still has unconfirmed extracted fields.",
    );
  }
  if (reasons.length > 0) {
    return {
      label: "NEEDS REVIEW",
      tone: "warning",
      reasons,
    };
  }

  // 3. MISSING INFORMATION: rules engine cannot compute or no supporting document on product.
  if (params.itemType === "product") {
    if (!params.hasLinkedDocument) {
      reasons.push("No purchase receipt or warranty document is linked.");
    }
    if (params.warranty && params.warranty.status === "unknown") {
      reasons.push(...params.warranty.reasons);
    }
  } else if (params.subscription && params.subscription.status === "unknown") {
    reasons.push(...params.subscription.reasons);
  }
  if (reasons.length > 0) {
    return {
      label: "MISSING INFORMATION",
      tone: "info",
      reasons: Array.from(new Set(reasons)),
    };
  }

  return {
    label: "VERIFIED",
    tone: "success",
    reasons: [
      "Required facts are confirmed as VERIFIED or USER_PROVIDED with no pending actions.",
    ],
  };
}

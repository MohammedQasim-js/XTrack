/**
 * Deterministic subscription recurrence calculation engine.
 *
 * Supported confirmed cycles:
 * - weekly (+7 calendar days)
 * - monthly (+1 calendar month, month-end clamped)
 * - quarterly (+3 calendar months, month-end clamped)
 * - half_yearly (+6 calendar months, month-end clamped)
 * - yearly (+12 calendar months, month-end clamped)
 * - custom (explicit confirmed next-renewal date only)
 *
 * Rule: NEVER infer a billing cycle from a single receipt or payment.
 */

import {
  addCalendarMonths,
  addDays,
  compareIsoDates,
  differenceInCalendarDays,
  isValidIsoDate,
  MONTH_END_POLICY,
  parseDateInput,
} from "./dates";
import {
  isTrustedEvidenceStatus,
  type CanonicalEvidenceStatus,
} from "./evidence-status";

export const SUPPORTED_BILLING_CYCLES = [
  "weekly",
  "monthly",
  "quarterly",
  "half_yearly",
  "yearly",
  "custom",
] as const;

export type SupportedBillingCycle = (typeof SUPPORTED_BILLING_CYCLES)[number];

export const BILLING_CYCLE_LABELS: Record<SupportedBillingCycle, string> = {
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  half_yearly: "Half-yearly",
  yearly: "Yearly",
  custom: "Custom next-renewal date",
};

export type SubscriptionRenewalStatus =
  | "upcoming"
  | "due_soon"
  | "expired"
  | "canceled"
  | "unknown";

export const DUE_SOON_WINDOW_DAYS = 14;

export interface SubscriptionCalculationInput {
  billingCycle: string | null | undefined;
  billingCycleStatus?: CanonicalEvidenceStatus;
  lastBillingDate?: string | null | undefined;
  lastBillingDateStatus?: CanonicalEvidenceStatus;
  explicitNextRenewalDate?: string | null | undefined;
  explicitNextRenewalDateStatus?: CanonicalEvidenceStatus;
  asOfDate: string; // Current local date (YYYY-MM-DD) in user's profile timezone
  itemStatus?: string | null;
  cancellationTerms?: string | null;
  evidenceIds?: string[];
}

export interface SubscriptionRenewalResult {
  status: SubscriptionRenewalStatus;
  billingCycle: SupportedBillingCycle | null;
  lastBillingDate: string | null;
  nextRenewalDate: string | null;
  daysUntilRenewal: number | null;
  source: "explicit_date" | "calculated_from_cycle" | "none";
  monthEndPolicy: string;
  missingFields: string[];
  cancellationTerms: string | null;
  evidenceIds: string[];
  reasons: string[];
}

export function isSupportedBillingCycle(
  value: string | null | undefined,
): value is SupportedBillingCycle {
  if (!value) return false;
  return (SUPPORTED_BILLING_CYCLES as readonly string[]).includes(value);
}

/**
 * Advances a valid ISO calendar date by one confirmed recurring interval.
 * Returns null for `custom` because custom cycles require an explicit date.
 */
export function advanceByBillingCycle(
  anchorIsoDate: string,
  cycle: SupportedBillingCycle,
): string | null {
  if (!isValidIsoDate(anchorIsoDate)) {
    throw new RangeError(`Invalid anchor date: ${anchorIsoDate}`);
  }
  switch (cycle) {
    case "weekly":
      return addDays(anchorIsoDate, 7);
    case "monthly":
      return addCalendarMonths(anchorIsoDate, 1);
    case "quarterly":
      return addCalendarMonths(anchorIsoDate, 3);
    case "half_yearly":
      return addCalendarMonths(anchorIsoDate, 6);
    case "yearly":
      return addCalendarMonths(anchorIsoDate, 12);
    case "custom":
      return null;
  }
}

export function calculateNextRenewal(
  input: SubscriptionCalculationInput,
): SubscriptionRenewalResult {
  const missingFields: string[] = [];
  const reasons: string[] = [];
  const evidenceIds = Array.from(new Set(input.evidenceIds ?? []));
  const cancellationTerms = input.cancellationTerms?.trim() || null;

  if (input.itemStatus === "canceled" || input.itemStatus === "archived") {
    return {
      status: "canceled",
      billingCycle: isSupportedBillingCycle(input.billingCycle)
        ? input.billingCycle
        : null,
      lastBillingDate:
        input.lastBillingDate && isValidIsoDate(input.lastBillingDate)
          ? input.lastBillingDate
          : null,
      nextRenewalDate:
        input.explicitNextRenewalDate &&
        isValidIsoDate(input.explicitNextRenewalDate)
          ? input.explicitNextRenewalDate
          : null,
      daysUntilRenewal: null,
      source: "none",
      monthEndPolicy: MONTH_END_POLICY,
      missingFields: [],
      cancellationTerms,
      evidenceIds,
      reasons: [
        input.itemStatus === "archived"
          ? "Subscription is archived."
          : "Subscription is marked canceled.",
      ],
    };
  }

  if (!isValidIsoDate(input.asOfDate)) {
    return {
      status: "unknown",
      billingCycle: null,
      lastBillingDate: null,
      nextRenewalDate: null,
      daysUntilRenewal: null,
      source: "none",
      monthEndPolicy: MONTH_END_POLICY,
      missingFields: ["as_of_date"],
      cancellationTerms,
      evidenceIds,
      reasons: ["Current local date must be a valid YYYY-MM-DD date."],
    };
  }

  // Validate explicit next renewal date.
  let confirmedExplicitNext: string | null = null;
  if (input.explicitNextRenewalDate && input.explicitNextRenewalDate.trim()) {
    const parsed = parseDateInput(input.explicitNextRenewalDate);
    if (parsed.status === "ambiguous") {
      missingFields.push("next_renewal_date");
      reasons.push(
        parsed.reason ??
          "Next renewal date is ambiguous and requires confirmation.",
      );
    } else if (parsed.status !== "parsed" || !parsed.normalisedDate) {
      missingFields.push("next_renewal_date");
      reasons.push(
        parsed.reason ??
          `Invalid next renewal date "${input.explicitNextRenewalDate}".`,
      );
    } else if (
      input.explicitNextRenewalDateStatus &&
      !isTrustedEvidenceStatus(input.explicitNextRenewalDateStatus)
    ) {
      missingFields.push("next_renewal_date");
      reasons.push(
        `Next renewal date is ${input.explicitNextRenewalDateStatus} and cannot be used until confirmed.`,
      );
    } else {
      confirmedExplicitNext = parsed.normalisedDate;
    }
  }

  // Validate billing cycle (never infer from a single payment).
  let confirmedCycle: SupportedBillingCycle | null = null;
  const rawCycle = (input.billingCycle ?? "").trim();
  if (rawCycle) {
    if (!isSupportedBillingCycle(rawCycle)) {
      missingFields.push("billing_cycle");
      reasons.push(`Unsupported billing cycle "${rawCycle}".`);
    } else if (
      input.billingCycleStatus &&
      !isTrustedEvidenceStatus(input.billingCycleStatus)
    ) {
      missingFields.push("billing_cycle");
      reasons.push(
        `Billing cycle is ${input.billingCycleStatus} and cannot be used until confirmed.`,
      );
    } else {
      confirmedCycle = rawCycle;
    }
  }

  // Validate last billing date.
  let confirmedLastBilling: string | null = null;
  if (input.lastBillingDate && input.lastBillingDate.trim()) {
    const parsed = parseDateInput(input.lastBillingDate);
    if (parsed.status === "ambiguous") {
      missingFields.push("last_billing_date");
      reasons.push(
        parsed.reason ??
          "Last billing date is ambiguous and requires confirmation.",
      );
    } else if (parsed.status !== "parsed" || !parsed.normalisedDate) {
      missingFields.push("last_billing_date");
      reasons.push(
        parsed.reason ?? `Invalid last billing date "${input.lastBillingDate}".`,
      );
    } else if (
      input.lastBillingDateStatus &&
      !isTrustedEvidenceStatus(input.lastBillingDateStatus)
    ) {
      missingFields.push("last_billing_date");
      reasons.push(
        `Last billing date is ${input.lastBillingDateStatus} and cannot be used until confirmed.`,
      );
    } else {
      confirmedLastBilling = parsed.normalisedDate;
    }
  }

  // Priority 1: Explicit confirmed next renewal date.
  if (confirmedExplicitNext) {
    const daysUntil = differenceInCalendarDays(
      input.asOfDate,
      confirmedExplicitNext,
    );
    const status: SubscriptionRenewalStatus =
      compareIsoDates(confirmedExplicitNext, input.asOfDate) < 0
        ? "expired"
        : daysUntil <= DUE_SOON_WINDOW_DAYS
          ? "due_soon"
          : "upcoming";
    reasons.push(
      status === "expired"
        ? `Confirmed next renewal date ${confirmedExplicitNext} has passed (${Math.abs(daysUntil)} day(s) ago). Confirm whether this subscription renewed or was canceled.`
        : `Using confirmed explicit next renewal date ${confirmedExplicitNext}.`,
    );
    return {
      status,
      billingCycle: confirmedCycle,
      lastBillingDate: confirmedLastBilling,
      nextRenewalDate: confirmedExplicitNext,
      daysUntilRenewal: daysUntil,
      source: "explicit_date",
      monthEndPolicy: MONTH_END_POLICY,
      missingFields: [],
      cancellationTerms,
      evidenceIds,
      reasons,
    };
  }

  // Priority 2: Confirmed recurring cycle + confirmed last billing date.
  if (confirmedCycle && confirmedCycle !== "custom" && confirmedLastBilling) {
    const nextDate = advanceByBillingCycle(confirmedLastBilling, confirmedCycle);
    if (nextDate) {
      const daysUntil = differenceInCalendarDays(input.asOfDate, nextDate);
      const status: SubscriptionRenewalStatus =
        compareIsoDates(nextDate, input.asOfDate) < 0
          ? "expired"
          : daysUntil <= DUE_SOON_WINDOW_DAYS
            ? "due_soon"
            : "upcoming";
      reasons.push(
        status === "expired"
          ? `Calculated renewal ${nextDate} (${BILLING_CYCLE_LABELS[confirmedCycle]} from ${confirmedLastBilling}) has passed (${Math.abs(daysUntil)} day(s) ago). Update the last billing date or confirm cancellation.`
          : `Calculated ${BILLING_CYCLE_LABELS[confirmedCycle].toLowerCase()} renewal from confirmed last billing date ${confirmedLastBilling}.`,
      );
      return {
        status,
        billingCycle: confirmedCycle,
        lastBillingDate: confirmedLastBilling,
        nextRenewalDate: nextDate,
        daysUntilRenewal: daysUntil,
        source: "calculated_from_cycle",
        monthEndPolicy: MONTH_END_POLICY,
        missingFields: [],
        cancellationTerms,
        evidenceIds,
        reasons,
      };
    }
  }

  // Otherwise, refuse to infer and report exactly what is missing.
  if (!confirmedCycle) {
    missingFields.push("billing_cycle");
    reasons.push(
      "Billing cycle is not confirmed. XTrack never infers a recurring cycle from a single receipt.",
    );
  } else if (confirmedCycle === "custom") {
    missingFields.push("next_renewal_date");
    reasons.push("Custom billing cycle requires an explicit confirmed next renewal date.");
  } else if (!confirmedLastBilling) {
    missingFields.push("last_billing_date");
    missingFields.push("next_renewal_date");
    reasons.push(
      "Provide either a confirmed last billing date or an explicit next renewal date.",
    );
  }

  return {
    status: "unknown",
    billingCycle: confirmedCycle,
    lastBillingDate: confirmedLastBilling,
    nextRenewalDate: null,
    daysUntilRenewal: null,
    source: "none",
    monthEndPolicy: MONTH_END_POLICY,
    missingFields: Array.from(new Set(missingFields)),
    cancellationTerms,
    evidenceIds,
    reasons,
  };
}

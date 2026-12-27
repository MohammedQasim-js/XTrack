/**
 * Deterministic warranty period calculation engine.
 *
 * Supported initial start rule: `purchase_date` ONLY.
 * All other start rules (delivery_date, registration_date, custom, unknown)
 * remain `unknown` until explicitly supported with confirmed anchor dates.
 *
 * IMPORTANT: `within_period` ONLY verifies that `asOfDate` falls inside the
 * stated warranty date range. It does NOT confirm defect coverage.
 */

import {
  addCalendarMonths,
  compareIsoDates,
  differenceInCalendarDays,
  isValidIsoDate,
  parseDateInput,
} from "./dates";
import {
  isTrustedEvidenceStatus,
  type CanonicalEvidenceStatus,
} from "./evidence-status";

export type WarrantyPeriodStatus = "within_period" | "expired" | "unknown";

export const SUPPORTED_WARRANTY_START_RULES = ["purchase_date"] as const;

export const WARRANTY_START_RULE_LABELS: Record<string, string> = {
  purchase_date: "From purchase date",
  delivery_date: "From delivery date (unsupported in MVP)",
  registration_date: "From registration date (unsupported in MVP)",
  custom: "Custom rule (unsupported in MVP)",
};

export interface WarrantyCalculationInput {
  purchaseDate: string | null | undefined;
  purchaseDateStatus?: CanonicalEvidenceStatus;
  warrantyDurationMonths: number | null | undefined;
  warrantyDurationStatus?: CanonicalEvidenceStatus;
  warrantyStartRule: string | null | undefined;
  warrantyStartRuleStatus?: CanonicalEvidenceStatus;
  asOfDate: string; // Current local date (YYYY-MM-DD) in the user's timezone
  knownTerms?: string[];
  evidenceIds?: string[];
}

export interface WarrantyStatusResult {
  status: WarrantyPeriodStatus;
  purchaseDate: string | null;
  expiryDate: string | null;
  missingFields: string[];
  knownTerms: string[];
  evidenceIds: string[];
  coverageNote: string;
  daysRemaining: number | null;
  reasons: string[];
}

export const COVERAGE_DISTINCTION_NOTE =
  "Within-period only confirms the current date is inside the stated warranty duration. It does NOT guarantee that a specific defect, accidental damage, or usage condition is covered." as const;

export function calculateWarrantyStatus(
  input: WarrantyCalculationInput,
): WarrantyStatusResult {
  const missingFields: string[] = [];
  const reasons: string[] = [];
  const knownTerms = (input.knownTerms ?? []).filter(
    (term) => term.trim().length > 0,
  );
  const evidenceIds = Array.from(new Set(input.evidenceIds ?? []));

  if (!isValidIsoDate(input.asOfDate)) {
    return {
      status: "unknown",
      purchaseDate: null,
      expiryDate: null,
      missingFields: ["as_of_date"],
      knownTerms,
      evidenceIds,
      coverageNote:
        "Warranty period cannot be evaluated because the reference current date is invalid.",
      daysRemaining: null,
      reasons: ["Current local date must be a valid YYYY-MM-DD date."],
    };
  }

  // 1. Validate & check trust status of purchaseDate.
  let validPurchaseDate: string | null = null;
  if (!input.purchaseDate || !input.purchaseDate.trim()) {
    missingFields.push("purchase_date");
    reasons.push("Confirmed purchase date is missing.");
  } else {
    const parsed = parseDateInput(input.purchaseDate);
    if (parsed.status === "ambiguous") {
      missingFields.push("purchase_date");
      reasons.push(
        parsed.reason ??
          "Purchase date is ambiguous and requires user confirmation.",
      );
    } else if (parsed.status !== "parsed" || !parsed.normalisedDate) {
      missingFields.push("purchase_date");
      reasons.push(
        parsed.reason ?? `Invalid purchase date "${input.purchaseDate}".`,
      );
    } else if (
      input.purchaseDateStatus &&
      !isTrustedEvidenceStatus(input.purchaseDateStatus)
    ) {
      missingFields.push("purchase_date");
      reasons.push(
        `Purchase date is ${input.purchaseDateStatus} and cannot be used until confirmed.`,
      );
    } else {
      validPurchaseDate = parsed.normalisedDate;
    }
  }

  // 2. Validate & check trust status of warrantyDurationMonths.
  let validDuration: number | null = null;
  if (
    input.warrantyDurationMonths === null ||
    input.warrantyDurationMonths === undefined
  ) {
    missingFields.push("warranty_duration_months");
    reasons.push("Warranty duration (in months) is missing.");
  } else if (
    !Number.isInteger(input.warrantyDurationMonths) ||
    input.warrantyDurationMonths < 0 ||
    input.warrantyDurationMonths > 600
  ) {
    missingFields.push("warranty_duration_months");
    reasons.push("Warranty duration must be a whole number between 0 and 600 months.");
  } else if (
    input.warrantyDurationStatus &&
    !isTrustedEvidenceStatus(input.warrantyDurationStatus)
  ) {
    missingFields.push("warranty_duration_months");
    reasons.push(
      `Warranty duration is ${input.warrantyDurationStatus} and cannot be used until confirmed.`,
    );
  } else {
    validDuration = input.warrantyDurationMonths;
  }

  // 3. Validate & check trust status of warrantyStartRule.
  const rawRule = (input.warrantyStartRule ?? "").trim();
  if (!rawRule) {
    missingFields.push("warranty_start_rule");
    reasons.push("Warranty start rule is missing.");
  } else if (
    input.warrantyStartRuleStatus &&
    !isTrustedEvidenceStatus(input.warrantyStartRuleStatus)
  ) {
    missingFields.push("warranty_start_rule");
    reasons.push(
      `Warranty start rule is ${input.warrantyStartRuleStatus} and cannot be used until confirmed.`,
    );
  } else if (rawRule !== "purchase_date") {
    missingFields.push("warranty_start_rule");
    reasons.push(
      `Start rule "${rawRule}" is not supported yet. Only "purchase_date" can be calculated automatically; this warranty stays UNKNOWN.`,
    );
  }

  if (
    missingFields.length > 0 ||
    validPurchaseDate === null ||
    validDuration === null
  ) {
    return {
      status: "unknown",
      purchaseDate: validPurchaseDate,
      expiryDate: null,
      missingFields: Array.from(new Set(missingFields)),
      knownTerms,
      evidenceIds,
      coverageNote:
        "I cannot verify the warranty period yet. Confirm the purchase date, warranty duration, and a supported start rule (purchase_date).",
      daysRemaining: null,
      reasons,
    };
  }

  const expiryDate = addCalendarMonths(validPurchaseDate, validDuration);
  const daysRemaining = differenceInCalendarDays(input.asOfDate, expiryDate);
  const within = compareIsoDates(input.asOfDate, expiryDate) <= 0;

  if (within) {
    return {
      status: "within_period",
      purchaseDate: validPurchaseDate,
      expiryDate,
      missingFields: [],
      knownTerms,
      evidenceIds,
      coverageNote: COVERAGE_DISTINCTION_NOTE,
      daysRemaining,
      reasons: [
        `Calculated using ${validDuration} calendar month(s) from confirmed purchase date ${validPurchaseDate} (month-end clamped).`,
      ],
    };
  }

  return {
    status: "expired",
    purchaseDate: validPurchaseDate,
    expiryDate,
    missingFields: [],
    knownTerms,
    evidenceIds,
    coverageNote:
      "The stated warranty period has passed. You may still contact support about paid service or goodwill assistance.",
    daysRemaining,
    reasons: [
      `Stated warranty period ended on ${expiryDate} (${Math.abs(daysRemaining)} day(s) ago).`,
    ],
  };
}

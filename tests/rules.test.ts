import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  addCalendarMonths,
  addCalendarYears,
  addDays,
  formatDateForDisplay,
  getLocalIsoDateInTimezone,
  isValidIsoDate,
  parseDateInput,
} from "../src/lib/rules/dates";
import { resolveFieldEvidenceStatus } from "../src/lib/rules/evidence-status";
import { computeActionReadiness } from "../src/lib/rules/readiness";
import {
  advanceByBillingCycle,
  calculateNextRenewal,
} from "../src/lib/rules/subscription";
import { evaluateVaultItem } from "../src/lib/rules/vault-evaluator";
import {
  calculateWarrantyStatus,
  COVERAGE_DISTINCTION_NOTE,
} from "../src/lib/rules/warranty";

describe("calendar-month and date arithmetic", () => {
  it("adds calendar months without multiplying by fixed 30 days", () => {
    assert.equal(addCalendarMonths("2026-01-15", 1), "2026-02-15");
    assert.equal(addCalendarMonths("2026-01-15", 12), "2027-01-15");
    assert.equal(addCalendarMonths("2026-03-10", 6), "2026-09-10");
    assert.equal(addCalendarYears("2026-05-20", 2), "2028-05-20");
    assert.equal(addDays("2026-01-29", 7), "2026-02-05");
  });

  it("clamps month-end dates properly across non-leap and leap years", () => {
    assert.equal(addCalendarMonths("2026-01-31", 1), "2026-02-28");
    assert.equal(addCalendarMonths("2024-01-31", 1), "2024-02-29");
    assert.equal(addCalendarMonths("2026-03-31", 3), "2026-06-30");
    assert.equal(addCalendarMonths("2026-08-31", 6), "2027-02-28");
    assert.equal(addCalendarMonths("2024-02-29", 12), "2025-02-28");
    assert.equal(addCalendarMonths("2024-02-29", 48), "2028-02-29");
    assert.equal(addCalendarMonths("2026-10-31", 1), "2026-11-30");
  });

  it("rejects invalid calendar dates", () => {
    assert.equal(isValidIsoDate("2026-02-29"), false);
    assert.equal(isValidIsoDate("2026-02-30"), false);
    assert.equal(isValidIsoDate("2026-04-31"), false);
    assert.equal(isValidIsoDate("2026-13-01"), false);
    assert.equal(isValidIsoDate("not-a-date"), false);
    assert.equal(isValidIsoDate("2024-02-29"), true);
    assert.equal(parseDateInput("2026-02-29").status, "invalid");
    assert.equal(parseDateInput("2026-02-29").normalisedDate, null);
    assert.equal(parseDateInput("31/04/2026").status, "invalid");
    assert.equal(parseDateInput("31 Feb 2026").status, "invalid");
    assert.equal(parseDateInput("garbage").status, "invalid");
  });

  it("refuses to guess ambiguous numeric dates and preserves raw values", () => {
    const res1 = parseDateInput("03/04/2026");
    assert.equal(res1.status, "ambiguous");
    assert.equal(res1.rawValue, "03/04/2026");
    assert.equal(res1.normalisedDate, null);
    assert.deepEqual(res1.candidateDates, ["2026-04-03", "2026-03-04"]);

    const res2 = parseDateInput("12-05-2026");
    assert.equal(res2.status, "ambiguous");
    assert.equal(res2.normalisedDate, null);

    // Unambiguous cases still parse cleanly.
    assert.equal(parseDateInput("25/04/2026").normalisedDate, "2026-04-25");
    assert.equal(parseDateInput("04/25/2026").normalisedDate, "2026-04-25");
    assert.equal(parseDateInput("05/05/2026").normalisedDate, "2026-05-05");
    assert.equal(parseDateInput("12 Jan 2026").normalisedDate, "2026-01-12");
    assert.equal(parseDateInput("January 12, 2026").normalisedDate, "2026-01-12");
    assert.equal(parseDateInput("2026-01-12").normalisedDate, "2026-01-12");
  });

  it("preserves date-only display without timezone shifting", () => {
    assert.equal(
      formatDateForDisplay("2026-01-15", "America/Los_Angeles"),
      "15 Jan 2026",
    );
    assert.equal(
      formatDateForDisplay("2026-01-15", "Asia/Kolkata"),
      "15 Jan 2026",
    );
    assert.equal(
      getLocalIsoDateInTimezone(
        "Asia/Tokyo",
        new Date("2026-12-31T20:00:00.000Z"),
      ),
      "2027-01-01",
    );
    assert.equal(
      getLocalIsoDateInTimezone(
        "America/Los_Angeles",
        new Date("2026-12-31T20:00:00.000Z"),
      ),
      "2026-12-31",
    );
  });
});

describe("calculateWarrantyStatus()", () => {
  it("computes within_period and includes defect-coverage disclaimer", () => {
    const result = calculateWarrantyStatus({
      purchaseDate: "2026-01-31",
      purchaseDateStatus: "VERIFIED",
      warrantyDurationMonths: 12,
      warrantyDurationStatus: "VERIFIED",
      warrantyStartRule: "purchase_date",
      warrantyStartRuleStatus: "USER_PROVIDED",
      asOfDate: "2026-12-27",
      knownTerms: ["12-month limited hardware warranty"],
      evidenceIds: ["ev-1", "ev-2"],
    });
    assert.equal(result.status, "within_period");
    assert.equal(result.purchaseDate, "2026-01-31");
    assert.equal(result.expiryDate, "2027-01-31");
    assert.deepEqual(result.missingFields, []);
    assert.deepEqual(result.evidenceIds, ["ev-1", "ev-2"]);
    assert.equal(result.coverageNote, COVERAGE_DISTINCTION_NOTE);
    assert.equal(result.daysRemaining, 35);
  });

  it("returns expired when asOfDate is strictly past expiryDate", () => {
    const result = calculateWarrantyStatus({
      purchaseDate: "2024-02-29",
      purchaseDateStatus: "VERIFIED",
      warrantyDurationMonths: 12,
      warrantyDurationStatus: "VERIFIED",
      warrantyStartRule: "purchase_date",
      warrantyStartRuleStatus: "VERIFIED",
      asOfDate: "2025-03-01",
    });
    assert.equal(result.status, "expired");
    assert.equal(result.expiryDate, "2025-02-28");
    assert.equal(result.daysRemaining, -1);
  });

  it("treats expiry day itself as within_period", () => {
    const result = calculateWarrantyStatus({
      purchaseDate: "2025-06-15",
      warrantyDurationMonths: 6,
      warrantyStartRule: "purchase_date",
      asOfDate: "2025-12-15",
    });
    assert.equal(result.status, "within_period");
    assert.equal(result.expiryDate, "2025-12-15");
    assert.equal(result.daysRemaining, 0);
  });

  it("returns unknown when warranty duration is missing", () => {
    const result = calculateWarrantyStatus({
      purchaseDate: "2026-01-15",
      warrantyDurationMonths: null,
      warrantyStartRule: "purchase_date",
      asOfDate: "2026-12-27",
    });
    assert.equal(result.status, "unknown");
    assert.equal(result.expiryDate, null);
    assert.ok(result.missingFields.includes("warranty_duration_months"));
  });

  it("returns unknown for unsupported start rules", () => {
    for (const rule of ["delivery_date", "registration_date", "custom", null]) {
      const result = calculateWarrantyStatus({
        purchaseDate: "2026-01-15",
        warrantyDurationMonths: 12,
        warrantyStartRule: rule,
        asOfDate: "2026-12-27",
      });
      assert.equal(result.status, "unknown");
      assert.equal(result.expiryDate, null);
      assert.ok(result.missingFields.includes("warranty_start_rule"));
    }
  });

  it("blocks NEEDS_REVIEW and CONFLICT evidence from calculation", () => {
    const needsReview = calculateWarrantyStatus({
      purchaseDate: "2026-01-15",
      purchaseDateStatus: "NEEDS_REVIEW",
      warrantyDurationMonths: 12,
      warrantyDurationStatus: "VERIFIED",
      warrantyStartRule: "purchase_date",
      warrantyStartRuleStatus: "VERIFIED",
      asOfDate: "2026-12-27",
    });
    assert.equal(needsReview.status, "unknown");
    assert.equal(needsReview.expiryDate, null);

    const conflict = calculateWarrantyStatus({
      purchaseDate: "2026-01-15",
      purchaseDateStatus: "VERIFIED",
      warrantyDurationMonths: 12,
      warrantyDurationStatus: "CONFLICT",
      warrantyStartRule: "purchase_date",
      warrantyStartRuleStatus: "VERIFIED",
      asOfDate: "2026-12-27",
    });
    assert.equal(conflict.status, "unknown");
    assert.equal(conflict.expiryDate, null);
  });

  it("rejects ambiguous purchase date strings", () => {
    const result = calculateWarrantyStatus({
      purchaseDate: "03/04/2026",
      warrantyDurationMonths: 12,
      warrantyStartRule: "purchase_date",
      asOfDate: "2026-12-27",
    });
    assert.equal(result.status, "unknown");
    assert.equal(result.expiryDate, null);
    assert.ok(result.missingFields.includes("purchase_date"));
  });
});

describe("subscription recurrence engine", () => {
  it("supports all confirmed recurring cycles with month-end clamping", () => {
    assert.equal(advanceByBillingCycle("2026-01-10", "weekly"), "2026-01-17");
    assert.equal(advanceByBillingCycle("2026-01-31", "monthly"), "2026-02-28");
    assert.equal(advanceByBillingCycle("2024-01-31", "monthly"), "2024-02-29");
    assert.equal(advanceByBillingCycle("2026-01-31", "quarterly"), "2026-04-30");
    assert.equal(advanceByBillingCycle("2026-08-31", "half_yearly"), "2027-02-28");
    assert.equal(advanceByBillingCycle("2024-02-29", "yearly"), "2025-02-28");
    assert.equal(advanceByBillingCycle("2026-01-10", "custom"), null);
  });

  it("calculates explicit custom next-renewal date and never infers missing cycle", () => {
    const missingCycle = calculateNextRenewal({
      billingCycle: null,
      lastBillingDate: "2026-12-01",
      explicitNextRenewalDate: null,
      asOfDate: "2026-12-27",
    });
    assert.equal(missingCycle.status, "unknown");
    assert.equal(missingCycle.nextRenewalDate, null);
    assert.ok(missingCycle.missingFields.includes("billing_cycle"));

    const customMissingDate = calculateNextRenewal({
      billingCycle: "custom",
      billingCycleStatus: "USER_PROVIDED",
      asOfDate: "2026-12-27",
    });
    assert.equal(customMissingDate.status, "unknown");
    assert.ok(customMissingDate.missingFields.includes("next_renewal_date"));

    const customConfirmed = calculateNextRenewal({
      billingCycle: "custom",
      billingCycleStatus: "USER_PROVIDED",
      explicitNextRenewalDate: "2027-01-05",
      explicitNextRenewalDateStatus: "USER_PROVIDED",
      asOfDate: "2026-12-27",
    });
    assert.equal(customConfirmed.status, "due_soon");
    assert.equal(customConfirmed.nextRenewalDate, "2027-01-05");
    assert.equal(customConfirmed.source, "explicit_date");
  });

  it("marks past-due subscriptions as expired and canceled items as canceled", () => {
    const pastDue = calculateNextRenewal({
      billingCycle: "monthly",
      billingCycleStatus: "VERIFIED",
      lastBillingDate: "2026-10-15",
      lastBillingDateStatus: "VERIFIED",
      asOfDate: "2026-12-27",
    });
    assert.equal(pastDue.status, "expired");
    assert.equal(pastDue.nextRenewalDate, "2026-11-15");
    assert.equal(pastDue.daysUntilRenewal, -42);

    const canceled = calculateNextRenewal({
      billingCycle: "monthly",
      lastBillingDate: "2026-10-15",
      itemStatus: "canceled",
      asOfDate: "2026-12-27",
    });
    assert.equal(canceled.status, "canceled");
  });
});

describe("evidence status and action readiness", () => {
  it("distinguishes VERIFIED, USER_PROVIDED, NEEDS_REVIEW, CONFLICT, and MISSING", () => {
    assert.equal(
      resolveFieldEvidenceStatus({
        fieldName: "purchase_date",
        value: "2026-01-15",
        evidenceRows: [
          {
            id: "1",
            field_name: "purchase_date",
            review_status: "confirmed",
            extraction_method: "pdf-text",
          },
        ],
      }).status,
      "VERIFIED",
    );

    assert.equal(
      resolveFieldEvidenceStatus({
        fieldName: "purchase_date",
        value: "2026-01-15",
        evidenceRows: [],
        fieldProvenance: { purchase_date: "USER_PROVIDED" },
      }).status,
      "USER_PROVIDED",
    );

    assert.equal(
      resolveFieldEvidenceStatus({
        fieldName: "purchase_date",
        value: "2026-01-15",
        evidenceRows: [],
      }).status,
      "NEEDS_REVIEW",
    );

    assert.equal(
      resolveFieldEvidenceStatus({
        fieldName: "purchase_date",
        value: "2026-01-15",
        evidenceRows: [
          {
            id: "2",
            field_name: "purchase_date",
            review_status: "conflicting",
          },
        ],
      }).status,
      "CONFLICT",
    );

    assert.equal(
      resolveFieldEvidenceStatus({
        fieldName: "purchase_date",
        value: null,
        evidenceRows: [],
      }).status,
      "MISSING",
    );
  });

  it("computes qualitative Action Readiness without numeric probabilities", () => {
    const verified = computeActionReadiness({
      itemType: "product",
      itemStatus: "active",
      fieldStatuses: ["VERIFIED", "USER_PROVIDED"],
      hasLinkedDocument: true,
      linkedDocumentStatus: "CONFIRMED",
      warranty: {
        status: "within_period",
        purchaseDate: "2026-01-15",
        expiryDate: "2027-06-15",
        missingFields: [],
        knownTerms: [],
        evidenceIds: [],
        coverageNote: COVERAGE_DISTINCTION_NOTE,
        daysRemaining: 170,
        reasons: [],
      },
    });
    assert.equal(verified.label, "VERIFIED");

    const actionReq = evaluateVaultItem({
      item: {
        id: "item-1",
        document_id: "doc-1",
        item_type: "product",
        name: "Headphones",
        merchant: "Northline",
        category: "Audio",
        amount: 249,
        currency: "USD",
        purchase_date: "2026-01-15",
        warranty_duration_months: 12,
        warranty_start_rule: "purchase_date",
        warranty_expiry_date: "2027-01-15",
        billing_cycle: null,
        next_renewal_date: null,
        field_provenance: {
          purchase_date: "USER_PROVIDED",
          warranty_duration_months: "USER_PROVIDED",
          warranty_start_rule: "USER_PROVIDED",
        },
        status: "active",
      },
      evidenceRows: [],
      asOfDate: "2026-12-27",
    });
    // Expiring in 19 days => ACTION REQUIRED
    assert.equal(actionReq.readiness.label, "ACTION REQUIRED");
  });
});

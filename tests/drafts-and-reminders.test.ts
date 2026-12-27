import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  canExportDraft,
  canTransitionDraftStatus,
} from "../src/lib/drafts/approval-state-machine";
import { buildDraftPdfBytes } from "../src/lib/drafts/pdf-export";
import {
  buildCancellationTemplate,
  buildWarrantyClaimTemplate,
  CANCELLATION_TEMPLATE_VERSION,
  CLAIM_TEMPLATE_VERSION,
} from "../src/lib/drafts/templates";
import { buildReminderCandidates } from "../src/lib/reminders/generator";
import { evaluateVaultItem } from "../src/lib/rules/vault-evaluator";

describe("versioned draft templates", () => {
  it("populates only confirmed facts and never invents missing claim details", () => {
    const res = buildWarrantyClaimTemplate({
      productName: "Studio Headphones",
      merchant: "Northline Electronics",
      merchantConfirmed: false, // unconfirmed => placeholder!
      purchaseDate: "2026-01-15",
      purchaseDateConfirmed: true,
      warrantyDurationMonths: 12,
      warrantyDurationConfirmed: true,
      warrantyStartRule: "purchase_date",
      warrantyStartRuleConfirmed: true,
      warrantyExpiryDate: "2027-01-15",
      warrantyPeriodStatus: "within_period",
      coverageWording: null,
      coverageWordingConfirmed: false,
      issueDescription: "Left ear cup has no audio.",
      customerName: null,
      timezone: "UTC",
      supportingDocumentNames: ["receipt.pdf"],
    });

    assert.equal(res.templateVersion, CLAIM_TEMPLATE_VERSION);
    assert.equal(res.subject, "Warranty Service Request - Studio Headphones");
    assert.ok(res.content.includes("15 Jan 2026"));
    assert.ok(res.content.includes("[Merchant — NOT CONFIRMED]"));
    assert.ok(!res.content.includes("Northline Electronics"));
    assert.ok(res.content.includes("[Your Full Name]"));
    assert.ok(!res.content.toLowerCase().includes("serial number"));
    assert.ok(res.missingFields.includes("merchant"));
    assert.ok(res.missingFields.includes("customer_name"));
    assert.ok(res.content.includes("NOT been submitted externally"));
  });

  it("excludes unconfirmed account ID and never claims subscription is already canceled", () => {
    const res = buildCancellationTemplate({
      subscriptionName: "Cloud Backup 2TB",
      provider: "Acme Cloud",
      providerConfirmed: true,
      accountIdentifier: "ACCT-99999",
      accountIdentifierConfirmed: false, // must NOT be included
      renewalDate: "2027-01-05",
      renewalDateConfirmed: true,
      billingCycle: "monthly",
      billingCycleConfirmed: true,
      billingAmount: "USD 9.99",
      billingAmountConfirmed: true,
      cancellationTerms: "Cancel 3 days prior",
      cancellationTermsConfirmed: true,
      customerName: "Alex Rivera",
      timezone: "UTC",
    });

    assert.equal(res.templateVersion, CANCELLATION_TEMPLATE_VERSION);
    assert.ok(res.content.includes("Acme Cloud"));
    assert.ok(!res.content.includes("ACCT-99999"));
    assert.ok(res.content.includes("has NOT been canceled yet"));
    assert.ok(res.content.includes("remains ACTIVE"));
    assert.ok(res.content.includes("Alex Rivera"));
  });
});

describe("draft approval state machine", () => {
  it("allows editing, rejecting, approving, and exporting valid paths", () => {
    assert.equal(canTransitionDraftStatus("DRAFTED", "PENDING_REVIEW"), true);
    assert.equal(canTransitionDraftStatus("PENDING_REVIEW", "EDITED"), true);
    assert.equal(canTransitionDraftStatus("EDITED", "APPROVED_FOR_EXPORT"), true);
    assert.equal(canTransitionDraftStatus("PENDING_REVIEW", "REJECTED"), true);
    assert.equal(
      canTransitionDraftStatus("APPROVED_FOR_EXPORT", "EXPORTED"),
      true,
    );
    assert.equal(canTransitionDraftStatus("EXPORTED", "EDITED"), true);
  });

  it("blocks invalid state transitions and unapproved exports", () => {
    assert.equal(canTransitionDraftStatus("DRAFTED", "EXPORTED"), false);
    assert.equal(canTransitionDraftStatus("PENDING_REVIEW", "EXPORTED"), false);
    assert.equal(
      canTransitionDraftStatus("REJECTED", "APPROVED_FOR_EXPORT"),
      false,
    );
    assert.equal(
      canTransitionDraftStatus("EXPORTED", "APPROVED_FOR_EXPORT"),
      false,
    );
    assert.equal(canTransitionDraftStatus("PENDING_REVIEW", "PENDING_REVIEW"), false);
    assert.equal(canExportDraft("PENDING_REVIEW"), false);
    assert.equal(canExportDraft("EDITED"), false);
    assert.equal(canExportDraft("REJECTED"), false);
    assert.equal(canExportDraft("APPROVED_FOR_EXPORT"), true);
    assert.equal(canExportDraft("EXPORTED"), true);
  });
});

describe("PDF export", () => {
  it("generates a valid multi-page PDF byte stream", () => {
    const longContent = Array.from(
      { length: 70 },
      (_, i) => `Line ${i + 1}: Confirmed evidence detail for XTrack export.`,
    ).join("\n");
    const bytes = buildDraftPdfBytes({
      title: "Warranty Service Request",
      subject: "Warranty Service Request - Headphones",
      content: longContent,
      footerNote: "Exporting does not submit externally.",
    });
    const text = new TextDecoder().decode(bytes);
    assert.ok(text.startsWith("%PDF-1.4\n"));
    assert.ok(text.includes("/Type /Catalog"));
    assert.ok(text.includes("/Count 2"));
    assert.ok(text.trimEnd().endsWith("%%EOF"));
  });
});

describe("reminder deduplication", () => {
  it("produces stable unique reminder keys across repeated processing", () => {
    const item = {
      id: "prod-1",
      document_id: null,
      item_type: "product" as const,
      name: "Laptop",
      merchant: "TechCo",
      category: "Electronics",
      amount: 1200,
      currency: "USD",
      purchase_date: "2026-01-10",
      warranty_duration_months: 12,
      warranty_start_rule: "purchase_date",
      warranty_expiry_date: "2027-01-10",
      billing_cycle: null,
      next_renewal_date: null,
      field_provenance: {
        purchase_date: "USER_PROVIDED",
        warranty_duration_months: "USER_PROVIDED",
        warranty_start_rule: "USER_PROVIDED",
      },
      status: "active",
    };

    const sub = {
      id: "sub-1",
      document_id: null,
      item_type: "subscription" as const,
      name: "Music Plus",
      merchant: "StreamCo",
      category: "Media",
      amount: 10,
      currency: "USD",
      purchase_date: null,
      warranty_duration_months: null,
      warranty_start_rule: null,
      warranty_expiry_date: null,
      billing_cycle: "monthly",
      last_billing_date: "2026-12-03",
      next_renewal_date: "2027-01-03",
      field_provenance: {
        billing_cycle: "USER_PROVIDED",
        last_billing_date: "USER_PROVIDED",
        next_renewal_date: "USER_PROVIDED",
      },
      status: "active",
    };

    const asOfDate = "2026-12-27";
    const evaluations = {
      "prod-1": evaluateVaultItem({ item, evidenceRows: [], asOfDate }),
      "sub-1": evaluateVaultItem({ item: sub, evidenceRows: [], asOfDate }),
    };
    const deadlines = [
      {
        id: "dl-1",
        vault_item_id: "sub-1",
        deadline_type: "cancellation_deadline",
        due_at: "2027-01-01T00:00:00.000Z",
        status: "upcoming",
        title: "Cancel Music Plus",
      },
    ];

    const run1 = buildReminderCandidates({
      items: [item, sub],
      evaluations,
      deadlines,
      asOfDate,
    });
    const run2 = buildReminderCandidates({
      items: [item, sub],
      evaluations,
      deadlines,
      asOfDate,
    });

    assert.equal(run1.length, 4);
    assert.deepEqual(
      run1.map((r) => r.reminderKey),
      run2.map((r) => r.reminderKey),
    );
    assert.equal(new Set(run1.map((r) => r.reminderKey)).size, 4);
    assert.ok(run1.some((r) => r.reminderType === "warranty_expiry_approaching"));
    assert.ok(
      run1.some((r) => r.reminderType === "subscription_renewal_approaching"),
    );
    assert.ok(
      run1.some((r) => r.reminderType === "cancellation_action_required"),
    );
    assert.ok(run1.some((r) => r.reminderType === "missing_document_information"));
  });
});

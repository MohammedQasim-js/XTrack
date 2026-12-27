/**
 * Versioned deterministic draft templates for XTrack.
 *
 * Rules:
 * - Populate ONLY confirmed facts (VERIFIED or explicitly confirmed USER_PROVIDED).
 * - NEVER invent serial numbers, warranty terms, contact details, support
 *   addresses, account IDs, or claim eligibility.
 * - Any missing or unconfirmed fact uses a visible placeholder and is listed
 *   in `missingFields` so the user is warned before approving/exporting.
 */

import { formatDateForDisplay, MONTH_END_POLICY } from "../rules/dates";
import { COVERAGE_DISTINCTION_NOTE } from "../rules/warranty";

export const CLAIM_TEMPLATE_VERSION = "warranty-claim-v1";
export const CANCELLATION_TEMPLATE_VERSION = "cancellation-request-v1";

export interface GeneratedDraftResult {
  templateVersion: string;
  subject: string;
  content: string;
  missingFields: string[];
  usedFacts: string[];
}

export interface WarrantyClaimTemplateInput {
  productName: string;
  merchant: string | null;
  merchantConfirmed: boolean;
  purchaseDate: string | null;
  purchaseDateConfirmed: boolean;
  warrantyDurationMonths: number | null;
  warrantyDurationConfirmed: boolean;
  warrantyStartRule: string | null;
  warrantyStartRuleConfirmed: boolean;
  warrantyExpiryDate: string | null;
  warrantyPeriodStatus: "within_period" | "expired" | "unknown";
  coverageWording: string | null;
  coverageWordingConfirmed: boolean;
  issueDescription: string;
  customerName: string | null;
  timezone: string;
  supportingDocumentNames: string[];
}

export function buildWarrantyClaimTemplate(
  input: WarrantyClaimTemplateInput,
): GeneratedDraftResult {
  const missingFields: string[] = [];
  const usedFacts: string[] = [];

  const productLabel = input.productName.trim() || "[Product Name — NOT CONFIRMED]";
  usedFacts.push(`Product: ${productLabel}`);

  let merchantText = "[Merchant — NOT CONFIRMED]";
  if (input.merchant && input.merchantConfirmed) {
    merchantText = input.merchant.trim();
    usedFacts.push(`Merchant: ${merchantText}`);
  } else {
    missingFields.push("merchant");
  }

  let purchaseDateText = "[Purchase Date — NOT CONFIRMED]";
  if (input.purchaseDate && input.purchaseDateConfirmed) {
    purchaseDateText = formatDateForDisplay(input.purchaseDate, input.timezone);
    usedFacts.push(`Purchase date: ${purchaseDateText}`);
  } else {
    missingFields.push("purchase_date");
  }

  const coverageLines: string[] = [];
  if (
    input.warrantyDurationMonths !== null &&
    input.warrantyDurationConfirmed
  ) {
    const line = `Stated duration: ${input.warrantyDurationMonths} calendar month(s)`;
    coverageLines.push(`- ${line}`);
    usedFacts.push(line);
  } else {
    missingFields.push("warranty_duration_months");
    coverageLines.push("- [Warranty Duration — NOT CONFIRMED]");
  }

  if (input.warrantyStartRule && input.warrantyStartRuleConfirmed) {
    const line = `Start rule: ${input.warrantyStartRule}`;
    coverageLines.push(`- ${line}`);
    usedFacts.push(line);
  } else {
    missingFields.push("warranty_start_rule");
    coverageLines.push("- [Warranty Start Rule — NOT CONFIRMED]");
  }

  if (input.warrantyExpiryDate && input.warrantyPeriodStatus !== "unknown") {
    const exp = formatDateForDisplay(input.warrantyExpiryDate, input.timezone);
    const line = `Calculated period end: ${exp} (status: ${input.warrantyPeriodStatus})`;
    coverageLines.push(`- ${line}`);
    usedFacts.push(line);
  }

  if (input.coverageWording && input.coverageWordingConfirmed) {
    const line = `Policy wording: ${input.coverageWording.trim()}`;
    coverageLines.push(`- ${line}`);
    usedFacts.push(line);
  } else {
    missingFields.push("warranty_coverage_summary");
  }

  const customerText = input.customerName?.trim()
    ? input.customerName.trim()
    : "[Your Full Name]";
  if (input.customerName?.trim()) {
    usedFacts.push(`Customer name: ${customerText}`);
  } else {
    missingFields.push("customer_name");
  }

  const docsSection =
    input.supportingDocumentNames.length > 0
      ? [
          ``,
          `Supporting documents referenced:`,
          ...input.supportingDocumentNames.map((name) => `- ${name}`),
        ]
      : [
          ``,
          `Supporting documents referenced:`,
          `- [Attach purchase receipt / warranty card before sending]`,
        ];

  const subject = `Warranty Service Request - ${productLabel}`;
  const content = [
    `Subject: ${subject}`,
    ``,
    `Dear Support Team,`,
    ``,
    `I purchased ${productLabel} on ${purchaseDateText} from ${merchantText}.`,
    ``,
    `I am experiencing the following issue:`,
    ``,
    `${input.issueDescription.trim() || "[Describe the issue clearly]"}`,
    ``,
    `Based on the warranty information available in my uploaded documents, the product has the following stated coverage:`,
    ``,
    ...coverageLines,
    ...docsSection,
    ``,
    `Please let me know the procedure for inspection, repair or replacement.`,
    ``,
    `Thank you,`,
    `${customerText}`,
    ``,
    `---`,
    `Template: ${CLAIM_TEMPLATE_VERSION}`,
    `Notice: ${COVERAGE_DISTINCTION_NOTE}`,
    `This draft has NOT been submitted externally. Verify any placeholders before sending.`,
  ].join("\n");

  return {
    templateVersion: CLAIM_TEMPLATE_VERSION,
    subject,
    content,
    missingFields: Array.from(new Set(missingFields)),
    usedFacts,
  };
}

export interface CancellationTemplateInput {
  subscriptionName: string;
  provider: string | null;
  providerConfirmed: boolean;
  accountIdentifier?: string | null;
  accountIdentifierConfirmed?: boolean;
  renewalDate: string | null;
  renewalDateConfirmed: boolean;
  billingCycle: string | null;
  billingCycleConfirmed: boolean;
  billingAmount: string | null;
  billingAmountConfirmed: boolean;
  cancellationTerms: string | null;
  cancellationTermsConfirmed: boolean;
  customerName: string | null;
  reason?: string | null;
  timezone: string;
}

export function buildCancellationTemplate(
  input: CancellationTemplateInput,
): GeneratedDraftResult {
  const missingFields: string[] = [];
  const usedFacts: string[] = [];

  const subLabel =
    input.subscriptionName.trim() || "[Subscription Name — NOT CONFIRMED]";
  usedFacts.push(`Subscription: ${subLabel}`);

  let providerText = "[Provider Name — NOT CONFIRMED]";
  if (input.provider && input.providerConfirmed) {
    providerText = input.provider.trim();
    usedFacts.push(`Provider: ${providerText}`);
  } else {
    missingFields.push("merchant");
  }

  let renewalText = "[Next Renewal Date — NOT CONFIRMED]";
  if (input.renewalDate && input.renewalDateConfirmed) {
    renewalText = formatDateForDisplay(input.renewalDate, input.timezone);
    usedFacts.push(`Next renewal date: ${renewalText}`);
  } else {
    missingFields.push("next_renewal_date");
  }

  const detailLines: string[] = [
    `- Subscription: ${subLabel}`,
    `- Provider: ${providerText}`,
  ];

  // Account identifier included ONLY when explicitly user-supplied and confirmed.
  if (input.accountIdentifier?.trim() && input.accountIdentifierConfirmed) {
    const id = input.accountIdentifier.trim();
    detailLines.push(`- Account identifier: ${id}`);
    usedFacts.push(`Account identifier: ${id}`);
  }

  if (input.billingCycle && input.billingCycleConfirmed) {
    detailLines.push(`- Billing cycle: ${input.billingCycle}`);
    usedFacts.push(`Billing cycle: ${input.billingCycle}`);
  } else {
    missingFields.push("billing_cycle");
    detailLines.push(`- Billing cycle: [NOT CONFIRMED]`);
  }

  if (input.billingAmount && input.billingAmountConfirmed) {
    detailLines.push(`- Billing amount: ${input.billingAmount}`);
    usedFacts.push(`Billing amount: ${input.billingAmount}`);
  }

  detailLines.push(`- Next renewal date: ${renewalText}`);

  if (input.cancellationTerms && input.cancellationTermsConfirmed) {
    detailLines.push(`- Noted cancellation terms: ${input.cancellationTerms}`);
    usedFacts.push(`Cancellation terms: ${input.cancellationTerms}`);
  }

  const customerText = input.customerName?.trim()
    ? input.customerName.trim()
    : "[Your Full Name]";
  if (input.customerName?.trim()) {
    usedFacts.push(`Customer name: ${customerText}`);
  } else {
    missingFields.push("customer_name");
  }

  const subject = `Subscription Cancellation Request - ${subLabel}`;
  const content = [
    `Subject: ${subject}`,
    ``,
    `Dear ${providerText === "[Provider Name — NOT CONFIRMED]" ? "Billing Support Team" : `${providerText} Billing Team`},`,
    ``,
    `Please accept this message as my formal request to cancel my subscription before the upcoming renewal date (${renewalText}).`,
    ``,
    `Subscription details:`,
    ...detailLines,
    ...(input.reason?.trim() ? [``, `Reason: ${input.reason.trim()}`] : []),
    ``,
    `Please reply with written confirmation once this cancellation has been processed and confirm that no further recurring charges will be billed.`,
    ``,
    `Thank you,`,
    `${customerText}`,
    ``,
    `---`,
    `Template: ${CANCELLATION_TEMPLATE_VERSION}`,
    `Notice: This subscription has NOT been canceled yet and remains ACTIVE in XTrack until you confirm cancellation with the provider.`,
    `Month-end policy: ${MONTH_END_POLICY}`,
    `This draft has NOT been sent externally.`,
  ].join("\n");

  return {
    templateVersion: CANCELLATION_TEMPLATE_VERSION,
    subject,
    content,
    missingFields: Array.from(new Set(missingFields)),
    usedFacts,
  };
}

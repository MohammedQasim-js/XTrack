import type { CandidateFieldName } from "@/lib/validation/documents";

export type FieldGroupKey = "purchase" | "warranty" | "subscription";

export interface CandidateFieldDefinition {
  name: CandidateFieldName;
  label: string;
  group: FieldGroupKey;
  placeholder: string;
  description: string;
}

export const FIELD_GROUP_LABELS: Record<FieldGroupKey, string> = {
  purchase: "Purchase & product details",
  warranty: "Warranty wording",
  subscription: "Subscription & billing",
};

export const CANDIDATE_FIELD_DEFS: CandidateFieldDefinition[] = [
  {
    name: "merchant",
    label: "Merchant",
    group: "purchase",
    placeholder: "Seller or store name",
    description: "Store or merchant shown on the receipt or invoice.",
  },
  {
    name: "product_name",
    label: "Product name",
    group: "purchase",
    placeholder: "Item or model name",
    description: "Product or service description purchased.",
  },
  {
    name: "invoice_number",
    label: "Invoice number",
    group: "purchase",
    placeholder: "INV-0001",
    description: "Invoice, receipt, or order reference number.",
  },
  {
    name: "purchase_date",
    label: "Purchase date (raw)",
    group: "purchase",
    placeholder: "As written on document",
    description: "Raw purchase or invoice date before normalization.",
  },
  {
    name: "amount",
    label: "Amount (raw)",
    group: "purchase",
    placeholder: "0.00",
    description: "Total amount paid as shown on the document.",
  },
  {
    name: "currency",
    label: "Currency (raw)",
    group: "purchase",
    placeholder: "USD, EUR, GBP…",
    description: "Currency code or symbol appearing alongside the amount.",
  },
  {
    name: "warranty_duration",
    label: "Warranty duration wording",
    group: "warranty",
    placeholder: "e.g. 12 months limited warranty",
    description: "Exact warranty period wording extracted from the document.",
  },
  {
    name: "warranty_coverage",
    label: "Warranty coverage wording",
    group: "warranty",
    placeholder: "What is covered or excluded",
    description: "Coverage scope wording stated on the card or policy.",
  },
  {
    name: "warranty_start_condition",
    label: "Warranty start condition",
    group: "warranty",
    placeholder: "e.g. from date of purchase",
    description: "Trigger defining when warranty coverage begins.",
  },
  {
    name: "subscription_provider",
    label: "Subscription provider",
    group: "subscription",
    placeholder: "Service provider name",
    description: "Company billing the recurring subscription.",
  },
  {
    name: "billing_amount",
    label: "Billing amount",
    group: "subscription",
    placeholder: "e.g. $8.99",
    description: "Recurring subscription fee stated on the notice.",
  },
  {
    name: "billing_interval",
    label: "Billing interval wording",
    group: "subscription",
    placeholder: "e.g. per month, annually",
    description: "Billing frequency wording from the notice.",
  },
  {
    name: "next_renewal_date",
    label: "Next renewal date (raw)",
    group: "subscription",
    placeholder: "As written on notice",
    description: "Upcoming renewal or billing date before normalization.",
  },
  {
    name: "cancellation_terms",
    label: "Cancellation terms wording",
    group: "subscription",
    placeholder: "e.g. cancel 7 days before renewal",
    description: "Notice window or cancellation wording from the document.",
  },
];

export const CANDIDATE_FIELD_DEF_MAP = new Map<
  CandidateFieldName,
  CandidateFieldDefinition
>(CANDIDATE_FIELD_DEFS.map((def) => [def.name, def]));

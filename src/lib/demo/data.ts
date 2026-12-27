/**
 * DEMO DATA LAYER
 *
 * Every record in this file is sample data for the interface preview.
 * Nothing here is read from a database, an upload, an inbox, or an agent run.
 * Nothing here is saved to a user account. Pages that render these records
 * must show the "Demo data" notice so sample information is never mistaken for
 * saved user records.
 *
 * Dates stay coherent with the public landing page: the sample "today" is
 * 26 Dec 2026. The headphones were bought on 12 Jan 2026 with a 12-month
 * warranty that ends 12 Jan 2027. The 2 TB cloud backup renews on 01 Jan 2027.
 * The espresso machine receipt is missing.
 */
import type { StatusTone } from "@/types";

export const DEMO_TODAY = "2026-12-26";
export const DEMO_NOTICE =
  "Sample records for the interface preview. Nothing here is a saved user record.";

export const demoUser = {
  name: "Alex Rivera",
  email: "alex.rivera@example.com",
  initials: "AR",
  plan: "Preview workspace",
  memberSince: "12 Jan 2026",
  currency: "USD",
  timezone: "Europe/London",
} as const;

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

export type WarrantyStatus = "active" | "expiring" | "expired" | "unconfirmed";
export type EvidenceStatus = "complete" | "partial" | "missing";
export type SubscriptionStatus = "active" | "canceled";
export type BillingCycle = "monthly" | "yearly";

export type ProductIconKey =
  | "headphones"
  | "coffee"
  | "watch"
  | "robot"
  | "grinder"
  | "stand"
  | "lamp"
  | "keyboard";

export type SubscriptionIconKey =
  | "cloud"
  | "music"
  | "image"
  | "dumbbell"
  | "pen"
  | "newspaper";

export interface DemoProduct {
  id: string;
  kind: "product";
  name: string;
  merchant: string;
  category: string;
  icon: ProductIconKey;
  purchaseDate: string | null;
  amount: number | null;
  currency: "USD";
  warrantyMonths: number | null;
  warrantyEnd: string | null;
  warrantyStatus: WarrantyStatus;
  warrantyNote: string;
  evidenceStatus: EvidenceStatus;
  evidenceNote: string;
  documentIds: string[];
  note?: string;
}

export interface DemoSubscription {
  id: string;
  kind: "subscription";
  name: string;
  provider: string;
  icon: SubscriptionIconKey;
  amount: number;
  currency: "USD";
  cycle: BillingCycle;
  nextRenewal: string | null;
  cancellationDeadline: string | null;
  status: SubscriptionStatus;
  accessEnds?: string;
  evidenceStatus: EvidenceStatus;
  evidenceNote: string;
  documentIds: string[];
  note?: string;
}

export type DocumentType =
  | "receipt"
  | "warranty"
  | "renewal-notice"
  | "invoice"
  | "cancellation-notice"
  | "other";

export type DocumentStatus =
  | "processed"
  | "needs-review"
  | "processing"
  | "failed";

export interface DemoDocument {
  id: string;
  name: string;
  type: DocumentType;
  size: string;
  addedAt: string;
  status: DocumentStatus;
  linkedAssetId: string | null;
  note?: string;
}

export type DraftType = "warranty-claim" | "cancellation";
export type DraftStatus = "pending-review" | "approved" | "exported";

export interface DemoDraftSection {
  heading: string;
  body: string;
}

export interface DemoDraft {
  id: string;
  type: DraftType;
  title: string;
  assetId: string;
  recipient: string;
  status: DraftStatus;
  updatedAt: string;
  approvedAt?: string;
  exportedAt?: string;
  statusNote: string;
  evidenceIds: string[];
  sections: DemoDraftSection[];
}

export type TimelineKind = "warranty" | "renewal" | "cancellation" | "action";

export interface DemoTimelineEvent {
  id: string;
  kind: TimelineKind;
  date: string;
  title: string;
  detail: string;
  href: string;
  evidence: string;
  assetId?: string;
}

export type ActivityKind =
  | "upload"
  | "document"
  | "confirmation"
  | "agent"
  | "draft";

export interface DemoActivityItem {
  id: string;
  kind: ActivityKind;
  date: string;
  time: string;
  title: string;
  description: string;
  href: string;
}

export type AttentionKind = "missing-document" | "conflict" | "deadline";

export interface DemoAttentionItem {
  id: string;
  kind: AttentionKind;
  title: string;
  description: string;
  meta: string;
  cta: string;
  href: string;
}

export interface DemoPreference {
  id: string;
  label: string;
  description: string;
  value: string;
}

/* -------------------------------------------------------------------------- */
/* Products                                                                   */
/* -------------------------------------------------------------------------- */

export const demoProducts: DemoProduct[] = [
  {
    id: "wireless-headphones",
    kind: "product",
    name: "Wireless Headphones",
    merchant: "Northline Electronics",
    category: "Audio",
    icon: "headphones",
    purchaseDate: "2026-01-12",
    amount: 249,
    currency: "USD",
    warrantyMonths: 12,
    warrantyEnd: "2027-01-12",
    warrantyStatus: "expiring",
    warrantyNote:
      "12-month limited warranty confirmed from the receipt and warranty card.",
    evidenceStatus: "complete",
    evidenceNote: "Receipt and warranty card on file.",
    documentIds: ["doc-receipt-headphones", "doc-warranty-headphones"],
  },
  {
    id: "espresso-machine",
    kind: "product",
    name: "Espresso Machine",
    merchant: "Crema & Co.",
    category: "Kitchen",
    icon: "coffee",
    purchaseDate: null,
    amount: null,
    currency: "USD",
    warrantyMonths: null,
    warrantyEnd: null,
    warrantyStatus: "unconfirmed",
    warrantyNote:
      "Purchase date and warranty terms are not confirmed without the receipt.",
    evidenceStatus: "missing",
    evidenceNote: "No receipt on file.",
    documentIds: [],
    note: "Recorded by you. Add a receipt to confirm the purchase date and warranty terms.",
  },
  {
    id: "running-watch",
    kind: "product",
    name: "Forerunner Running Watch",
    merchant: "Summit Sports",
    category: "Wearables",
    icon: "watch",
    purchaseDate: "2026-03-03",
    amount: 329,
    currency: "USD",
    warrantyMonths: 24,
    warrantyEnd: "2028-03-03",
    warrantyStatus: "active",
    warrantyNote: "24-month warranty confirmed from the receipt and warranty card.",
    evidenceStatus: "complete",
    evidenceNote: "Receipt and warranty card on file.",
    documentIds: ["doc-receipt-watch", "doc-warranty-watch"],
  },
  {
    id: "robot-vacuum",
    kind: "product",
    name: "Robot Vacuum",
    merchant: "HomeTech Direct",
    category: "Home",
    icon: "robot",
    purchaseDate: "2026-09-22",
    amount: 399,
    currency: "USD",
    warrantyMonths: 12,
    warrantyEnd: "2027-09-22",
    warrantyStatus: "active",
    warrantyNote: "12-month warranty confirmed from the invoice and warranty card.",
    evidenceStatus: "complete",
    evidenceNote: "Invoice and warranty card on file.",
    documentIds: ["doc-invoice-vacuum", "doc-warranty-vacuum"],
  },
  {
    id: "coffee-grinder",
    kind: "product",
    name: "Burr Coffee Grinder",
    merchant: "Crema & Co.",
    category: "Kitchen",
    icon: "grinder",
    purchaseDate: "2025-11-05",
    amount: 129,
    currency: "USD",
    warrantyMonths: 12,
    warrantyEnd: "2026-11-05",
    warrantyStatus: "expired",
    warrantyNote: "12-month warranty ended on 05 Nov 2026.",
    evidenceStatus: "complete",
    evidenceNote: "Receipt on file.",
    documentIds: ["doc-receipt-grinder"],
  },
  {
    id: "laptop-stand",
    kind: "product",
    name: "Laptop Stand",
    merchant: "Deskform",
    category: "Desk",
    icon: "stand",
    purchaseDate: "2026-06-18",
    amount: 89,
    currency: "USD",
    warrantyMonths: null,
    warrantyEnd: null,
    warrantyStatus: "unconfirmed",
    warrantyNote: "The receipt does not state warranty terms.",
    evidenceStatus: "partial",
    evidenceNote: "Receipt on file. Merchant name needs review.",
    documentIds: ["doc-receipt-stand"],
    note: "The receipt was read with low confidence for the merchant name.",
  },
  {
    id: "desk-lamp",
    kind: "product",
    name: "Desk Lamp",
    merchant: "Lumen Studio",
    category: "Desk",
    icon: "lamp",
    purchaseDate: "2026-02-14",
    amount: 74.5,
    currency: "USD",
    warrantyMonths: 24,
    warrantyEnd: "2028-02-14",
    warrantyStatus: "active",
    warrantyNote: "24-month warranty confirmed from the receipt.",
    evidenceStatus: "complete",
    evidenceNote: "Receipt on file.",
    documentIds: ["doc-receipt-lamp"],
  },
  {
    id: "mechanical-keyboard",
    kind: "product",
    name: "Mechanical Keyboard",
    merchant: "Keyforge",
    category: "Desk",
    icon: "keyboard",
    purchaseDate: "2026-11-08",
    amount: 159,
    currency: "USD",
    warrantyMonths: 24,
    warrantyEnd: "2028-11-08",
    warrantyStatus: "active",
    warrantyNote: "24-month warranty confirmed from the receipt.",
    evidenceStatus: "complete",
    evidenceNote: "Receipt on file. Warranty document is processing.",
    documentIds: ["doc-receipt-keyboard", "doc-warranty-keyboard"],
  },
];

/* -------------------------------------------------------------------------- */
/* Subscriptions                                                              */
/* -------------------------------------------------------------------------- */

export const demoSubscriptions: DemoSubscription[] = [
  {
    id: "cloud-backup",
    kind: "subscription",
    name: "Cloud Backup · 2 TB",
    provider: "Nimbus Cloud",
    icon: "cloud",
    amount: 8.99,
    currency: "USD",
    cycle: "monthly",
    nextRenewal: "2027-01-01",
    cancellationDeadline: "2026-12-29",
    status: "active",
    evidenceStatus: "partial",
    evidenceNote:
      "Renewal notice shows $8.99/month. A linked card statement shows $9.99/month.",
    documentIds: ["doc-notice-cloud"],
    note: "Confirm which billing amount is current before you act on this renewal.",
  },
  {
    id: "music-family",
    kind: "subscription",
    name: "Music Family Plan",
    provider: "Waveform Music",
    icon: "music",
    amount: 16.99,
    currency: "USD",
    cycle: "monthly",
    nextRenewal: "2027-01-04",
    cancellationDeadline: "2027-01-01",
    status: "active",
    evidenceStatus: "complete",
    evidenceNote: "Billing notice on file.",
    documentIds: ["doc-notice-music"],
  },
  {
    id: "photo-storage",
    kind: "subscription",
    name: "Photo Storage 100 GB",
    provider: "Lumen Drive",
    icon: "image",
    amount: 2.99,
    currency: "USD",
    cycle: "monthly",
    nextRenewal: "2027-01-09",
    cancellationDeadline: "2027-01-06",
    status: "active",
    evidenceStatus: "complete",
    evidenceNote: "Billing notice on file.",
    documentIds: ["doc-notice-photo"],
  },
  {
    id: "fitness-club",
    kind: "subscription",
    name: "Fitness Club Membership",
    provider: "Pulse Gym",
    icon: "dumbbell",
    amount: 39,
    currency: "USD",
    cycle: "monthly",
    nextRenewal: "2027-01-15",
    cancellationDeadline: "2027-01-10",
    status: "active",
    evidenceStatus: "complete",
    evidenceNote: "Membership terms and billing notice on file.",
    documentIds: ["doc-notice-fitness"],
  },
  {
    id: "design-tools",
    kind: "subscription",
    name: "Design Tools Pro",
    provider: "Formwork",
    icon: "pen",
    amount: 120,
    currency: "USD",
    cycle: "yearly",
    nextRenewal: "2027-02-20",
    cancellationDeadline: "2027-02-13",
    status: "active",
    evidenceStatus: "complete",
    evidenceNote: "Annual invoice on file.",
    documentIds: ["doc-invoice-design"],
  },
  {
    id: "news-reader",
    kind: "subscription",
    name: "News Reader",
    provider: "The Daily Brief",
    icon: "newspaper",
    amount: 5,
    currency: "USD",
    cycle: "monthly",
    nextRenewal: null,
    cancellationDeadline: null,
    status: "canceled",
    accessEnds: "2027-01-09",
    evidenceStatus: "complete",
    evidenceNote: "Cancellation notice on file.",
    documentIds: ["doc-notice-news"],
    note: "Cancellation request exported 15 Dec 2026. Access ends 09 Jan 2027.",
  },
];

/* -------------------------------------------------------------------------- */
/* Documents                                                                  */
/* -------------------------------------------------------------------------- */

export const demoDocuments: DemoDocument[] = [
  {
    id: "doc-receipt-headphones",
    name: "receipt.pdf",
    type: "receipt",
    size: "248 KB",
    addedAt: "2026-01-12",
    status: "processed",
    linkedAssetId: "wireless-headphones",
    note: "Northline Electronics · 12 Jan 2026 · $249.00.",
  },
  {
    id: "doc-warranty-headphones",
    name: "warranty-card.pdf",
    type: "warranty",
    size: "412 KB",
    addedAt: "2026-01-12",
    status: "processed",
    linkedAssetId: "wireless-headphones",
    note: "12-month limited warranty from the purchase date.",
  },
  {
    id: "doc-receipt-watch",
    name: "summit-sports-receipt.pdf",
    type: "receipt",
    size: "302 KB",
    addedAt: "2026-03-03",
    status: "processed",
    linkedAssetId: "running-watch",
    note: "Summit Sports · 03 Mar 2026 · $329.00.",
  },
  {
    id: "doc-warranty-watch",
    name: "forerunner-warranty.pdf",
    type: "warranty",
    size: "268 KB",
    addedAt: "2026-03-03",
    status: "processed",
    linkedAssetId: "running-watch",
    note: "24-month warranty from the purchase date.",
  },
  {
    id: "doc-invoice-vacuum",
    name: "hometech-invoice.pdf",
    type: "invoice",
    size: "356 KB",
    addedAt: "2026-09-22",
    status: "processed",
    linkedAssetId: "robot-vacuum",
    note: "HomeTech Direct · 22 Sep 2026 · $399.00.",
  },
  {
    id: "doc-warranty-vacuum",
    name: "vacuum-warranty.pdf",
    type: "warranty",
    size: "190 KB",
    addedAt: "2026-09-23",
    status: "processed",
    linkedAssetId: "robot-vacuum",
    note: "12-month warranty from the purchase date.",
  },
  {
    id: "doc-receipt-grinder",
    name: "crema-receipt-grinder.pdf",
    type: "receipt",
    size: "221 KB",
    addedAt: "2025-11-05",
    status: "processed",
    linkedAssetId: "coffee-grinder",
    note: "Crema & Co. · 05 Nov 2025 · $129.00.",
  },
  {
    id: "doc-receipt-stand",
    name: "deskform-order.pdf",
    type: "receipt",
    size: "286 KB",
    addedAt: "2026-06-18",
    status: "needs-review",
    linkedAssetId: "laptop-stand",
    note: "Merchant name was read with low confidence. Confirm it reads Deskform.",
  },
  {
    id: "doc-receipt-lamp",
    name: "lumen-receipt.pdf",
    type: "receipt",
    size: "176 KB",
    addedAt: "2026-02-14",
    status: "processed",
    linkedAssetId: "desk-lamp",
    note: "Lumen Studio · 14 Feb 2026 · $74.50.",
  },
  {
    id: "doc-receipt-keyboard",
    name: "keyforge-receipt.pdf",
    type: "receipt",
    size: "198 KB",
    addedAt: "2026-11-08",
    status: "processed",
    linkedAssetId: "mechanical-keyboard",
    note: "Keyforge · 08 Nov 2026 · $159.00.",
  },
  {
    id: "doc-warranty-keyboard",
    name: "keyforge-warranty.pdf",
    type: "warranty",
    size: "204 KB",
    addedAt: "2026-12-26",
    status: "processing",
    linkedAssetId: "mechanical-keyboard",
    note: "Warranty terms are being extracted. This preview does not advance.",
  },
  {
    id: "doc-notice-cloud",
    name: "nimbus-renewal-notice.pdf",
    type: "renewal-notice",
    size: "144 KB",
    addedAt: "2026-12-24",
    status: "processed",
    linkedAssetId: "cloud-backup",
    note: "Renews 01 Jan 2027 · $8.99/month.",
  },
  {
    id: "doc-notice-music",
    name: "waveform-billing-notice.pdf",
    type: "renewal-notice",
    size: "132 KB",
    addedAt: "2026-12-12",
    status: "processed",
    linkedAssetId: "music-family",
    note: "Renews 04 Jan 2027 · $16.99/month.",
  },
  {
    id: "doc-notice-photo",
    name: "lumendrive-billing-notice.pdf",
    type: "renewal-notice",
    size: "118 KB",
    addedAt: "2026-12-10",
    status: "processed",
    linkedAssetId: "photo-storage",
    note: "Renews 09 Jan 2027 · $2.99/month.",
  },
  {
    id: "doc-notice-fitness",
    name: "pulse-gym-membership.pdf",
    type: "renewal-notice",
    size: "208 KB",
    addedAt: "2026-12-01",
    status: "processed",
    linkedAssetId: "fitness-club",
    note: "Renews 15 Jan 2027 · $39.00/month · 5 days' notice.",
  },
  {
    id: "doc-invoice-design",
    name: "formwork-invoice-2026.pdf",
    type: "invoice",
    size: "156 KB",
    addedAt: "2026-02-20",
    status: "processed",
    linkedAssetId: "design-tools",
    note: "Annual plan · $120.00/year · renews 20 Feb 2027.",
  },
  {
    id: "doc-notice-news",
    name: "daily-brief-cancellation.pdf",
    type: "cancellation-notice",
    size: "98 KB",
    addedAt: "2026-12-15",
    status: "processed",
    linkedAssetId: "news-reader",
    note: "Confirms access ends 09 Jan 2027.",
  },
  {
    id: "doc-scan-failed",
    name: "warranty-scan.pdf",
    type: "warranty",
    size: "2.1 MB",
    addedAt: "2026-12-26",
    status: "failed",
    linkedAssetId: null,
    note: "This file is password protected. Remove the password and upload it again.",
  },
];

/* -------------------------------------------------------------------------- */
/* Timeline events                                                            */
/* -------------------------------------------------------------------------- */

export const demoTimelineEvents: DemoTimelineEvent[] = [
  {
    id: "evt-action-draft",
    kind: "action",
    date: "2026-12-26",
    title: "Review the warranty claim draft",
    detail:
      "A claim draft for Wireless Headphones is waiting for your review. It stays a draft until you approve export.",
    href: "/drafts",
    evidence: "Claim draft · Wireless Headphones",
  },
  {
    id: "evt-action-cloud-billing",
    kind: "action",
    date: "2026-12-28",
    title: "Confirm the Cloud Backup billing amount",
    detail:
      "The renewal notice shows $8.99/month and a card statement shows $9.99/month. Confirm the current amount before the cancellation deadline.",
    href: "/vault",
    evidence: "nimbus-renewal-notice.pdf · p.1",
    assetId: "cloud-backup",
  },
  {
    id: "evt-cancel-cloud",
    kind: "cancellation",
    date: "2026-12-29",
    title: "Cloud Backup cancellation deadline",
    detail:
      "Last day to cancel before the 01 Jan 2027 renewal under the notice terms.",
    href: "/drafts",
    evidence: "nimbus-renewal-notice.pdf · p.1",
    assetId: "cloud-backup",
  },
  {
    id: "evt-action-stand",
    kind: "action",
    date: "2026-12-30",
    title: "Review the Deskform receipt",
    detail:
      "The merchant name on deskform-order.pdf was read with low confidence. Confirm the merchant to finish the record.",
    href: "/documents",
    evidence: "deskform-order.pdf",
    assetId: "laptop-stand",
  },
  {
    id: "evt-action-espresso",
    kind: "action",
    date: "2026-12-31",
    title: "Add the Espresso Machine receipt",
    detail:
      "Suggested date. The record stays unconfirmed until the receipt is on file.",
    href: "/documents",
    evidence: "No source document yet",
    assetId: "espresso-machine",
  },
  {
    id: "evt-renewal-cloud",
    kind: "renewal",
    date: "2027-01-01",
    title: "Cloud Backup · 2 TB renews",
    detail:
      "$8.99/month on the renewal notice. The billing amount needs confirmation before this date.",
    href: "/vault",
    evidence: "nimbus-renewal-notice.pdf · p.1",
    assetId: "cloud-backup",
  },
  {
    id: "evt-cancel-music",
    kind: "cancellation",
    date: "2027-01-01",
    title: "Music Family Plan cancellation deadline",
    detail: "Last day to cancel before the 04 Jan 2027 renewal.",
    href: "/drafts",
    evidence: "waveform-billing-notice.pdf · p.1",
    assetId: "music-family",
  },
  {
    id: "evt-renewal-music",
    kind: "renewal",
    date: "2027-01-04",
    title: "Music Family Plan renews",
    detail: "$16.99/month. The billing date comes from the billing notice.",
    href: "/vault",
    evidence: "waveform-billing-notice.pdf · p.1",
    assetId: "music-family",
  },
  {
    id: "evt-cancel-photo",
    kind: "cancellation",
    date: "2027-01-06",
    title: "Photo Storage cancellation deadline",
    detail: "Last day to cancel before the 09 Jan 2027 renewal.",
    href: "/drafts",
    evidence: "lumendrive-billing-notice.pdf · p.1",
    assetId: "photo-storage",
  },
  {
    id: "evt-renewal-photo",
    kind: "renewal",
    date: "2027-01-09",
    title: "Photo Storage 100 GB renews",
    detail: "$2.99/month. The billing date comes from the billing notice.",
    href: "/vault",
    evidence: "lumendrive-billing-notice.pdf · p.1",
    assetId: "photo-storage",
  },
  {
    id: "evt-cancel-fitness",
    kind: "cancellation",
    date: "2027-01-10",
    title: "Fitness Club cancellation deadline",
    detail:
      "Last day to give notice before the 15 Jan 2027 renewal. The membership asks for 5 days' notice.",
    href: "/drafts",
    evidence: "pulse-gym-membership.pdf · p.2",
    assetId: "fitness-club",
  },
  {
    id: "evt-warranty-headphones",
    kind: "warranty",
    date: "2027-01-12",
    title: "Wireless Headphones warranty ends",
    detail:
      "The confirmed 12-month limited warranty ends on this date. A claim draft is ready if you need it.",
    href: "/drafts",
    evidence: "receipt.pdf + warranty-card.pdf",
    assetId: "wireless-headphones",
  },
  {
    id: "evt-renewal-fitness",
    kind: "renewal",
    date: "2027-01-15",
    title: "Fitness Club Membership renews",
    detail: "$39.00/month. The billing date comes from the membership notice.",
    href: "/vault",
    evidence: "pulse-gym-membership.pdf · p.1",
    assetId: "fitness-club",
  },
  {
    id: "evt-cancel-design",
    kind: "cancellation",
    date: "2027-02-13",
    title: "Design Tools Pro cancellation deadline",
    detail:
      "Last day to cancel before the 20 Feb 2027 annual renewal. The plan asks for 7 days' notice.",
    href: "/drafts",
    evidence: "formwork-invoice-2026.pdf · p.1",
    assetId: "design-tools",
  },
  {
    id: "evt-renewal-design",
    kind: "renewal",
    date: "2027-02-20",
    title: "Design Tools Pro renews",
    detail: "$120.00/year. The renewal date comes from the annual invoice.",
    href: "/vault",
    evidence: "formwork-invoice-2026.pdf · p.1",
    assetId: "design-tools",
  },
  {
    id: "evt-warranty-vacuum",
    kind: "warranty",
    date: "2027-09-22",
    title: "Robot Vacuum warranty ends",
    detail: "The confirmed 12-month warranty ends on this date.",
    href: "/vault",
    evidence: "hometech-invoice.pdf + vacuum-warranty.pdf",
    assetId: "robot-vacuum",
  },
  {
    id: "evt-warranty-lamp",
    kind: "warranty",
    date: "2028-02-14",
    title: "Desk Lamp warranty ends",
    detail: "The confirmed 24-month warranty ends on this date.",
    href: "/vault",
    evidence: "lumen-receipt.pdf",
    assetId: "desk-lamp",
  },
  {
    id: "evt-warranty-watch",
    kind: "warranty",
    date: "2028-03-03",
    title: "Forerunner Running Watch warranty ends",
    detail: "The confirmed 24-month warranty ends on this date.",
    href: "/vault",
    evidence: "summit-sports-receipt.pdf + forerunner-warranty.pdf",
    assetId: "running-watch",
  },
  {
    id: "evt-warranty-keyboard",
    kind: "warranty",
    date: "2028-11-08",
    title: "Mechanical Keyboard warranty ends",
    detail: "The confirmed 24-month warranty ends on this date.",
    href: "/vault",
    evidence: "keyforge-receipt.pdf",
    assetId: "mechanical-keyboard",
  },
  {
    id: "evt-warranty-grinder",
    kind: "warranty",
    date: "2026-11-05",
    title: "Burr Coffee Grinder warranty ended",
    detail: "The 12-month warranty ended on 05 Nov 2026.",
    href: "/vault",
    evidence: "crema-receipt-grinder.pdf",
    assetId: "coffee-grinder",
  },
];

/* -------------------------------------------------------------------------- */
/* Attention, activity, drafts                                                */
/* -------------------------------------------------------------------------- */

export const demoAttentionItems: DemoAttentionItem[] = [
  {
    id: "att-missing-espresso",
    kind: "missing-document",
    title: "Espresso Machine receipt is missing",
    description:
      "The espresso machine is recorded, but its receipt is not on file. Purchase date and warranty terms stay unconfirmed until you add it.",
    meta: "Missing document",
    cta: "Add the receipt",
    href: "/documents",
  },
  {
    id: "att-conflict-cloud",
    kind: "conflict",
    title: "Cloud Backup billing amount conflicts",
    description:
      "The renewal notice shows $8.99/month. A linked card statement shows $9.99/month. Confirm which amount is current before the 01 Jan renewal.",
    meta: "Conflicting information",
    cta: "Review the record",
    href: "/vault",
  },
  {
    id: "att-deadline-cloud",
    kind: "deadline",
    title: "Cloud Backup cancellation deadline is in 3 days",
    description:
      "The 2 TB plan renews on 01 Jan 2027. The cancellation deadline is 29 Dec 2026.",
    meta: "Approaching deadline",
    cta: "Open the timeline",
    href: "/timeline",
  },
  {
    id: "att-deadline-headphones",
    kind: "deadline",
    title: "Wireless Headphones warranty ends in 17 days",
    description:
      "The confirmed 12-month warranty ends on 12 Jan 2027. A claim draft is ready if you need it.",
    meta: "Approaching deadline",
    cta: "Review the claim draft",
    href: "/drafts",
  },
];

export const demoActivity: DemoActivityItem[] = [
  {
    id: "act-claim-draft",
    kind: "agent",
    date: "2026-12-26",
    time: "10:05",
    title: "Agent workflow completed",
    description:
      "Claim draft prepared for Wireless Headphones from 2 evidence documents. Waiting for your review.",
    href: "/drafts",
  },
  {
    id: "act-upload-failed",
    kind: "upload",
    date: "2026-12-26",
    time: "09:42",
    title: "Document upload failed",
    description:
      "warranty-scan.pdf could not be read. The file is password protected.",
    href: "/documents",
  },
  {
    id: "act-nimbus-processed",
    kind: "document",
    date: "2026-12-24",
    time: "16:20",
    title: "Document processed",
    description:
      "nimbus-renewal-notice.pdf: renewal 01 Jan 2027, $8.99/month extracted.",
    href: "/documents",
  },
  {
    id: "act-confirm-warranty",
    kind: "confirmation",
    date: "2026-12-20",
    time: "11:08",
    title: "You confirmed a warranty period",
    description:
      "12-month limited warranty for Wireless Headphones, from the receipt and the warranty card.",
    href: "/vault",
  },
  {
    id: "act-news-exported",
    kind: "draft",
    date: "2026-12-15",
    time: "14:30",
    title: "Draft exported",
    description:
      "Cancellation request for News Reader was approved by you and exported. XTrack did not send it.",
    href: "/drafts",
  },
  {
    id: "act-music-processed",
    kind: "document",
    date: "2026-12-12",
    time: "08:15",
    title: "Document processed",
    description:
      "waveform-billing-notice.pdf linked to Music Family Plan. Renewal 04 Jan 2027, $16.99/month.",
    href: "/documents",
  },
];

export const demoDrafts: DemoDraft[] = [
  {
    id: "draft-claim-headphones",
    type: "warranty-claim",
    title: "Warranty claim · Wireless Headphones",
    assetId: "wireless-headphones",
    recipient: "Northline Electronics",
    status: "pending-review",
    updatedAt: "2026-12-26",
    statusNote: "Waiting for your review. Nothing has been sent.",
    evidenceIds: ["doc-receipt-headphones", "doc-warranty-headphones"],
    sections: [
      {
        heading: "What happened",
        body: "The left ear cup has no sound. The issue started on 24 Dec 2026 during normal use.",
      },
      {
        heading: "Purchase record",
        body: "Bought from Northline Electronics on 12 Jan 2026 for $249.00. Receipt on file.",
      },
      {
        heading: "Warranty period",
        body: "12-month limited warranty confirmed from the receipt and the warranty card. Ends 12 Jan 2027.",
      },
      {
        heading: "Requested resolution",
        body: "Repair or replacement under the confirmed warranty terms.",
      },
    ],
  },
  {
    id: "draft-claim-vacuum",
    type: "warranty-claim",
    title: "Warranty claim · Robot Vacuum",
    assetId: "robot-vacuum",
    recipient: "HomeTech Direct",
    status: "approved",
    updatedAt: "2026-12-23",
    approvedAt: "2026-12-23",
    statusNote:
      "Approved by you for export. Export is not available in this preview.",
    evidenceIds: ["doc-invoice-vacuum", "doc-warranty-vacuum"],
    sections: [
      {
        heading: "What happened",
        body: "The docking station no longer charges the robot. The fault appeared on 20 Dec 2026.",
      },
      {
        heading: "Purchase record",
        body: "Bought from HomeTech Direct on 22 Sep 2026 for $399.00. Invoice on file.",
      },
      {
        heading: "Warranty period",
        body: "12-month warranty confirmed from the invoice and the warranty card. Ends 22 Sep 2027.",
      },
      {
        heading: "Requested resolution",
        body: "Repair or replacement of the docking station under the confirmed warranty.",
      },
    ],
  },
  {
    id: "draft-cancel-news",
    type: "cancellation",
    title: "Cancellation request · News Reader",
    assetId: "news-reader",
    recipient: "The Daily Brief",
    status: "exported",
    updatedAt: "2026-12-15",
    approvedAt: "2026-12-15",
    exportedAt: "2026-12-15",
    statusNote:
      "Exported by you on 15 Dec 2026. XTrack did not send this request.",
    evidenceIds: ["doc-notice-news"],
    sections: [
      {
        heading: "Request",
        body: "Please cancel the News Reader subscription ($5.00/month) and confirm the end of access.",
      },
      {
        heading: "Account",
        body: "Provider: The Daily Brief. Plan: News Reader, monthly billing.",
      },
      {
        heading: "Effective date",
        body: "Access ends on 09 Jan 2027, as stated in the cancellation notice.",
      },
      {
        heading: "Delivery",
        body: "You sent this request yourself after export. XTrack did not contact the provider.",
      },
    ],
  },
  {
    id: "draft-cancel-fitness",
    type: "cancellation",
    title: "Cancellation request · Fitness Club Membership",
    assetId: "fitness-club",
    recipient: "Pulse Gym",
    status: "pending-review",
    updatedAt: "2026-12-23",
    statusNote:
      "Waiting for your review. The cancellation deadline is 10 Jan 2027.",
    evidenceIds: ["doc-notice-fitness"],
    sections: [
      {
        heading: "Request",
        body: "Please cancel the Fitness Club Membership ($39.00/month) before the next renewal on 15 Jan 2027.",
      },
      {
        heading: "Notice period",
        body: "The membership terms ask for 5 days' notice. The deadline is 10 Jan 2027.",
      },
      {
        heading: "Requested confirmation",
        body: "Written confirmation that no further payments will be taken.",
      },
    ],
  },
  {
    id: "draft-cancel-design",
    type: "cancellation",
    title: "Cancellation request · Design Tools Pro",
    assetId: "design-tools",
    recipient: "Formwork",
    status: "approved",
    updatedAt: "2026-12-19",
    approvedAt: "2026-12-19",
    statusNote:
      "Approved by you for export. Export is not available in this preview.",
    evidenceIds: ["doc-invoice-design"],
    sections: [
      {
        heading: "Request",
        body: "Please cancel Design Tools Pro ($120.00/year) before it renews on 20 Feb 2027.",
      },
      {
        heading: "Notice period",
        body: "The annual plan asks for 7 days' notice. The deadline is 13 Feb 2027.",
      },
      {
        heading: "Requested confirmation",
        body: "Confirmation that the annual renewal will not be charged.",
      },
    ],
  },
];

/* -------------------------------------------------------------------------- */
/* Settings sample values (used inside the local, unsaved settings form)      */
/* -------------------------------------------------------------------------- */

export const demoPreferences: DemoPreference[] = [
  {
    id: "warranty-lead",
    label: "Warranty reminder lead time",
    description: "How early to show a warranty expiry in Attention Required.",
    value: "30 days before",
  },
  {
    id: "renewal-lead",
    label: "Renewal reminder lead time",
    description: "How early to show a subscription renewal.",
    value: "14 days before",
  },
  {
    id: "weekly-digest",
    label: "Weekly summary",
    description: "One summary of deadlines and drafts that need a decision.",
    value: "On · Monday, 08:00",
  },
  {
    id: "draft-reminders",
    label: "Draft reminders",
    description: "Remind me when a draft waits for review for more than 3 days.",
    value: "On",
  },
];

/* -------------------------------------------------------------------------- */
/* Status labels and tones                                                    */
/* -------------------------------------------------------------------------- */

export const warrantyMeta: Record<
  WarrantyStatus,
  { label: string; tone: StatusTone }
> = {
  active: { label: "Active", tone: "success" },
  expiring: { label: "Expiring soon", tone: "warning" },
  expired: { label: "Expired", tone: "neutral" },
  unconfirmed: { label: "Unconfirmed", tone: "danger" },
};

export const evidenceMeta: Record<
  EvidenceStatus,
  { label: string; tone: StatusTone }
> = {
  complete: { label: "Complete", tone: "info" },
  partial: { label: "Partial", tone: "warning" },
  missing: { label: "Missing", tone: "danger" },
};

export const subscriptionStatusMeta: Record<
  SubscriptionStatus,
  { label: string; tone: StatusTone }
> = {
  active: { label: "Active", tone: "success" },
  canceled: { label: "Canceled", tone: "neutral" },
};

export const billingCycleMeta: Record<BillingCycle, string> = {
  monthly: "Monthly",
  yearly: "Yearly",
};

export const documentTypeMeta: Record<DocumentType, string> = {
  receipt: "Receipt",
  warranty: "Warranty",
  "renewal-notice": "Renewal notice",
  invoice: "Invoice",
  "cancellation-notice": "Cancellation notice",
  other: "Other",
};

export const documentStatusMeta: Record<
  DocumentStatus,
  { label: string; tone: StatusTone }
> = {
  processed: { label: "Processed", tone: "success" },
  "needs-review": { label: "Needs review", tone: "warning" },
  processing: { label: "Processing", tone: "info" },
  failed: { label: "Failed", tone: "danger" },
};

export const draftTypeMeta: Record<DraftType, string> = {
  "warranty-claim": "Warranty claim",
  cancellation: "Cancellation",
};

export const draftStatusMeta: Record<
  DraftStatus,
  { label: string; tone: StatusTone }
> = {
  "pending-review": { label: "Pending review", tone: "warning" },
  approved: { label: "Approved for export", tone: "info" },
  exported: { label: "Exported", tone: "success" },
};

export const timelineKindMeta: Record<
  TimelineKind,
  { label: string; tone: StatusTone }
> = {
  warranty: { label: "Warranty expiry", tone: "info" },
  renewal: { label: "Subscription renewal", tone: "success" },
  cancellation: { label: "Cancellation deadline", tone: "neutral" },
  action: { label: "Action reminder", tone: "warning" },
};

export const attentionKindMeta: Record<
  AttentionKind,
  { label: string; tone: StatusTone }
> = {
  "missing-document": { label: "Missing document", tone: "warning" },
  conflict: { label: "Conflicting information", tone: "warning" },
  deadline: { label: "Approaching deadline", tone: "info" },
};

/* -------------------------------------------------------------------------- */
/* Small lookups (pure functions over the demo data above)                    */
/* -------------------------------------------------------------------------- */

export type DemoAsset = DemoProduct | DemoSubscription;

export function getDemoAsset(id: string): DemoAsset | undefined {
  return (
    demoProducts.find((product) => product.id === id) ??
    demoSubscriptions.find((subscription) => subscription.id === id)
  );
}

export function getLinkedAssetName(id: string | null): string | null {
  if (!id) return null;
  return getDemoAsset(id)?.name ?? null;
}

export function getDemoDocument(id: string): DemoDocument | undefined {
  return demoDocuments.find((document) => document.id === id);
}

export function getProductDocuments(product: DemoProduct): DemoDocument[] {
  return demoDocuments.filter((document) =>
    product.documentIds.includes(document.id),
  );
}

export function getSubscriptionDocuments(
  subscription: DemoSubscription,
): DemoDocument[] {
  return demoDocuments.filter((document) =>
    subscription.documentIds.includes(document.id),
  );
}

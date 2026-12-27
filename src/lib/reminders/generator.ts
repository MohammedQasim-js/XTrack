/**
 * Pure deterministic in-app reminder generator.
 * Produces stable `reminder_key` strings so repeated processing never creates
 * duplicate `reminder_events`.
 */

import { differenceInCalendarDays, isoDateToUtcTimestamp } from "../rules/dates";
import type { EvaluatedVaultItem, VaultItemLike } from "../rules/vault-evaluator";

export type ReminderTypeValue =
  | "warranty_expiry_approaching"
  | "subscription_renewal_approaching"
  | "cancellation_action_required"
  | "missing_document_information"
  | "action_required";

export interface ReminderCandidate {
  vaultItemId: string;
  deadlineType:
    | "warranty_expiry"
    | "subscription_renewal"
    | "cancellation_deadline"
    | "action_reminder";
  reminderType: ReminderTypeValue;
  reminderKey: string;
  title: string;
  scheduledFor: string; // ISO timestamptz
}

export function buildReminderCandidates(params: {
  items: VaultItemLike[];
  evaluations: Record<string, EvaluatedVaultItem>;
  deadlines: Array<{
    id: string;
    vault_item_id: string;
    deadline_type: string;
    due_at: string;
    status: string;
    title?: string | null;
  }>;
  asOfDate: string;
}): ReminderCandidate[] {
  const candidates: ReminderCandidate[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (candidate: ReminderCandidate) => {
    if (seenKeys.has(candidate.reminderKey)) return;
    seenKeys.add(candidate.reminderKey);
    candidates.push(candidate);
  };

  const activeItems = params.items.filter(
    (item) => item.status !== "archived" && item.status !== "canceled",
  );
  const itemById = new Map(activeItems.map((item) => [item.id, item]));

  for (const item of activeItems) {
    const ev = params.evaluations[item.id];
    if (!ev) continue;

    // 1. Warranty expiry approaching (within 30 days).
    if (
      item.item_type === "product" &&
      ev.warranty?.status === "within_period" &&
      ev.warranty.expiryDate &&
      ev.warranty.daysRemaining !== null &&
      ev.warranty.daysRemaining <= 30
    ) {
      pushUnique({
        vaultItemId: item.id,
        deadlineType: "warranty_expiry",
        reminderType: "warranty_expiry_approaching",
        reminderKey: `warranty-exp-${item.id}-${ev.warranty.expiryDate}`,
        title: `${item.name} warranty expires in ${ev.warranty.daysRemaining} day(s)`,
        scheduledFor: isoDateToUtcTimestamp(ev.warranty.expiryDate),
      });
    }

    // 2. Subscription renewal approaching (within 14 days).
    if (
      item.item_type === "subscription" &&
      ev.subscription?.nextRenewalDate &&
      (ev.subscription.status === "upcoming" ||
        ev.subscription.status === "due_soon") &&
      ev.subscription.daysUntilRenewal !== null &&
      ev.subscription.daysUntilRenewal <= 14
    ) {
      pushUnique({
        vaultItemId: item.id,
        deadlineType: "subscription_renewal",
        reminderType: "subscription_renewal_approaching",
        reminderKey: `renewal-due-${item.id}-${ev.subscription.nextRenewalDate}`,
        title: `${item.name} renews in ${ev.subscription.daysUntilRenewal} day(s)`,
        scheduledFor: isoDateToUtcTimestamp(ev.subscription.nextRenewalDate),
      });
    }

    // 3. Missing document / warranty information reminder.
    if (
      item.item_type === "product" &&
      (!item.document_id || ev.warranty?.status === "unknown")
    ) {
      pushUnique({
        vaultItemId: item.id,
        deadlineType: "action_reminder",
        reminderType: "missing_document_information",
        reminderKey: `missing-doc-${item.id}`,
        title: !item.document_id
          ? `Upload receipt or warranty card for ${item.name}`
          : `Confirm missing warranty terms for ${item.name}`,
        scheduledFor: isoDateToUtcTimestamp(params.asOfDate),
      });
    }
  }

  // 4. Cancellation action required (manual cancellation deadlines due <= 14 days).
  for (const dl of params.deadlines) {
    if (dl.status !== "upcoming" || dl.deadline_type !== "cancellation_deadline") {
      continue;
    }
    const item = itemById.get(dl.vault_item_id);
    if (!item) continue;
    const dueIso = dl.due_at.slice(0, 10);
    const diff = differenceInCalendarDays(params.asOfDate, dueIso);
    if (diff <= 14) {
      pushUnique({
        vaultItemId: item.id,
        deadlineType: "cancellation_deadline",
        reminderType: "cancellation_action_required",
        reminderKey: `cancel-action-${item.id}-${dueIso}`,
        title: dl.title ?? `Cancellation action required for ${item.name}`,
        scheduledFor: isoDateToUtcTimestamp(dueIso),
      });
    }
  }

  return candidates;
}

import "server-only";

import { formatDateForDisplay } from "@/lib/rules";
import type { AgentStateTracker } from "../state-machine";
import {
  toolCreateInAppReminder,
  toolGetUserVault,
  toolRequestClarification,
  type ToolContext,
} from "../tool-registry";
import type {
  AgentClarificationRequest,
  AgentEvidencePreview,
  AgentExecutionEvent,
  AgentReminderSummary,
  RegisteredToolName,
} from "../types";

export async function runReminderPlaybook(params: {
  ctx: ToolContext;
  tracker: AgentStateTracker;
  message: string;
  selectedVaultItemId?: string | null;
  reminderDate?: string | null;
}): Promise<{
  summary: string;
  events: AgentExecutionEvent[];
  toolsRun: RegisteredToolName[];
  evidence: AgentEvidencePreview[];
  clarification: AgentClarificationRequest | null;
  createdReminder: AgentReminderSummary | null;
}> {
  const { ctx, tracker } = params;
  const events: AgentExecutionEvent[] = [];
  const toolsRun: RegisteredToolName[] = [];
  const evidence: AgentEvidencePreview[] = [];

  const tVault = performance.now();
  const vaultRes = await toolGetUserVault(ctx, {
    query: params.message,
    selectedVaultItemId: params.selectedVaultItemId ?? null,
  });
  toolsRun.push("get_user_vault");
  tracker.transition("CONTEXT_RETRIEVED");

  if (!vaultRes.ok || vaultRes.data.matchedItems.length === 0) {
    const clarRes = await toolRequestClarification(ctx, {
      id: "reminder-no-item",
      title: "Select an item for the reminder",
      question:
        "I couldn't find a matching vault item to attach this reminder to. Add it in My Vault or open Timeline to schedule a reminder.",
      missingFields: ["vault_item"],
      href: "/timeline",
      cta: "Open Timeline",
    });
    toolsRun.push("request_clarification");
    tracker.transition("NEEDS_INFORMATION");
    return {
      summary:
        "I need a matching product or subscription before scheduling an in-app reminder.",
      events: [
        {
          id: "rem-vault-empty",
          stage: "NEEDS_INFORMATION",
          label: "No matching item found",
          status: "waiting",
          tool: "get_user_vault",
          detail: "0 vault items matched your request.",
          durationMs: Math.round(performance.now() - tVault),
          at: new Date().toISOString(),
        },
      ],
      toolsRun,
      evidence,
      clarification: clarRes.ok ? clarRes.data : null,
      createdReminder: null,
    };
  }

  const matches = vaultRes.data.matchedItems;
  if (matches.length > 1 && !params.selectedVaultItemId) {
    const clarRes = await toolRequestClarification(ctx, {
      id: "reminder-select-item",
      title: "Which item needs a reminder?",
      question: "Pick the exact product or subscription below.",
      missingFields: ["selected_item"],
      candidates: matches.slice(0, 6).map((item) => ({
        id: item.id,
        name: item.name,
        itemType: item.item_type,
        merchant: item.merchant,
        status: item.status,
        readinessLabel:
          vaultRes.data.evaluationsById[item.id]?.readiness.label ??
          "MISSING INFORMATION",
      })),
    });
    toolsRun.push("request_clarification");
    tracker.transition("NEEDS_INFORMATION");
    return {
      summary: `Found ${matches.length} matching items. Pick one below to schedule its in-app reminder.`,
      events: [],
      toolsRun,
      evidence,
      clarification: clarRes.ok ? clarRes.data : null,
      createdReminder: null,
    };
  }

  const item = matches[0];
  const ev = vaultRes.data.evaluationsById[item.id];
  const dueDate =
    params.reminderDate ??
    (item.item_type === "product"
      ? ev?.warranty?.expiryDate ?? null
      : ev?.subscription?.nextRenewalDate ?? null);

  if (!dueDate) {
    const clarRes = await toolRequestClarification(ctx, {
      id: `reminder-no-date-${item.id}`,
      title: `No confirmed date for ${item.name}`,
      question:
        "I don't have a confirmed warranty expiry or renewal date yet. Add the date manually on Timeline or confirm the item's details.",
      missingFields: ["due_date"],
      href: "/timeline",
      cta: "Add deadline on Timeline",
    });
    toolsRun.push("request_clarification");
    tracker.transition("NEEDS_INFORMATION");
    return {
      summary: `No confirmed date found for ${item.name} yet. Add a date on Timeline or confirm the item details in My Vault.`,
      events: [],
      toolsRun,
      evidence: [
        {
          id: `vault-${item.id}`,
          kind: "vault_item",
          title: item.name,
          detail: "Missing confirmed expiry / renewal date",
          status: ev?.readiness.label ?? "MISSING INFORMATION",
          href: `/vault/${item.id}`,
        },
      ],
      clarification: clarRes.ok ? clarRes.data : null,
      createdReminder: null,
    };
  }

  const tRem = performance.now();
  const remRes = await toolCreateInAppReminder(ctx, {
    vaultItemId: item.id,
    deadlineType:
      item.item_type === "product"
        ? "warranty_expiry"
        : "subscription_renewal",
    dueDateIso: dueDate,
    reminderKey: `agent-reminder-${dueDate}`,
    title: `${item.name} reminder`,
  });
  toolsRun.push("create_in_app_reminder");

  if (!remRes.ok) {
    tracker.fail();
    return {
      summary: `Could not create reminder: ${remRes.message}`,
      events: [
        {
          id: "rem-fail",
          stage: "FAILED",
          label: "Reminder creation failed",
          status: "failed",
          tool: "create_in_app_reminder",
          detail: remRes.message,
          durationMs: Math.round(performance.now() - tRem),
          at: new Date().toISOString(),
        },
      ],
      toolsRun,
      evidence,
      clarification: null,
      createdReminder: null,
    };
  }

  tracker.transition("COMPLETED");
  events.push({
    id: `rem-ok-${remRes.data.id}`,
    stage: "COMPLETED",
    label: "In-app reminder scheduled",
    status: "done",
    tool: "create_in_app_reminder",
    detail: remRes.summary,
    durationMs: Math.round(performance.now() - tRem),
    at: new Date().toISOString(),
  });

  return {
    summary: `Scheduled an in-app reminder for ${item.name} on ${formatDateForDisplay(dueDate, ctx.timezone)}.`,
    events,
    toolsRun,
    evidence: [
      {
        id: `vault-${item.id}`,
        kind: "vault_item",
        title: item.name,
        detail: `Reminder date: ${formatDateForDisplay(dueDate, ctx.timezone)}`,
        status: "SCHEDULED",
        href: "/timeline",
      },
    ],
    clarification: null,
    createdReminder: {
      id: remRes.data.id,
      deadlineId: remRes.data.deadlineId,
      reminderKey: remRes.data.reminder_key,
      scheduledFor: remRes.data.scheduled_for,
      status: remRes.data.status,
    },
  };
}

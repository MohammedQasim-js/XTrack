import "server-only";

import type { UserIntentKey } from "@/lib/ai/decision-schemas";
import {
  addDays,
  compareIsoDates,
  formatDateForDisplay,
} from "@/lib/rules";
import type { AgentStateTracker } from "../state-machine";
import {
  toolCalculateNextRenewal,
  toolCreateCancellationDraft,
  toolCreateInAppReminder,
  toolGetAssetEvidence,
  toolGetUserVault,
  toolRequestClarification,
  type ToolContext,
} from "../tool-registry";
import type {
  AgentClarificationRequest,
  AgentDraftSummary,
  AgentEvidencePreview,
  AgentExecutionEvent,
  AgentReminderSummary,
  RegisteredToolName,
} from "../types";

function makeEvent(
  stage: AgentExecutionEvent["stage"],
  label: string,
  detail: string,
  durationMs: number,
  status: AgentExecutionEvent["status"] = "done",
  tool?: RegisteredToolName,
): AgentExecutionEvent {
  return {
    id: `${stage}-${tool ?? "step"}-${Math.random().toString(36).slice(2, 8)}`,
    stage,
    label,
    status,
    tool,
    detail,
    durationMs: Math.round(durationMs),
    at: new Date().toISOString(),
  };
}

export async function runCancellationPlaybook(params: {
  ctx: ToolContext;
  tracker: AgentStateTracker;
  intentKey: UserIntentKey;
  message: string;
  selectedVaultItemId?: string | null;
}): Promise<{
  summary: string;
  events: AgentExecutionEvent[];
  toolsRun: RegisteredToolName[];
  evidence: AgentEvidencePreview[];
  clarification: AgentClarificationRequest | null;
  createdDraft: AgentDraftSummary | null;
  createdReminder: AgentReminderSummary | null;
}> {
  const { ctx, tracker } = params;
  const events: AgentExecutionEvent[] = [];
  const toolsRun: RegisteredToolName[] = [];
  const evidence: AgentEvidencePreview[] = [];

  // Step 2: Identify the subscription in the user's vault.
  const tVault = performance.now();
  const vaultRes = await toolGetUserVault(ctx, {
    itemType: "subscription",
    query: params.message,
    selectedVaultItemId: params.selectedVaultItemId ?? null,
  });
  toolsRun.push("get_user_vault");
  tracker.transition("CONTEXT_RETRIEVED");

  if (!vaultRes.ok) {
    events.push(
      makeEvent(
        "CONTEXT_RETRIEVED",
        "Subscription lookup failed",
        vaultRes.message,
        performance.now() - tVault,
        "failed",
        "get_user_vault",
      ),
    );
    tracker.fail();
    return {
      summary: vaultRes.message,
      events,
      toolsRun,
      evidence,
      clarification: null,
      createdDraft: null,
      createdReminder: null,
    };
  }

  const matches = vaultRes.data.matchedItems;

  if (matches.length === 0) {
    events.push(
      makeEvent(
        "CONTEXT_RETRIEVED",
        "No matching subscription found",
        "0 active subscriptions matched your request.",
        performance.now() - tVault,
        "waiting",
        "get_user_vault",
      ),
    );
    const clarRes = await toolRequestClarification(ctx, {
      id: "no-subscription-match",
      title: "Which subscription do you mean?",
      question:
        "I couldn't find a matching subscription in your vault. Add it in My Vault or upload a renewal notice first.",
      missingFields: ["subscription_record"],
      href: "/vault",
      cta: "Open My Vault",
    });
    toolsRun.push("request_clarification");
    tracker.transition("NEEDS_INFORMATION");
    return {
      summary:
        "I couldn't find a matching subscription in your vault. Add it in My Vault or upload its renewal notice first.",
      events,
      toolsRun,
      evidence,
      clarification: clarRes.ok ? clarRes.data : null,
      createdDraft: null,
      createdReminder: null,
    };
  }

  if (matches.length > 1 && !params.selectedVaultItemId) {
    events.push(
      makeEvent(
        "CONTEXT_RETRIEVED",
        "Multiple subscriptions matched",
        `Found ${matches.length} subscriptions — waiting for you to choose one.`,
        performance.now() - tVault,
        "waiting",
        "get_user_vault",
      ),
    );
    const clarRes = await toolRequestClarification(ctx, {
      id: "select-subscription",
      title: "Select the subscription",
      question:
        "Multiple subscriptions match your request. Choose the exact subscription below.",
      missingFields: ["selected_subscription"],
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
      summary: `Found ${matches.length} matching subscriptions. Pick one below to inspect its renewal date and prepare a cancellation draft.`,
      events,
      toolsRun,
      evidence,
      clarification: clarRes.ok ? clarRes.data : null,
      createdDraft: null,
      createdReminder: null,
    };
  }

  const target = matches[0];
  events.push(
    makeEvent(
      "CONTEXT_RETRIEVED",
      "Subscription identified",
      `${target.name}${target.merchant ? ` (${target.merchant})` : ""}`,
      performance.now() - tVault,
      "done",
      "get_user_vault",
    ),
  );

  // Step 3–4: Retrieve confirmed renewal details, billing interval, cancellation terms.
  const tEv = performance.now();
  const assetRes = await toolGetAssetEvidence(ctx, { vaultItemId: target.id });
  toolsRun.push("get_asset_evidence");
  if (!assetRes.ok) {
    events.push(
      makeEvent(
        "EVIDENCE_CHECKED",
        "Evidence retrieval failed",
        assetRes.message,
        performance.now() - tEv,
        "failed",
        "get_asset_evidence",
      ),
    );
    tracker.fail();
    return {
      summary: assetRes.message,
      events,
      toolsRun,
      evidence,
      clarification: null,
      createdDraft: null,
      createdReminder: null,
    };
  }

  const { item, documents } = assetRes.data;
  events.push(
    makeEvent(
      "EVIDENCE_CHECKED",
      "Renewal details & terms checked",
      `${documents.length} linked document(s) · Cancellation terms: ${item.cancellation_terms ? "present" : "not provided"}.`,
      performance.now() - tEv,
      "done",
      "get_asset_evidence",
    ),
  );

  evidence.push({
    id: `sub-${item.id}`,
    kind: "vault_item",
    title: item.name,
    detail: `Cycle: ${item.billing_cycle ?? "unknown"} · Status: ${item.status}`,
    status: assetRes.data.evaluation.readiness.label,
    href: `/vault/${item.id}`,
  });
  for (const doc of documents.slice(0, 3)) {
    evidence.push({
      id: `doc-${doc.id}`,
      kind: "document",
      title: doc.file_name,
      detail: `${doc.document_type} · ${doc.processing_status}`,
      status: doc.processing_status,
      href: `/documents/${doc.id}`,
    });
  }

  tracker.transition("EVIDENCE_CHECKED");

  // Step 6: Deterministic next renewal calculation.
  const tCalc = performance.now();
  const calcRes = await toolCalculateNextRenewal(ctx, { vaultItemId: item.id });
  toolsRun.push("calculate_next_renewal");

  if (!calcRes.ok) {
    events.push(
      makeEvent(
        "EVIDENCE_CHECKED",
        "Renewal calculation failed",
        calcRes.message,
        performance.now() - tCalc,
        "failed",
        "calculate_next_renewal",
      ),
    );
    tracker.fail();
    return {
      summary: calcRes.message,
      events,
      toolsRun,
      evidence,
      clarification: null,
      createdDraft: null,
      createdReminder: null,
    };
  }

  const renewal = calcRes.data;
  events.push(
    makeEvent(
      "EVIDENCE_CHECKED",
      "Next renewal calculated",
      calcRes.summary,
      performance.now() - tCalc,
      renewal.status === "unknown" ? "waiting" : "done",
      "calculate_next_renewal",
    ),
  );

  // Step 5: Ask for missing information where necessary (never infer cycle!).
  if (renewal.status === "unknown") {
    const clarRes = await toolRequestClarification(ctx, {
      id: `missing-renewal-${item.id}`,
      title: `Missing renewal details for ${item.name}`,
      question: `Cannot calculate the next payment date because these fields are missing or unconfirmed: ${renewal.missingFields.join(", ")}. XTrack never infers a billing cycle from a single receipt.`,
      missingFields: renewal.missingFields,
      href: `/vault/${item.id}`,
      cta: "Update subscription details",
    });
    toolsRun.push("request_clarification");
    tracker.transition("NEEDS_INFORMATION");
    events.push(
      makeEvent(
        "NEEDS_INFORMATION",
        "Waiting for missing renewal details",
        `Missing/unconfirmed: ${renewal.missingFields.join(", ")}`,
        0,
        "waiting",
        "request_clarification",
      ),
    );
    return {
      summary: `${item.name}: Next renewal is UNKNOWN. Missing or unconfirmed: ${renewal.missingFields.join(", ")}. Confirm the billing cycle or explicit next renewal date first.`,
      events,
      toolsRun,
      evidence,
      clarification: clarRes.ok ? clarRes.data : null,
      createdDraft: null,
      createdReminder: null,
    };
  }

  // Read-only renewal query
  if (params.intentKey === "renewal_query") {
    tracker.transition("COMPLETED");
    return {
      summary: `${item.name} (${item.billing_cycle ?? "confirmed"}): next renewal is ${formatDateForDisplay(renewal.nextRenewalDate, ctx.timezone)} (${renewal.status.replace("_", " ")}).${item.cancellation_terms ? ` Cancellation terms: ${item.cancellation_terms}` : ""}`,
      events,
      toolsRun,
      evidence,
      clarification: null,
      createdDraft: null,
      createdReminder: null,
    };
  }

  // Step 7: Prepare cancellation draft (KEEP subscription ACTIVE!).
  tracker.transition("READY_FOR_DRAFT");
  const tDraft = performance.now();
  const draftRes = await toolCreateCancellationDraft(ctx, {
    vaultItemId: item.id,
    reason: params.message,
  });
  toolsRun.push("create_cancellation_draft");

  if (!draftRes.ok) {
    events.push(
      makeEvent(
        "READY_FOR_DRAFT",
        "Cancellation draft failed",
        draftRes.message,
        performance.now() - tDraft,
        "failed",
        "create_cancellation_draft",
      ),
    );
    tracker.fail();
    return {
      summary: `Could not save cancellation draft: ${draftRes.message}`,
      events,
      toolsRun,
      evidence,
      clarification: null,
      createdDraft: null,
      createdReminder: null,
    };
  }

  events.push(
    makeEvent(
      "READY_FOR_DRAFT",
      "Cancellation draft prepared",
      "Saved in Draft Center as pending_review. Subscription remains ACTIVE.",
      performance.now() - tDraft,
      "done",
      "create_cancellation_draft",
    ),
  );

  // Step 8: Create an idempotent in-app reminder when a valid renewal date exists.
  let createdReminder: AgentReminderSummary | null = null;
  if (renewal.nextRenewalDate && renewal.status !== "canceled") {
    const sevenDaysBefore = addDays(renewal.nextRenewalDate, -7);
    const dueDateIso =
      compareIsoDates(sevenDaysBefore, ctx.asOfDate) >= 0
        ? sevenDaysBefore
        : renewal.nextRenewalDate;

    const tRem = performance.now();
    const remRes = await toolCreateInAppReminder(ctx, {
      vaultItemId: item.id,
      deadlineType: "cancellation_deadline",
      dueDateIso,
      reminderKey: `cancel-before-${renewal.nextRenewalDate}`,
      title: `Cancel ${item.name} before renewal`,
    });
    toolsRun.push("create_in_app_reminder");

    if (remRes.ok) {
      createdReminder = {
        id: remRes.data.id,
        deadlineId: remRes.data.deadlineId,
        reminderKey: remRes.data.reminder_key,
        scheduledFor: remRes.data.scheduled_for,
        status: remRes.data.status,
      };
      events.push(
        makeEvent(
          "READY_FOR_DRAFT",
          "In-app reminder scheduled",
          remRes.summary,
          performance.now() - tRem,
          "done",
          "create_in_app_reminder",
        ),
      );
    } else {
      events.push(
        makeEvent(
          "READY_FOR_DRAFT",
          "Reminder creation skipped",
          remRes.message,
          performance.now() - tRem,
          "skipped",
          "create_in_app_reminder",
        ),
      );
    }
  }

  tracker.transition("PENDING_APPROVAL");
  events.push(
    makeEvent(
      "PENDING_APPROVAL",
      "Waiting for user review",
      "Approve or export the cancellation draft in Draft Center. Your subscription stays ACTIVE until you confirm cancellation.",
      0,
      "waiting",
    ),
  );

  return {
    summary: `Prepared a cancellation draft for ${item.name} (next renewal ${formatDateForDisplay(renewal.nextRenewalDate, ctx.timezone)}) and kept the subscription ACTIVE until you confirm cancellation.${createdReminder ? ` Scheduled an in-app cancellation reminder.` : ""}`,
    events,
    toolsRun,
    evidence,
    clarification: null,
    createdDraft: {
      id: draftRes.data.id,
      vaultItemId: draftRes.data.vault_item_id,
      caseId: draftRes.data.case_id,
      draftType: draftRes.data.draft_type,
      subject: draftRes.data.subject,
      draftContent: draftRes.data.draft_content,
      status: draftRes.data.status,
    },
    createdReminder,
  };
}

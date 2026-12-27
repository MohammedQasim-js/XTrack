import "server-only";

import type { Json } from "@/lib/supabase/database.types";
import {
  createAgentRun,
  updateAgentRun,
} from "@/server/services/workspace-records-service";
import { buildAgentContextPacket } from "./context-builder";
import {
  MANUAL_CONTINUATION_INTENTS,
  routeUserIntent,
} from "./intent-router";
import { runCancellationPlaybook } from "./playbooks/cancellation-playbook";
import { runDocumentLookupPlaybook } from "./playbooks/document-lookup-playbook";
import { runReminderPlaybook } from "./playbooks/reminder-playbook";
import { runWarrantyPlaybook } from "./playbooks/warranty-playbook";
import { AgentStateTracker, isTerminalAgentState } from "./state-machine";
import type {
  AgentExecutionEvent,
  OrchestratorRequest,
  OrchestratorResponse,
  RegisteredToolName,
} from "./types";

function makeStep(
  stage: AgentExecutionEvent["stage"],
  label: string,
  detail: string,
  durationMs: number,
  status: AgentExecutionEvent["status"] = "done",
): AgentExecutionEvent {
  return {
    id: `${stage}-${Math.random().toString(36).slice(2, 8)}`,
    stage,
    label,
    status,
    detail,
    durationMs: Math.round(durationMs),
    at: new Date().toISOString(),
  };
}

/**
 * XTrack's single central stateful orchestrator.
 * - Routes user input via Perplexity Decider V1.3 (or explicit manual intent
 *   for retry/fallback/disambiguation follow-ups).
 * - Executes ONLY code-defined playbooks and registered, Zod-validated,
 *   user-scoped application tools.
 * - Persists state transitions and bounded execution summaries in `agent_runs`
 *   without storing raw private documents or API keys.
 */
export async function runAgentOrchestrator(
  req: OrchestratorRequest,
  cooldownSeconds = 10,
): Promise<OrchestratorResponse> {
  const startedAt = performance.now();
  const tracker = new AgentStateTracker("RECEIVED");
  const events: AgentExecutionEvent[] = [];
  let toolsRun: RegisteredToolName[] = [];

  // Best-effort initial run persistence at RECEIVED.
  let runId: string | null = null;
  try {
    const initialRun = await createAgentRun({
      intent: req.manualIntent ?? "classifying",
      status: "RECEIVED",
      lastSuccessfulStage: "RECEIVED",
      executionSteps: [],
      decisionResults: {},
    });
    runId = initialRun.id;
  } catch {
    // Do not block read/workflow execution if migration 000004 isn't applied yet.
  }

  const persist = async (extra?: {
    intent?: string;
    decisionResults?: Record<string, Json | undefined>;
    errorCode?: string | null;
    errorMessage?: string | null;
  }) => {
    if (!runId) return;
    try {
      await updateAgentRun({
        id: runId,
        intent: extra?.intent,
        status: tracker.state,
        lastSuccessfulStage: tracker.lastSuccessfulStage,
        executionSteps: events.map((e) => ({
          id: e.id,
          stage: e.stage,
          label: e.label,
          status: e.status,
          tool: e.tool ?? null,
          detail: e.detail.slice(0, 240),
          durationMs: e.durationMs,
        })) as unknown as Json[],
        decisionResults: extra?.decisionResults,
        errorCode: extra?.errorCode ?? null,
        errorMessage: extra?.errorMessage ?? null,
        completedAt: isTerminalAgentState(tracker.state)
          ? new Date().toISOString()
          : null,
      });
    } catch {
      // Preserve response even if audit table update fails transiently.
    }
  };

  try {
    // Step 1: Classify intent (single-shot OpenRouter Decider V1.3 or manual).
    const tClassify = performance.now();
    const routed = await routeUserIntent({
      message: req.message,
      manualIntent: req.manualIntent,
    });

    if (!routed.ok) {
      events.push(
        makeStep(
          "FAILED",
          "Intent classification unavailable",
          routed.message,
          performance.now() - tClassify,
          "failed",
        ),
      );
      tracker.fail();
      await persist({
        intent: "classification_failed",
        errorCode: routed.code,
        errorMessage: routed.message.slice(0, 300),
        decisionResults: {
          aiMode: routed.aiMode,
          requestId: routed.requestId,
          lastSuccessfulStage: tracker.lastSuccessfulStage,
        },
      });
      return {
        runId,
        status: "FAILED",
        lastSuccessfulStage: tracker.lastSuccessfulStage,
        aiMode: routed.aiMode,
        model: routed.model,
        requestId: routed.requestId,
        intentKey: null,
        intentConfidence: null,
        isCancellation: { answered: false, probabilityTrue: null },
        summary: routed.message,
        events,
        toolsRun: [],
        evidence: [],
        clarification: null,
        createdCase: null,
        createdDraft: null,
        createdReminder: null,
        error: {
          code: routed.code,
          message: routed.message,
          retryable: routed.retryable,
        },
        canRetry: true,
        manualContinuationIntents: MANUAL_CONTINUATION_INTENTS,
        durationMs: Math.round(performance.now() - startedAt),
        cooldownSeconds,
      };
    }

    tracker.transition("CLASSIFIED");
    events.push(
      makeStep(
        "CLASSIFIED",
        routed.aiMode === "live"
          ? "Request understood"
          : "Manual workflow selected",
        `Intent: ${routed.intentKey}${routed.confidence !== null ? ` (${Math.round(routed.confidence * 100)}%)` : ""}`,
        performance.now() - tClassify,
        "done",
      ),
    );

    // Build minimal user-scoped context packet.
    const itemTypeHint =
      routed.playbook === "warranty"
        ? "product"
        : routed.playbook === "cancellation"
          ? "subscription"
          : undefined;
    const contextPacket = await buildAgentContextPacket({
      userId: req.userId,
      query: req.message,
      itemType: itemTypeHint,
      selectedVaultItemId: req.selectedVaultItemId,
    });
    const ctx = {
      userId: req.userId,
      timezone: contextPacket.timezone,
      asOfDate: contextPacket.asOfDate,
    };

    let summary = "";
    let evidence = [] as OrchestratorResponse["evidence"];
    let clarification = null as OrchestratorResponse["clarification"];
    let createdCase = null as OrchestratorResponse["createdCase"];
    let createdDraft = null as OrchestratorResponse["createdDraft"];
    let createdReminder = null as OrchestratorResponse["createdReminder"];

    if (routed.playbook === "warranty") {
      const res = await runWarrantyPlaybook({
        ctx,
        tracker,
        intentKey: routed.intentKey,
        message: req.message,
        selectedVaultItemId: req.selectedVaultItemId,
      });
      summary = res.summary;
      events.push(...res.events);
      toolsRun = res.toolsRun;
      evidence = res.evidence;
      clarification = res.clarification;
      createdCase = res.createdCase;
      createdDraft = res.createdDraft;
    } else if (routed.playbook === "cancellation") {
      const res = await runCancellationPlaybook({
        ctx,
        tracker,
        intentKey: routed.intentKey,
        message: req.message,
        selectedVaultItemId: req.selectedVaultItemId,
      });
      summary = res.summary;
      events.push(...res.events);
      toolsRun = res.toolsRun;
      evidence = res.evidence;
      clarification = res.clarification;
      createdDraft = res.createdDraft;
      createdReminder = res.createdReminder;
    } else if (routed.playbook === "document_lookup") {
      tracker.transition("CONTEXT_RETRIEVED");
      const res = await runDocumentLookupPlaybook({
        ctx,
        tracker,
        contextPacket,
      });
      summary = res.summary;
      events.push(...res.events);
      toolsRun = res.toolsRun;
      evidence = res.evidence;
      clarification = res.clarification;
    } else if (routed.playbook === "reminder") {
      const res = await runReminderPlaybook({
        ctx,
        tracker,
        message: req.message,
        selectedVaultItemId: req.selectedVaultItemId,
        reminderDate: req.reminderDate,
      });
      summary = res.summary;
      events.push(...res.events);
      toolsRun = res.toolsRun;
      evidence = res.evidence;
      clarification = res.clarification;
      createdReminder = res.createdReminder;
    } else if (routed.playbook === "clarification") {
      tracker.transition("NEEDS_INFORMATION");
      clarification = {
        id: "intent-clarify",
        title: "Clarify your request",
        question:
          "Tell me which product, subscription, or document you want to inspect — or pick one of the workflows below.",
        missingFields: ["intent"],
        href: "/vault",
        cta: "Open My Vault",
      };
      summary =
        "Your request was ambiguous. Specify a product, subscription, or document — or choose one of the workflows below.";
    } else {
      tracker.transition("CONTEXT_RETRIEVED");
      tracker.transition("COMPLETED");
      summary = `Your vault tracks ${contextPacket.matchedItems.length} active item(s), ${contextPacket.documents.length} recent document(s), ${contextPacket.deadlines.length} upcoming deadline(s), and ${contextPacket.drafts.length} saved draft(s). Ask about a product warranty, subscription renewal, cancellation draft, or document lookup.`;
    }

    await persist({
      intent: routed.intentKey,
      decisionResults: {
        aiMode: routed.aiMode,
        model: routed.model,
        requestId: routed.requestId,
        intentKey: routed.intentKey,
        intentConfidence: routed.confidence,
        playbook: routed.playbook,
        isCancellation: routed.isCancellation,
        toolsRun,
        createdCaseId: createdCase?.id ?? null,
        createdDraftId: createdDraft?.id ?? null,
        createdReminderId: createdReminder?.id ?? null,
      },
    });

    return {
      runId,
      status: tracker.state,
      lastSuccessfulStage: tracker.lastSuccessfulStage,
      aiMode: routed.aiMode,
      model: routed.model,
      requestId: routed.requestId,
      intentKey: routed.intentKey,
      intentConfidence: routed.confidence,
      isCancellation: routed.isCancellation,
      summary,
      events,
      toolsRun,
      evidence,
      clarification,
      createdCase,
      createdDraft,
      createdReminder,
      error: null,
      canRetry: false,
      manualContinuationIntents: MANUAL_CONTINUATION_INTENTS,
      durationMs: Math.round(performance.now() - startedAt),
      cooldownSeconds,
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Unexpected error during agent workflow.";
    tracker.fail();
    events.push(
      makeStep(
        "FAILED",
        "Workflow interrupted",
        message,
        performance.now() - startedAt,
        "failed",
      ),
    );
    await persist({
      errorCode: "ORCHESTRATOR_ERROR",
      errorMessage: message.slice(0, 300),
    });
    return {
      runId,
      status: "FAILED",
      lastSuccessfulStage: tracker.lastSuccessfulStage,
      aiMode: "failed",
      model: null,
      requestId: null,
      intentKey: req.manualIntent ?? null,
      intentConfidence: null,
      isCancellation: { answered: false, probabilityTrue: null },
      summary: message,
      events,
      toolsRun,
      evidence: [],
      clarification: null,
      createdCase: null,
      createdDraft: null,
      createdReminder: null,
      error: {
        code: "ORCHESTRATOR_ERROR",
        message,
        retryable: true,
      },
      canRetry: true,
      manualContinuationIntents: MANUAL_CONTINUATION_INTENTS,
      durationMs: Math.round(performance.now() - startedAt),
      cooldownSeconds,
    };
  }
}

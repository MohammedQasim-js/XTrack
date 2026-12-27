"use client";

import {
  ArrowRight,
  Bell,
  CheckCircle2,
  CircleAlert,
  CircleDashed,
  CircleHelp,
  CornerDownLeft,
  FilePenLine,
  FileSearch,
  FileText,
  LoaderCircle,
  RotateCcw,
  ShieldQuestion,
  Sparkles,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";

import type {
  AgentExecutionEvent,
  OrchestratorResponse,
} from "@/lib/agent/types";
import { SUGGESTED_PROMPTS, takeAgentPrompt } from "@/lib/agent-prompt";
import type { UserIntentKey } from "@/lib/ai/decision-schemas";
import { formatDate } from "@/lib/format";
import type { AgentRunRow } from "@/lib/supabase/database.types";
import type { StatusTone } from "@/types";
import { PrimaryButton, SecondaryButton } from "@/components/ui/button";
import { FloatingAgentPanel } from "@/components/ui/floating-agent-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { WorkspacePanel } from "@/components/workspace/panel";

interface ConversationTurn {
  id: number;
  prompt: string;
  response?: OrchestratorResponse;
  error?: string;
}

const STATE_TONE: Record<string, StatusTone> = {
  RECEIVED: "neutral",
  CLASSIFIED: "info",
  CONTEXT_RETRIEVED: "info",
  EVIDENCE_CHECKED: "info",
  NEEDS_INFORMATION: "warning",
  READY_FOR_DRAFT: "info",
  PENDING_APPROVAL: "warning",
  APPROVED_FOR_EXPORT: "success",
  EXPORTED: "success",
  COMPLETED: "success",
  FAILED: "danger",
  CANCELLED: "neutral",
};

function EventIcon({ status }: { status: AgentExecutionEvent["status"] }) {
  if (status === "done") {
    return (
      <CheckCircle2
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-xtrack-primary"
      />
    );
  }
  if (status === "waiting") {
    return (
      <CircleDashed
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
      />
    );
  }
  if (status === "failed") {
    return (
      <XCircle
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
      />
    );
  }
  return (
    <CircleDashed
      aria-hidden="true"
      className="mt-0.5 size-4 shrink-0 text-ink-subtle"
    />
  );
}

export function LiveAgentWorkspace({
  aiConfigured,
  initialRuns,
}: {
  aiConfigured: boolean;
  initialRuns: AgentRunRow[];
}) {
  const router = useRouter();
  const inputId = useId();
  const nextTurnId = useRef(1);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [input, setInput] = useState("");
  const [stagedBanner, setStagedBanner] = useState(false);
  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  const [running, setRunning] = useState(false);
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [latestResult, setLatestResult] = useState<OrchestratorResponse | null>(
    null,
  );
  const [recentRuns, setRecentRuns] = useState<AgentRunRow[]>(initialRuns);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const pending = takeAgentPrompt();
      if (pending) {
        setInput(pending);
        setStagedBanner(true);
        textareaRef.current?.focus();
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (cooldownLeft <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownLeft]);

  const executePrompt = async (params: {
    message: string;
    selectedVaultItemId?: string | null;
    manualIntent?: UserIntentKey | null;
    displayLabel?: string;
  }) => {
    const trimmed = params.message.trim();
    if (!trimmed || running) return;
    // Cooldown applies only to live OpenRouter requests (not manual continuations).
    if (!params.manualIntent && cooldownLeft > 0) return;

    const turnId = nextTurnId.current++;
    setTurns((prev) => [
      ...prev,
      { id: turnId, prompt: params.displayLabel ?? trimmed },
    ]);
    if (!params.selectedVaultItemId && !params.manualIntent) {
      setInput("");
    }
    setStagedBanner(false);
    setRunning(true);

    try {
      const res = await fetch("/api/ai/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          selectedVaultItemId: params.selectedVaultItemId ?? null,
          manualIntent: params.manualIntent ?? null,
        }),
      });

      if (res.status === 401) {
        router.push("/login?reason=session-expired&next=/agent");
        return;
      }

      const body = (await res.json()) as Partial<OrchestratorResponse> & {
        error?: string | { message?: string };
        retryAfterSeconds?: number;
      };

      if (res.status === 429) {
        const retrySecs =
          typeof body.retryAfterSeconds === "number"
            ? Math.max(1, body.retryAfterSeconds)
            : 10;
        setCooldownLeft(retrySecs);
        const msg =
          typeof body.error === "string"
            ? body.error
            : "Rate limit reached. Wait a moment or continue manually.";
        setTurns((prev) =>
          prev.map((t) =>
            t.id === turnId
              ? {
                  ...t,
                  response: {
                    runId: null,
                    status: "FAILED",
                    lastSuccessfulStage: "RECEIVED",
                    aiMode: "failed",
                    model: null,
                    requestId: null,
                    intentKey: null,
                    intentConfidence: null,
                    isCancellation: { answered: false, probabilityTrue: null },
                    summary: msg,
                    events: [],
                    toolsRun: [],
                    evidence: [],
                    clarification: null,
                    createdCase: null,
                    createdDraft: null,
                    createdReminder: null,
                    error: {
                      code: "RATE_LIMITED",
                      message: msg,
                      retryable: true,
                    },
                    canRetry: true,
                    manualContinuationIntents: [
                      { intent: "warranty_check", label: "Check warranty" },
                      { intent: "claim_draft", label: "Prepare claim draft" },
                      { intent: "renewal_query", label: "Check renewals" },
                      {
                        intent: "cancellation_draft",
                        label: "Prepare cancellation draft",
                      },
                      { intent: "document_lookup", label: "Find documents" },
                      { intent: "create_reminder", label: "Create reminder" },
                    ],
                    durationMs: 0,
                    cooldownSeconds: retrySecs,
                  },
                }
              : t,
          ),
        );
        return;
      }

      if (!res.ok || !body.summary || !body.status) {
        const msg =
          typeof body.error === "string"
            ? body.error
            : "Unable to execute agent workflow.";
        setTurns((prev) =>
          prev.map((t) => (t.id === turnId ? { ...t, error: msg } : t)),
        );
        return;
      }

      const result = body as OrchestratorResponse;
      setLatestResult(result);
      if (result.cooldownSeconds > 0 && !params.manualIntent) {
        setCooldownLeft(result.cooldownSeconds);
      }
      setTurns((prev) =>
        prev.map((t) => (t.id === turnId ? { ...t, response: result } : t)),
      );
      setRecentRuns((prev) => [
        {
          id: result.runId ?? `run-${turnId}`,
          user_id: "",
          intent: result.intentKey ?? "classification_failed",
          execution_steps: [],
          decision_results: {},
          status: result.status,
          last_successful_stage: result.lastSuccessfulStage,
          error_code: result.error?.code ?? null,
          error_message: result.error?.message ?? null,
          started_at: new Date().toISOString(),
          completed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        ...prev.slice(0, 6),
      ]);
      if (result.createdDraft || result.createdReminder || result.createdCase) {
        router.refresh();
      }
    } catch {
      setTurns((prev) =>
        prev.map((t) =>
          t.id === turnId
            ? { ...t, error: "Network error reaching /api/ai/agent." }
            : t,
        ),
      );
    } finally {
      setRunning(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void executePrompt({ message: input });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void executePrompt({ message: input });
    }
  };

  const applySuggestedPrompt = (prompt: string) => {
    setInput(prompt);
    setStagedBanner(false);
    textareaRef.current?.focus();
  };

  const isBlocked = running || cooldownLeft > 0;

  return (
    <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(22rem,0.85fr)]">
      {/* Conversational Orchestrator Workspace */}
      <section
        aria-labelledby={`${inputId}-heading`}
        className="xt-glass xt-glass-agent relative flex min-w-0 flex-col overflow-hidden rounded-[1.75rem]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-xtrack-primary/20 blur-3xl"
        />

        <div className="relative flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-5 sm:px-6">
          <div className="flex min-w-0 items-start gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl border border-xtrack-primary/45 bg-xtrack-primary/25 text-xtrack-orange">
              <Sparkles aria-hidden="true" className="size-[1.1rem]" />
            </span>
            <div className="min-w-0">
              <h2 id={`${inputId}-heading`} className="xt-heading-3">
                Stateful Agent Orchestrator
              </h2>
              <p className="xt-caption mt-1 text-ink-muted">
                One central orchestrator routing into deterministic playbooks
                and Zod-validated, user-scoped tools.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={aiConfigured ? "success" : "warning"} dot>
              {aiConfigured ? "Connected · Decider V1.3" : "Manual mode (no key)"}
            </StatusBadge>
            {turns.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setTurns([]);
                  setLatestResult(null);
                }}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line bg-white/[0.04] px-3 text-xs font-medium text-ink-muted transition-colors hover:bg-white/[0.08] hover:text-ink"
              >
                <RotateCcw aria-hidden="true" className="size-3.5" />
                Clear
              </button>
            ) : null}
          </div>
        </div>

        <div className="relative border-b border-line bg-xtrack-midnight/40 px-5 py-3 sm:px-6">
          <p className="xt-caption text-ink-muted">
            Guardrails: <strong className="text-ink">1 Decider call/turn</strong>{" "}
            (10s cooldown, 5/min). No arbitrary tool names, SQL, emails, or
            external submissions. Subscriptions stay{" "}
            <strong className="text-ink">ACTIVE</strong> until you confirm
            cancellation.
          </p>
        </div>

        {/* Thread */}
        <div className="xt-scroll relative min-h-[22rem] flex-1 space-y-5 overflow-y-auto px-5 py-6 sm:px-6">
          {turns.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-6 text-center">
              <span className="inline-flex size-14 items-center justify-center rounded-2xl border border-line bg-xtrack-deep-teal/40 text-xtrack-orange">
                <Sparkles aria-hidden="true" className="size-6" />
              </span>
              <h3 className="xt-heading-3 mt-5">
                Start a bounded, evidence-first workflow
              </h3>
              <p className="xt-body-sm mt-2 max-w-md text-ink-muted">
                Ask about a broken product, warranty period, upcoming renewal,
                or cancellation draft. Every step reflects actual tool execution
                against your Supabase account.
              </p>

              <div className="mt-6 grid w-full max-w-xl gap-2.5 sm:grid-cols-2">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => applySuggestedPrompt(prompt)}
                    className="group flex items-center justify-between gap-3 rounded-2xl border border-line bg-white/[0.04] px-4 py-3 text-left text-sm font-medium text-ink-muted transition-colors duration-200 hover:border-xtrack-orange/45 hover:bg-white/[0.08] hover:text-ink"
                  >
                    <span>{prompt}</span>
                    <ArrowRight
                      aria-hidden="true"
                      className="size-4 shrink-0 text-ink-subtle transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-xtrack-orange"
                    />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <ol className="space-y-5" aria-label="Agent conversation log">
              {turns.map((turn) => (
                <li key={turn.id} className="space-y-3">
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-tr-md border border-xtrack-primary/50 bg-xtrack-primary/25 px-4 py-3">
                      <p className="xt-meta mb-1 text-[0.6rem] text-ink-subtle">
                        You · Turn #{turn.id}
                      </p>
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
                        {turn.prompt}
                      </p>
                    </div>
                  </div>

                  {turn.error ? (
                    <div className="flex justify-start">
                      <div
                        role="alert"
                        className="max-w-[92%] rounded-2xl rounded-tl-md border border-xtrack-orange/45 bg-xtrack-orange/12 px-4 py-3.5 text-sm text-ink"
                      >
                        <div className="flex items-start gap-2">
                          <CircleAlert
                            aria-hidden="true"
                            className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
                          />
                          <span>{turn.error}</span>
                        </div>
                      </div>
                    </div>
                  ) : turn.response ? (
                    <div className="flex justify-start">
                      <div className="w-full max-w-[95%] space-y-3 rounded-2xl rounded-tl-md border border-line bg-xtrack-midnight/80 px-4 py-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge
                            tone={STATE_TONE[turn.response.status] ?? "neutral"}
                            dot
                          >
                            {turn.response.status}
                          </StatusBadge>
                          {turn.response.intentKey ? (
                            <StatusBadge tone="info">
                              {turn.response.aiMode === "live"
                                ? `Decider: ${turn.response.intentKey}`
                                : `Manual: ${turn.response.intentKey}`}
                            </StatusBadge>
                          ) : null}
                          {turn.response.intentConfidence !== null ? (
                            <span className="xt-tabular text-xs text-ink-subtle">
                              {Math.round(turn.response.intentConfidence * 100)}%
                            </span>
                          ) : null}
                          <span className="xt-tabular text-xs text-ink-subtle">
                            {turn.response.durationMs}ms
                          </span>
                        </div>

                        <p className="text-sm leading-relaxed text-ink">
                          {turn.response.summary}
                        </p>

                        {/* Candidate disambiguation buttons (multiple matches) */}
                        {turn.response.clarification?.candidates &&
                        turn.response.clarification.candidates.length > 0 ? (
                          <div className="rounded-2xl border border-xtrack-orange/35 bg-xtrack-orange/[0.07] p-3.5">
                            <p className="text-xs font-semibold text-ink">
                              {turn.response.clarification.title}
                            </p>
                            <p className="xt-caption mt-1 text-ink-muted">
                              {turn.response.clarification.question}
                            </p>
                            <div className="mt-3 grid gap-2 sm:grid-cols-2">
                              {turn.response.clarification.candidates.map(
                                (candidate) => (
                                  <button
                                    key={candidate.id}
                                    type="button"
                                    disabled={running}
                                    onClick={() =>
                                      void executePrompt({
                                        message: turn.prompt,
                                        selectedVaultItemId: candidate.id,
                                        manualIntent:
                                          turn.response?.intentKey ??
                                          "warranty_check",
                                        displayLabel: `Selected: ${candidate.name}`,
                                      })
                                    }
                                    className="flex flex-col rounded-xl border border-line bg-white/[0.05] px-3 py-2 text-left text-xs transition-colors hover:border-xtrack-orange/50 hover:bg-white/[0.1]"
                                  >
                                    <span className="font-semibold text-ink">
                                      {candidate.name}
                                    </span>
                                    <span className="text-ink-subtle">
                                      {candidate.merchant ?? candidate.itemType} ·{" "}
                                      {candidate.readinessLabel}
                                    </span>
                                  </button>
                                ),
                              )}
                            </div>
                          </div>
                        ) : null}

                        {/* Created draft preview */}
                        {turn.response.createdDraft ? (
                          <div className="rounded-2xl border border-xtrack-primary/50 bg-xtrack-primary/15 p-3.5 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="flex items-center gap-1.5 font-semibold text-ink">
                                <FilePenLine
                                  aria-hidden="true"
                                  className="size-3.5 text-xtrack-orange"
                                />
                                {turn.response.createdDraft.subject}
                              </p>
                              <StatusBadge tone="warning">
                                {turn.response.createdDraft.status}
                              </StatusBadge>
                            </div>
                            <p className="mt-1.5 line-clamp-4 whitespace-pre-wrap text-ink-muted">
                              {turn.response.createdDraft.draftContent}
                            </p>
                            <div className="mt-2.5 flex flex-wrap gap-3">
                              <Link
                                href="/drafts"
                                className="font-semibold text-xtrack-orange hover:underline"
                              >
                                Review, approve or export in Draft Center →
                              </Link>
                            </div>
                          </div>
                        ) : null}

                        {/* Created reminder notice */}
                        {turn.response.createdReminder ? (
                          <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-white/[0.04] px-3 py-2 text-xs text-ink-muted">
                            <span className="flex items-center gap-1.5">
                              <Bell
                                aria-hidden="true"
                                className="size-3.5 text-xtrack-orange"
                              />
                              In-app reminder scheduled for{" "}
                              {formatDate(
                                turn.response.createdReminder.scheduledFor.slice(
                                  0,
                                  10,
                                ),
                              )}
                            </span>
                            <Link
                              href="/timeline"
                              className="font-semibold text-xtrack-orange hover:underline"
                            >
                              Timeline →
                            </Link>
                          </div>
                        ) : null}

                        {/* Failure recovery: retry + manual continuation */}
                        {turn.response.status === "FAILED" ? (
                          <div className="rounded-2xl border border-xtrack-orange/40 bg-xtrack-orange/[0.09] p-3.5 text-xs">
                            <p className="font-semibold text-ink">
                              Last successful stage:{" "}
                              {turn.response.lastSuccessfulStage ?? "RECEIVED"}
                            </p>
                            <div className="mt-2.5 flex flex-wrap gap-2">
                              {turn.response.canRetry ? (
                                <SecondaryButton
                                  size="sm"
                                  disabled={running || cooldownLeft > 0}
                                  onClick={() =>
                                    void executePrompt({ message: turn.prompt })
                                  }
                                >
                                  {cooldownLeft > 0
                                    ? `Retry in ${cooldownLeft}s`
                                    : "Retry with Decider"}
                                </SecondaryButton>
                              ) : null}
                              {turn.response.manualContinuationIntents.map(
                                (option) => (
                                  <button
                                    key={option.intent}
                                    type="button"
                                    disabled={running}
                                    onClick={() =>
                                      void executePrompt({
                                        message: turn.prompt,
                                        manualIntent: option.intent,
                                        displayLabel: `${option.label}: ${turn.prompt}`,
                                      })
                                    }
                                    className="rounded-full border border-line bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-xtrack-orange/45 hover:bg-white/[0.1]"
                                  >
                                    {option.label}
                                  </button>
                                ),
                              )}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-start">
                      <div className="inline-flex items-center gap-2 rounded-2xl border border-line bg-xtrack-midnight/60 px-4 py-3 text-sm text-ink-muted">
                        <LoaderCircle className="size-4 animate-spin text-xtrack-orange" />
                        Running orchestrator playbook…
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="relative border-t border-line bg-xtrack-midnight/45 p-4 sm:p-5"
        >
          {stagedBanner ? (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-xtrack-orange/35 bg-xtrack-orange/[0.08] px-3 py-2 text-xs text-ink-muted">
              <span>Prompt pre-filled. Review it before running.</span>
              <button
                type="button"
                aria-label="Dismiss notice"
                onClick={() => setStagedBanner(false)}
                className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-ink-subtle hover:bg-white/[0.08] hover:text-ink"
              >
                <X aria-hidden="true" className="size-3.5" />
              </button>
            </div>
          ) : null}

          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="xt-meta mr-0.5 text-[0.6rem] text-ink-subtle">
              Suggested
            </span>
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => applySuggestedPrompt(prompt)}
                className="rounded-full border border-line bg-white/[0.04] px-3 py-1 text-xs font-medium text-ink-muted transition-colors hover:border-xtrack-orange/45 hover:bg-white/[0.08] hover:text-ink"
              >
                {prompt}
              </button>
            ))}
          </div>

          <label htmlFor={inputId} className="sr-only">
            Message XTrack AI Agent
          </label>
          <textarea
            ref={textareaRef}
            id={inputId}
            rows={3}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="e.g. My wireless headphones have stopped working on the left side. Check my warranty."
            className="xt-input resize-none text-sm"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="xt-caption text-ink-subtle">
              {cooldownLeft > 0
                ? `Cooldown active (${cooldownLeft}s) for OpenRouter rate-limit protection.`
                : "Press Enter to run. Manual workflow continuation bypasses API limits."}
            </p>
            <PrimaryButton
              type="submit"
              icon={
                running ? (
                  <LoaderCircle className="animate-spin" />
                ) : (
                  <CornerDownLeft />
                )
              }
              iconPosition="right"
              disabled={input.trim().length < 2 || isBlocked}
            >
              {running
                ? "Running…"
                : cooldownLeft > 0
                  ? `Wait ${cooldownLeft}s`
                  : "Run workflow"}
            </PrimaryButton>
          </div>
        </form>
      </section>

      {/* Side Execution Trace & Evidence Column */}
      <div className="flex min-w-0 flex-col gap-5 xl:sticky xl:top-28 xl:self-start">
        <FloatingAgentPanel title="Agent activity" eyebrow="Live trace">
          <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
            <span className="xt-caption text-ink-muted">State machine</span>
            <StatusBadge
              tone={
                running
                  ? "info"
                  : latestResult
                    ? (STATE_TONE[latestResult.status] ?? "neutral")
                    : "neutral"
              }
              dot
            >
              {running ? "RUNNING" : (latestResult?.status ?? "IDLE")}
            </StatusBadge>
          </div>

          {!latestResult || latestResult.events.length === 0 ? (
            <p className="mt-3 text-xs text-ink-muted">
              Only actual application execution steps appear here after a run.
              No hidden reasoning is fabricated.
            </p>
          ) : (
            <ol className="mt-3 space-y-2.5 text-xs">
              {latestResult.events.map((ev) => (
                <li key={ev.id} className="flex items-start gap-2">
                  <EventIcon status={ev.status} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">{ev.label}</span>
                      <span className="xt-tabular shrink-0 text-[0.65rem] text-ink-subtle">
                        {ev.durationMs}ms
                      </span>
                    </div>
                    <p className="text-ink-muted">{ev.detail}</p>
                    {ev.tool ? (
                      <p className="font-mono text-[0.65rem] text-ink-subtle">
                        tool: {ev.tool}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </FloatingAgentPanel>

        <WorkspacePanel
          title="Tools executed"
          description="Registered application tools actually invoked on the last run."
          icon={Wrench}
          action={
            <StatusBadge tone="neutral">
              {latestResult?.toolsRun.length ?? 0} ran
            </StatusBadge>
          }
        >
          {!latestResult || latestResult.toolsRun.length === 0 ? (
            <p className="xt-caption text-ink-muted">No tools executed yet.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {latestResult.toolsRun.map((tool, idx) => (
                <StatusBadge key={`${tool}-${idx}`} tone="info">
                  {tool}
                </StatusBadge>
              ))}
            </div>
          )}
        </WorkspacePanel>

        <WorkspacePanel
          title="Evidence previews"
          description="Real records retrieved from your vault and documents."
          icon={FileText}
          action={
            <StatusBadge tone="neutral">
              {latestResult?.evidence.length ?? 0}
            </StatusBadge>
          }
        >
          {!latestResult || latestResult.evidence.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line px-4 py-5 text-center">
              <FileSearch
                aria-hidden="true"
                className="mx-auto size-5 text-ink-subtle"
              />
              <p className="mt-2.5 text-sm font-medium text-ink">
                No evidence retrieved yet
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {latestResult.evidence.map((item) => (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className="block rounded-2xl border border-line bg-white/[0.03] p-3 transition-colors hover:bg-white/[0.06]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-ink">
                        {item.title}
                      </p>
                      <StatusBadge tone="info">{item.status}</StatusBadge>
                    </div>
                    <p className="xt-caption mt-1 text-ink-muted">
                      {item.detail}
                    </p>
                    {item.pageNumber != null || item.span ? (
                      <p className="xt-caption mt-1 text-[0.7rem] text-ink-subtle">
                        {item.pageNumber != null
                          ? `Page ${item.pageNumber}`
                          : ""}
                        {item.span
                          ? ` · Span [${item.span[0]}, ${item.span[1]}]`
                          : ""}
                      </p>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </WorkspacePanel>

        {latestResult?.clarification &&
        !(
          latestResult.clarification.candidates &&
          latestResult.clarification.candidates.length > 0
        ) ? (
          <WorkspacePanel title="Clarification needed" icon={CircleHelp}>
            <div className="rounded-2xl border border-xtrack-orange/35 bg-xtrack-orange/[0.07] p-3.5">
              <p className="flex items-start gap-2 text-sm font-semibold text-ink">
                <ShieldQuestion
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
                />
                <span>{latestResult.clarification.title}</span>
              </p>
              <p className="xt-caption mt-1 text-ink-muted">
                {latestResult.clarification.question}
              </p>
              {latestResult.clarification.href ? (
                <div className="mt-2.5">
                  <SecondaryButton
                    href={latestResult.clarification.href}
                    size="sm"
                  >
                    {latestResult.clarification.cta ?? "Open details"}
                  </SecondaryButton>
                </div>
              ) : null}
            </div>
          </WorkspacePanel>
        ) : null}

        {recentRuns.length > 0 ? (
          <WorkspacePanel title="Persisted run history" icon={Sparkles}>
            <ul className="divide-y divide-line text-xs">
              {recentRuns.slice(0, 6).map((run) => (
                <li
                  key={run.id}
                  className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{run.intent}</p>
                    <p className="xt-tabular text-[0.65rem] text-ink-subtle">
                      {formatDate(run.started_at.slice(0, 10))}
                    </p>
                  </div>
                  <StatusBadge tone={STATE_TONE[run.status] ?? "neutral"}>
                    {run.status}
                  </StatusBadge>
                </li>
              ))}
            </ul>
          </WorkspacePanel>
        ) : null}
      </div>
    </div>
  );
}

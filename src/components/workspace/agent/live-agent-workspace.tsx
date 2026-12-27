"use client";

import {
  Archive,
  ArrowRight,
  CalendarClock,
  CircleAlert,
  CircleHelp,
  CornerDownLeft,
  FilePenLine,
  FileSearch,
  FileText,
  LoaderCircle,
  RotateCcw,
  ShieldQuestion,
  Sparkles,
  TriangleAlert,
  Wrench,
  X,
  type LucideIcon,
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
  AgentClarificationCard,
  AgentEvidenceItem,
  AgentToolExecution,
} from "@/app/api/ai/agent/route";
import { PrimaryButton, SecondaryButton } from "@/components/ui/button";
import { FloatingAgentPanel } from "@/components/ui/floating-agent-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { WorkspacePanel } from "@/components/workspace/panel";
import { SUGGESTED_PROMPTS, takeAgentPrompt } from "@/lib/agent-prompt";
import { formatDate } from "@/lib/format";
import type { AgentRunRow } from "@/lib/supabase/database.types";

interface AgentTurnResponse {
  aiMode: "live" | "fallback" | "unconfigured";
  model: string | null;
  requestId: string | null;
  intentKey: string;
  intentAnswered: boolean;
  intentConfidence: number | null;
  isCancellation: {
    answered: boolean;
    probabilityTrue: number | null;
  };
  aiWarning: string | null;
  summary: string;
  tools: AgentToolExecution[];
  evidence: AgentEvidenceItem[];
  clarifications: AgentClarificationCard[];
  durationMs: number;
  cooldownSeconds: number;
}

interface ConversationTurn {
  id: number;
  prompt: string;
  response?: AgentTurnResponse;
  error?: string;
}

const TOOL_ICONS: Record<AgentToolExecution["id"], LucideIcon> = {
  vault_lookup: Archive,
  evidence_search: FileSearch,
  deadline_check: CalendarClock,
  draft_builder: FilePenLine,
};

const DEFAULT_TOOLS: Array<{
  id: AgentToolExecution["id"];
  label: string;
  description: string;
}> = [
  {
    id: "vault_lookup",
    label: "Vault lookup",
    description: "Reads your products and subscriptions under RLS.",
  },
  {
    id: "evidence_search",
    label: "Document evidence search",
    description: "Reads your uploaded documents and evidence rows.",
  },
  {
    id: "deadline_check",
    label: "Timeline deadline check",
    description: "Checks upcoming deadlines and 30-day renewals.",
  },
  {
    id: "draft_builder",
    label: "Draft builder",
    description: "Never runs automatically. Opens Draft Center for review.",
  },
];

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
  const [latestResult, setLatestResult] = useState<AgentTurnResponse | null>(
    null,
  );
  const [recentRuns, setRecentRuns] = useState<AgentRunRow[]>(initialRuns);

  // Pick up any prompt staged from Overview, Vault, or Draft Center without auto-sending.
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

  // Tick down the rate-limit cooldown timer safely in the browser.
  useEffect(() => {
    if (cooldownLeft <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownLeft]);

  const submitPrompt = async () => {
    const trimmed = input.trim();
    if (!trimmed || running || cooldownLeft > 0) return;

    const turnId = nextTurnId.current++;
    setTurns((prev) => [...prev, { id: turnId, prompt: trimmed }]);
    setInput("");
    setStagedBanner(false);
    setRunning(true);

    try {
      const res = await fetch("/api/ai/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed }),
      });

      if (res.status === 401) {
        router.push("/login?reason=session-expired&next=/agent");
        return;
      }

      const body = (await res.json()) as Partial<AgentTurnResponse> & {
        error?: string;
        retryAfterSeconds?: number;
      };

      if (res.status === 429) {
        if (typeof body.retryAfterSeconds === "number") {
          setCooldownLeft(Math.max(1, body.retryAfterSeconds));
        }
        setTurns((prev) =>
          prev.map((t) =>
            t.id === turnId
              ? {
                  ...t,
                  error:
                    body.error ??
                    "Rate limit reached. Wait a few seconds before trying again.",
                }
              : t,
          ),
        );
        return;
      }

      if (!res.ok || !body.summary || !body.tools) {
        setTurns((prev) =>
          prev.map((t) =>
            t.id === turnId
              ? { ...t, error: body.error ?? "Unable to process request." }
              : t,
          ),
        );
        return;
      }

      const result = body as AgentTurnResponse;
      setLatestResult(result);
      setCooldownLeft(Math.max(1, result.cooldownSeconds || 10));
      setTurns((prev) =>
        prev.map((t) => (t.id === turnId ? { ...t, response: result } : t)),
      );
      setRecentRuns((prev) => [
        {
          id: result.requestId ?? `local-${turnId}`,
          user_id: "",
          intent: result.intentKey,
          execution_steps: [],
          decision_results: {},
          status: "completed",
          started_at: new Date().toISOString(),
          completed_at: new Date().toISOString(),
        },
        ...prev.slice(0, 4),
      ]);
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
    void submitPrompt();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitPrompt();
    }
  };

  const applySuggestedPrompt = (prompt: string) => {
    setInput(prompt);
    setStagedBanner(false);
    textareaRef.current?.focus();
  };

  const isBlocked = running || cooldownLeft > 0;

  return (
    <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(21rem,0.85fr)]">
      {/* Conversational Workspace */}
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
                Conversation workspace
              </h2>
              <p className="xt-caption mt-1 text-ink-muted">
                Powered by Perplexity Decider V1.3 and grounded strictly in your
                Supabase records.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={aiConfigured ? "success" : "warning"} dot>
              {aiConfigured ? "Connected · Decider V1.3" : "API key missing"}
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

        {/* Honest rate-limit notice */}
        <div className="relative border-b border-line bg-xtrack-midnight/40 px-5 py-3 sm:px-6">
          <p className="xt-caption text-ink-muted">
            Rate-limit guard: <strong className="text-ink">1 call per turn</strong>{" "}
            (no burst retries), <strong className="text-ink">10s cooldown</strong>,{" "}
            max 5 requests/min per account. Falls back to direct vault lookup if
            OpenRouter returns 429.
          </p>
        </div>

        {/* Thread */}
        <div className="xt-scroll relative min-h-[20rem] flex-1 space-y-5 overflow-y-auto px-5 py-6 sm:px-6">
          {turns.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-6 text-center">
              <span className="inline-flex size-14 items-center justify-center rounded-2xl border border-line bg-xtrack-deep-teal/40 text-xtrack-orange">
                <Sparkles aria-hidden="true" className="size-6" />
              </span>
              <h3 className="xt-heading-3 mt-5">
                Ask about your vault, warranties, or renewals
              </h3>
              <p className="xt-body-sm mt-2 max-w-md text-ink-muted">
                Perplexity Decider classifies your intent and cancellation flag,
                then XTrack runs real RLS-scoped lookups against your Supabase
                tables. Nothing is ever fabricated or modified automatically.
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
                        You · Prompt #{turn.id}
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
                      <div className="max-w-[92%] space-y-2.5 rounded-2xl rounded-tl-md border border-line bg-xtrack-midnight/75 px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge
                            tone={
                              turn.response.aiMode === "live"
                                ? "success"
                                : "warning"
                            }
                            dot
                          >
                            {turn.response.aiMode === "live"
                              ? `Decider: ${turn.response.intentKey}`
                              : `Fallback: ${turn.response.intentKey}`}
                          </StatusBadge>
                          {turn.response.intentConfidence !== null ? (
                            <span className="xt-tabular text-xs text-ink-subtle">
                              Confidence{" "}
                              {Math.round(turn.response.intentConfidence * 100)}%
                            </span>
                          ) : null}
                          <span className="xt-tabular text-xs text-ink-subtle">
                            {turn.response.durationMs}ms
                          </span>
                        </div>

                        {turn.response.aiWarning ? (
                          <p className="flex items-start gap-2 rounded-xl border border-xtrack-orange/35 bg-xtrack-orange/[0.08] px-3 py-2 text-xs text-ink-muted">
                            <TriangleAlert
                              aria-hidden="true"
                              className="mt-0.5 size-3.5 shrink-0 text-xtrack-orange"
                            />
                            <span>{turn.response.aiWarning}</span>
                          </p>
                        ) : null}

                        <p className="text-sm leading-relaxed text-ink">
                          {turn.response.summary}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <Link
                            href="/vault"
                            className="text-xs font-semibold text-xtrack-orange hover:underline"
                          >
                            Open My Vault
                          </Link>
                          <Link
                            href="/documents"
                            className="text-xs font-medium text-ink-muted hover:text-ink hover:underline"
                          >
                            Documents
                          </Link>
                          <Link
                            href="/timeline"
                            className="text-xs font-medium text-ink-muted hover:text-ink hover:underline"
                          >
                            Timeline
                          </Link>
                          <Link
                            href="/drafts"
                            className="text-xs font-medium text-ink-muted hover:text-ink hover:underline"
                          >
                            Draft Center
                          </Link>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-start">
                      <div className="inline-flex items-center gap-2 rounded-2xl border border-line bg-xtrack-midnight/60 px-4 py-3 text-sm text-ink-muted">
                        <LoaderCircle className="size-4 animate-spin text-xtrack-orange" />
                        Classifying intent and querying your vault…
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
              <span>
                Prompt pre-filled from another screen. Review it before running.
              </span>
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
            placeholder="Ask about a warranty, upcoming renewal, or missing document…"
            className="xt-input resize-none text-sm"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="xt-caption text-ink-subtle">
              {cooldownLeft > 0
                ? `Cooldown active (${cooldownLeft}s) to stay within rate limits.`
                : "Press Enter to run, Shift+Enter for a new line. Max 1 API call per turn."}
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
                  : "Run check"}
            </PrimaryButton>
          </div>
        </form>
      </section>

      {/* Side inspection column */}
      <div className="flex min-w-0 flex-col gap-5 xl:sticky xl:top-28 xl:self-start">
        <FloatingAgentPanel title="Agent execution panel" eyebrow="Run status">
          <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
            <span className="xt-caption text-ink-muted">Runtime state</span>
            <StatusBadge
              tone={
                running
                  ? "info"
                  : latestResult?.aiMode === "live"
                    ? "success"
                    : latestResult?.aiMode === "fallback"
                      ? "warning"
                      : "neutral"
              }
              dot
            >
              {running
                ? "Running"
                : latestResult?.aiMode === "live"
                  ? "Completed · Live"
                  : latestResult?.aiMode === "fallback"
                    ? "Fallback used"
                    : "Idle"}
            </StatusBadge>
          </div>
          <dl className="mt-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-subtle">Model</dt>
              <dd className="max-w-[60%] truncate font-medium text-ink">
                {latestResult?.model ?? "perplexity/pplx-decider-v1.3:free"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-subtle">Last request ID</dt>
              <dd className="max-w-[60%] truncate font-mono text-[0.7rem] text-ink-muted">
                {latestResult?.requestId ?? "None"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-subtle">Intent</dt>
              <dd className="font-semibold text-ink">
                {latestResult?.intentKey ?? "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-subtle">Cancellation flag</dt>
              <dd className="xt-tabular text-ink-muted">
                {latestResult?.isCancellation.answered &&
                latestResult.isCancellation.probabilityTrue !== null
                  ? `${Math.round(latestResult.isCancellation.probabilityTrue * 100)}%`
                  : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-subtle">Latency</dt>
              <dd className="xt-tabular text-ink-muted">
                {latestResult ? `${latestResult.durationMs}ms` : "—"}
              </dd>
            </div>
          </dl>
        </FloatingAgentPanel>

        <WorkspacePanel
          title="Tool execution status"
          description="Actual Supabase RLS reads performed on the last run."
          icon={Wrench}
          action={
            <StatusBadge tone="neutral">
              {latestResult
                ? `${latestResult.tools.filter((t) => t.status === "ran").length} ran`
                : "0 ran"}
            </StatusBadge>
          }
        >
          <ul className="divide-y divide-line">
            {(latestResult?.tools ?? DEFAULT_TOOLS).map((tool) => {
              const Icon = TOOL_ICONS[tool.id];
              const ran = "status" in tool && tool.status === "ran";
              return (
                <li
                  key={tool.id}
                  className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-line bg-white/[0.04] text-ink-subtle">
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink">
                        {tool.label}
                      </p>
                      <p className="xt-caption text-ink-subtle">
                        {"summary" in tool ? tool.summary : tool.description}
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    tone={ran ? "success" : "neutral"}
                    className="shrink-0"
                  >
                    {ran ? `${tool.rowCount} rows` : "Not run"}
                  </StatusBadge>
                </li>
              );
            })}
          </ul>
        </WorkspacePanel>

        <WorkspacePanel
          title="Retrieved evidence"
          description="Real records matched from your vault and documents."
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
              <p className="xt-caption mt-1 text-ink-muted">
                Submit a prompt to inspect matching vault items, documents, and
                evidence spans.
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
                        {item.pageNumber != null ? `Page ${item.pageNumber}` : ""}
                        {item.span
                          ? ` · Chars ${item.span[0]}–${item.span[1]}`
                          : ""}
                      </p>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </WorkspacePanel>

        <WorkspacePanel
          title="Clarification cards"
          description="Ambiguities or unconfirmed records from your account."
          icon={CircleHelp}
          action={
            <StatusBadge
              tone={
                (latestResult?.clarifications.length ?? 0) > 0
                  ? "warning"
                  : "neutral"
              }
            >
              {latestResult?.clarifications.length ?? 0}
            </StatusBadge>
          }
        >
          {!latestResult || latestResult.clarifications.length === 0 ? (
            <p className="xt-caption text-ink-muted">
              No active clarifications returned from your last check.
            </p>
          ) : (
            <div className="space-y-2.5">
              {latestResult.clarifications.map((card) => (
                <div
                  key={card.id}
                  className="rounded-2xl border border-xtrack-orange/35 bg-xtrack-orange/[0.07] p-3.5"
                >
                  <p className="flex items-start gap-2 text-sm font-semibold text-ink">
                    <ShieldQuestion
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
                    />
                    <span>{card.title}</span>
                  </p>
                  <p className="xt-caption mt-1 text-ink-muted">
                    {card.description}
                  </p>
                  <div className="mt-2.5">
                    <SecondaryButton href={card.href} size="sm">
                      {card.cta}
                    </SecondaryButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </WorkspacePanel>

        {recentRuns.length > 0 ? (
          <WorkspacePanel title="Recent runs" icon={Sparkles}>
            <ul className="divide-y divide-line text-xs">
              {recentRuns.slice(0, 5).map((run) => (
                <li
                  key={run.id}
                  className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                >
                  <span className="truncate font-medium text-ink">
                    {run.intent}
                  </span>
                  <span className="xt-tabular shrink-0 text-ink-subtle">
                    {formatDate(run.started_at.slice(0, 10))}
                  </span>
                </li>
              ))}
            </ul>
          </WorkspacePanel>
        ) : null}
      </div>
    </div>
  );
}

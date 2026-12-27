"use client";

import {
  Archive,
  ArrowRight,
  CalendarClock,
  CircleHelp,
  CornerDownLeft,
  FilePenLine,
  FileSearch,
  FileText,
  Info,
  RotateCcw,
  ShieldQuestion,
  Sparkles,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";

import { SecondaryButton, PrimaryButton } from "@/components/ui/button";
import { FloatingAgentPanel } from "@/components/ui/floating-agent-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { WorkspacePanel } from "@/components/workspace/panel";
import { SUGGESTED_PROMPTS, takeAgentPrompt } from "@/lib/agent-prompt";
import { cn } from "@/lib/utils";

interface LocalPromptEntry {
  id: number;
  text: string;
}

interface ToolSlot {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
}

const TOOL_SLOTS: ToolSlot[] = [
  {
    id: "vault-lookup",
    label: "Vault lookup",
    description: "Reads confirmed product and subscription records.",
    icon: Archive,
  },
  {
    id: "evidence-search",
    label: "Document evidence search",
    description: "Finds matching receipts, invoices, and warranty cards.",
    icon: FileSearch,
  },
  {
    id: "timeline-check",
    label: "Timeline deadline check",
    description: "Reviews warranty end dates and cancellation cutoffs.",
    icon: CalendarClock,
  },
  {
    id: "draft-builder",
    label: "Draft builder",
    description: "Prepares claim or cancellation drafts for your review.",
    icon: FilePenLine,
  },
];

const CLOUD_CHOICES = [
  { id: "notice", label: "$8.99 / month (renewal notice)" },
  { id: "statement", label: "$9.99 / month (card statement)" },
  { id: "unsure", label: "Need to check the provider" },
] as const;

export function AgentWorkspace() {
  const inputId = useId();
  const nextEntryId = useRef(1);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [input, setInput] = useState("");
  const [stagedBanner, setStagedBanner] = useState(false);
  const [entries, setEntries] = useState<LocalPromptEntry[]>([]);
  const [cloudChoice, setCloudChoice] = useState<string | null>(null);
  const [receiptChoice, setReceiptChoice] = useState<string | null>(null);

  // Pick up any prompt staged from Overview, Vault, or Draft Center.
  // Scheduling on the next frame avoids synchronous setState in an effect
  // and prevents StrictMode double-mounts from consuming the prompt early.
  // With cacheComponents Activity preserving state, this effect re-runs when
  // the user navigates back to /agent.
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

  const submitPrompt = () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    const entry: LocalPromptEntry = {
      id: nextEntryId.current++,
      text: trimmed,
    };
    setEntries((previous) => [...previous, entry]);
    setInput("");
    setStagedBanner(false);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitPrompt();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submitPrompt();
    }
  };

  const applySuggestedPrompt = (prompt: string) => {
    setInput(prompt);
    setStagedBanner(false);
    textareaRef.current?.focus();
  };

  const reusePrompt = (text: string) => {
    setInput(text);
    textareaRef.current?.focus();
  };

  const clearEntries = () => {
    setEntries([]);
    setStagedBanner(false);
  };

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
                Compose prompts and review how requests stay grounded in
                evidence. Nothing is sent in this preview.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="warning" dot>
              Agent not connected
            </StatusBadge>
            {entries.length > 0 ? (
              <button
                type="button"
                onClick={clearEntries}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line bg-white/[0.04] px-3 text-xs font-medium text-ink-muted transition-colors hover:bg-white/[0.08] hover:text-ink"
              >
                <RotateCcw aria-hidden="true" className="size-3.5" />
                Clear
              </button>
            ) : null}
          </div>
        </div>

        {/* Honest preview disclaimer */}
        <div className="relative border-b border-line bg-xtrack-midnight/40 px-5 py-3 sm:px-6">
          <p className="flex items-start gap-2.5 text-xs leading-relaxed text-ink-muted">
            <Info
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
            />
            <span>
              No AI model, tool runner, or reasoning trace is connected in this
              interface preview. Prompts you stage stay in this browser tab only
              and do not query any vault records.
            </span>
          </p>
        </div>

        {/* Thread / Empty state */}
        <div className="xt-scroll relative min-h-[20rem] flex-1 space-y-5 overflow-y-auto px-5 py-6 sm:px-6">
          {entries.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-6 text-center">
              <span className="inline-flex size-14 items-center justify-center rounded-2xl border border-line bg-xtrack-deep-teal/40 text-xtrack-orange">
                <Sparkles aria-hidden="true" className="size-6" />
              </span>
              <h3 className="xt-heading-3 mt-5">
                Start with a question about your vault
              </h3>
              <p className="xt-body-sm mt-2 max-w-md text-ink-muted">
                Choose a suggested prompt below to load it into the composer, or
                type your own request. When the agent backend is connected, it
                will retrieve evidence documents and show every tool call on the
                right.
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
            <ol className="space-y-5" aria-label="Local prompt preview log">
              {entries.map((entry) => (
                <li key={entry.id} className="space-y-3">
                  {/* User message */}
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-tr-md border border-xtrack-primary/50 bg-xtrack-primary/25 px-4 py-3">
                      <p className="xt-meta mb-1 text-[0.6rem] text-ink-subtle">
                        You · Prompt #{entry.id}
                      </p>
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
                        {entry.text}
                      </p>
                    </div>
                  </div>

                  {/* Honest system notice (never fake AI reasoning or response) */}
                  <div className="flex justify-start">
                    <div className="max-w-[92%] rounded-2xl rounded-tl-md border border-xtrack-orange/35 bg-xtrack-midnight/70 px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge tone="neutral">Not sent</StatusBadge>
                        <span className="text-xs font-medium text-ink-muted">
                          Agent service unavailable in preview
                        </span>
                      </div>
                      <p className="xt-caption mt-2 text-ink-muted">
                        This prompt was added locally in your browser tab. No
                        model generated a reply, no reasoning steps were
                        created, and no tools executed.
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => reusePrompt(entry.text)}
                          className="text-xs font-semibold text-xtrack-orange hover:underline"
                        >
                          Load back into composer
                        </button>
                        <span aria-hidden="true" className="text-ink-subtle">
                          ·
                        </span>
                        <Link
                          href="/vault"
                          className="text-xs font-medium text-ink-muted hover:text-ink hover:underline"
                        >
                          Browse My Vault
                        </Link>
                        <span aria-hidden="true" className="text-ink-subtle">
                          ·
                        </span>
                        <Link
                          href="/documents"
                          className="text-xs font-medium text-ink-muted hover:text-ink hover:underline"
                        >
                          Open Documents
                        </Link>
                      </div>
                    </div>
                  </div>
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
                Prompt pre-filled from another screen. Review or edit it —
                nothing was sent automatically.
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
              Local preview only. Press Enter to stage in this tab, Shift+Enter
              for a new line.
            </p>
            <PrimaryButton
              type="submit"
              icon={<CornerDownLeft />}
              iconPosition="right"
              disabled={input.trim().length === 0}
            >
              Stage prompt
            </PrimaryButton>
          </div>
        </form>
      </section>

      {/* Side inspection column */}
      <div className="flex min-w-0 flex-col gap-5 xl:sticky xl:top-28 xl:self-start">
        {/* Agent execution panel */}
        <FloatingAgentPanel title="Agent execution panel" eyebrow="Run status">
          <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
            <span className="xt-caption text-ink-muted">Runtime state</span>
            <StatusBadge tone="neutral" dot>
              Idle · Not connected
            </StatusBadge>
          </div>
          <dl className="mt-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-subtle">Prompts staged locally</dt>
              <dd className="xt-tabular font-semibold text-ink">
                {entries.length}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-subtle">Model runs executed</dt>
              <dd className="xt-tabular font-semibold text-ink">0</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-subtle">Session storage</dt>
              <dd className="font-medium text-ink-muted">Browser tab only</dd>
            </div>
          </dl>
          <p className="xt-caption mt-4 rounded-xl border border-line bg-white/[0.03] px-3 py-2.5 text-ink-muted">
            No run is active. This panel will not show simulated steps or
            fabricated reasoning while the backend is disconnected.
          </p>
        </FloatingAgentPanel>

        {/* Tool execution status */}
        <WorkspacePanel
          title="Tool execution status"
          description="Live status for each agent tool when connected."
          icon={Wrench}
          action={<StatusBadge tone="neutral">0 ran</StatusBadge>}
        >
          <ul className="divide-y divide-line">
            {TOOL_SLOTS.map((tool) => {
              const Icon = tool.icon;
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
                        {tool.description}
                      </p>
                    </div>
                  </div>
                  <StatusBadge tone="neutral" className="shrink-0">
                    Not run
                  </StatusBadge>
                </li>
              );
            })}
          </ul>
        </WorkspacePanel>

        {/* Retrieved evidence panel */}
        <WorkspacePanel
          title="Retrieved evidence"
          description="Documents and page citations returned by the current run."
          icon={FileText}
          action={<StatusBadge tone="neutral">Empty</StatusBadge>}
        >
          <div className="rounded-2xl border border-dashed border-line px-4 py-5 text-center">
            <FileSearch
              aria-hidden="true"
              className="mx-auto size-5 text-ink-subtle"
            />
            <p className="mt-2.5 text-sm font-medium text-ink">
              No evidence retrieved
            </p>
            <p className="xt-caption mt-1 text-ink-muted">
              No documents have been fetched in this preview. Once connected,
              cited receipts and warranty cards will appear here.
            </p>
            <div className="mt-4">
              <SecondaryButton href="/documents" size="sm">
                Browse sample documents
              </SecondaryButton>
            </div>
          </div>
        </WorkspacePanel>

        {/* Clarification cards */}
        <WorkspacePanel
          title="Clarification cards"
          description="Preview templates showing how XTrack asks before guessing."
          icon={CircleHelp}
          action={<StatusBadge tone="neutral">Sample UI</StatusBadge>}
        >
          <div className="space-y-3">
            {/* Sample card 1: Cloud Backup conflict */}
            <div className="rounded-2xl border border-xtrack-orange/35 bg-xtrack-orange/[0.06] p-4">
              <div className="flex items-start gap-2.5">
                <ShieldQuestion
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
                />
                <div className="min-w-0">
                  <p className="xt-meta text-[0.6rem] text-xtrack-orange">
                    Sample conflict prompt · Cloud Backup
                  </p>
                  <p className="mt-1 text-sm font-semibold text-ink">
                    Which billing amount is current?
                  </p>
                  <p className="xt-caption mt-1 text-ink-muted">
                    Demo renewal notice shows $8.99/month, while a linked card
                    statement note shows $9.99/month.
                  </p>
                </div>
              </div>
              <div className="mt-3 space-y-1.5">
                {CLOUD_CHOICES.map((choice) => {
                  const selected = cloudChoice === choice.id;
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setCloudChoice(selected ? null : choice.id)
                      }
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors",
                        selected
                          ? "border-xtrack-orange/70 bg-xtrack-orange/15 text-ink"
                          : "border-line bg-xtrack-midnight/45 text-ink-muted hover:bg-white/[0.06] hover:text-ink",
                      )}
                    >
                      <span>{choice.label}</span>
                      {selected ? (
                        <span className="text-[0.65rem] font-semibold text-xtrack-orange">
                          Selected locally
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
              {cloudChoice ? (
                <p className="xt-caption mt-2.5 text-ink-subtle">
                  Preview selection only. Nothing was saved or sent to an agent.
                </p>
              ) : null}
            </div>

            {/* Sample card 2: Missing receipt */}
            <div className="rounded-2xl border border-line bg-white/[0.03] p-4">
              <div className="flex items-start gap-2.5">
                <CircleHelp
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-xtrack-orange"
                />
                <div className="min-w-0">
                  <p className="xt-meta text-[0.6rem] text-ink-subtle">
                    Sample missing-evidence card · Espresso Machine
                  </p>
                  <p className="mt-1 text-sm font-semibold text-ink">
                    Receipt needed to confirm warranty
                  </p>
                  <p className="xt-caption mt-1 text-ink-muted">
                    Without the receipt, purchase date and warranty period stay
                    unconfirmed.
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  href="/documents"
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-xtrack-primary/55 bg-xtrack-primary/20 px-3 text-xs font-semibold text-ink transition-colors hover:bg-xtrack-primary/35"
                >
                  Open Documents
                  <ArrowRight aria-hidden="true" className="size-3.5" />
                </Link>
                <button
                  type="button"
                  aria-pressed={receiptChoice === "later"}
                  onClick={() =>
                    setReceiptChoice(
                      receiptChoice === "later" ? null : "later",
                    )
                  }
                  className={cn(
                    "inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors",
                    receiptChoice === "later"
                      ? "border-xtrack-orange/60 bg-xtrack-orange/15 text-ink"
                      : "border-line bg-white/[0.03] text-ink-muted hover:bg-white/[0.07] hover:text-ink",
                  )}
                >
                  {receiptChoice === "later"
                    ? "Kept unconfirmed (preview)"
                    : "Keep unconfirmed for now"}
                </button>
              </div>
            </div>
          </div>
        </WorkspacePanel>
      </div>
    </div>
  );
}

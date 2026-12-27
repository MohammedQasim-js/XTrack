"use client";

import { ArrowRight, Send, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";

import { PrimaryButton } from "@/components/ui/button";
import { SUGGESTED_PROMPTS, stageAgentPrompt } from "@/lib/agent-prompt";

/**
 * Prominent assistant input on the Overview dashboard. It does not answer
 * questions by itself. It opens the AI Agent page with the message ready in
 * the composer, where the preview explains that the agent is not connected.
 */
export function AskXTrack() {
  const router = useRouter();
  const inputId = useId();
  const [value, setValue] = useState("");

  const openAgentWith = (prompt: string) => {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    stageAgentPrompt(trimmed);
    router.push("/agent");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    openAgentWith(value);
  };

  return (
    <section
      aria-labelledby={`${inputId}-title`}
      className="xt-glass xt-glass-agent relative overflow-hidden rounded-[1.75rem] p-5 sm:p-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-xtrack-primary/25 blur-3xl"
      />
      <div className="relative">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl border border-xtrack-primary/40 bg-xtrack-primary/25 text-xtrack-orange">
            <Sparkles aria-hidden="true" className="size-[1.1rem]" />
          </span>
          <div className="min-w-0">
            <h2 id={`${inputId}-title`} className="xt-heading-3">
              Ask XTrack
            </h2>
            <p className="xt-caption mt-1 text-ink-muted">
              Start with a warranty, a renewal, or a missing document. Your
              prompt opens in the AI Agent composer, ready to send. Nothing is
              sent automatically.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <label htmlFor={inputId} className="sr-only">
            Ask XTrack
          </label>
          <div className="relative min-w-0 flex-1">
            <Sparkles
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-subtle"
            />
            <input
              id={inputId}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder="Ask about a warranty, renewal, or document…"
              autoComplete="off"
              className="xt-input min-h-12 pl-11 text-[0.95rem]"
            />
          </div>
          <PrimaryButton
            type="submit"
            size="lg"
            icon={<Send />}
            iconPosition="right"
            disabled={value.trim().length === 0}
            className="sm:min-h-12"
          >
            Open in Agent
          </PrimaryButton>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="xt-meta mr-1 text-ink-subtle">Suggested</span>
          {SUGGESTED_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => openAgentWith(prompt)}
              className="inline-flex min-h-9 items-center gap-2 rounded-full border border-line bg-white/[0.05] px-3.5 py-1.5 text-left text-sm text-ink-muted transition-colors duration-200 hover:border-xtrack-orange/45 hover:bg-white/[0.09] hover:text-ink"
            >
              <span>{prompt}</span>
              <ArrowRight aria-hidden="true" className="size-3.5 shrink-0 opacity-70" />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

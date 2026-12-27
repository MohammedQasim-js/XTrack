"use client";

import {
  CheckCircle2,
  Circle,
  Clock3,
  FileCheck2,
  FilePenLine,
  FileQuestion,
  FileText,
  LockKeyhole,
  Upload,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import {
  ParallaxLayer,
  ScrollReveal,
  StoryHeading,
  StoryScene,
} from "@/components/marketing/story";
import { GlassCard } from "@/components/ui/glass-card";
import { PageContainer } from "@/components/ui/page-container";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/utils";

function PanelShell({
  icon: Icon,
  title,
  caption,
  children,
}: {
  icon: LucideIcon;
  title: string;
  caption: string;
  children: ReactNode;
}) {
  return (
    <GlassCard padding="md" className="flex h-full flex-col">
      <div className="flex items-start gap-3">
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-primary/20">
          <Icon aria-hidden="true" className="size-4 text-xtrack-orange" />
        </span>
        <div>
          <h3 className="xt-heading-3">{title}</h3>
          <p className="xt-caption mt-1.5 text-ink-muted">{caption}</p>
        </div>
      </div>
      <div className="mt-4 flex-1">{children}</div>
    </GlassCard>
  );
}

function EvidencePanel() {
  return (
    <PanelShell
      icon={FileCheck2}
      title="Evidence-backed information"
      caption="Each confirmed fact keeps a link to the document and the line it came from."
    >
      <div className="rounded-2xl border border-line bg-xtrack-midnight/45 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="xt-meta text-ink-subtle">Warranty period</span>
          <StatusBadge tone="success" icon={CheckCircle2}>
            Confirmed
          </StatusBadge>
        </div>
        <p className="mt-2 font-display text-xl font-bold tracking-[-0.02em] text-ink">
          12 months from purchase
        </p>

        <div className="mt-3 rounded-xl border-l-2 border-xtrack-orange bg-white/[0.04] px-3.5 py-3">
          <p className="text-[0.8rem] leading-relaxed text-ink">
            &ldquo;12-month limited warranty from the date of purchase.&rdquo;
          </p>
          <p className="xt-caption mt-2 text-ink-subtle">
            receipt.pdf · page 1
          </p>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <StatusBadge tone="neutral" icon={FileText}>
            receipt.pdf
          </StatusBadge>
          <StatusBadge tone="neutral" icon={FileText}>
            warranty-card.pdf
          </StatusBadge>
        </div>
      </div>
    </PanelShell>
  );
}

function ClarificationPanel() {
  return (
    <PanelShell
      icon={FileQuestion}
      title="Missing details, clarified"
      caption="If a fact is not in your files, XTrack asks. It never fills the gap with a guess."
    >
      <div className="rounded-2xl border border-line bg-xtrack-midnight/45 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="xt-meta text-ink-subtle">Espresso machine</span>
          <StatusBadge tone="warning" dot>
            Needs you
          </StatusBadge>
        </div>
        <p className="mt-2 text-[0.84rem] leading-relaxed text-ink">
          The uploaded receipt does not state the warranty term. Which model
          did you buy?
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <span className="rounded-full border border-xtrack-primary/50 bg-xtrack-primary/20 px-3 py-1.5 text-[0.72rem] font-medium text-ink">
            Barista Express
          </span>
          <span className="rounded-full border border-line bg-white/[0.04] px-3 py-1.5 text-[0.72rem] font-medium text-ink-muted">
            Dedica Arte
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.04] px-3 py-1.5 text-[0.72rem] font-medium text-ink-muted">
            <Upload aria-hidden="true" className="size-3" />
            Upload the receipt
          </span>
        </div>

        <p className="mt-3 flex items-start gap-2 border-t border-line pt-3 text-[0.72rem] leading-snug text-ink-subtle">
          <Clock3
            aria-hidden="true"
            className="mt-px size-3.5 shrink-0 text-xtrack-orange"
          />
          XTrack waits for your answer before it continues.
        </p>
      </div>
    </PanelShell>
  );
}

function DraftPanel() {
  return (
    <PanelShell
      icon={FilePenLine}
      title="Drafts you review"
      caption="XTrack writes the first version. Every word stays yours to edit."
    >
      <div className="rounded-2xl border border-line bg-xtrack-midnight/45 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="xt-meta text-ink-subtle">
            Claim draft · Wireless headphones
          </span>
          <StatusBadge tone="warning" dot>
            In review
          </StatusBadge>
        </div>

        <p className="mt-3 rounded-xl border border-line bg-xtrack-midnight/50 p-3.5 text-[0.8rem] leading-relaxed text-ink">
          My wireless headphones stopped working on 20 December 2026. The left
          channel has no sound. I am requesting a repair under the 12-month
          limited warranty confirmed on receipt.pdf.
          <span
            aria-hidden="true"
            className="ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 animate-pulse rounded-full bg-xtrack-orange"
          />
        </p>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <StatusBadge tone="neutral" icon={FilePenLine}>
              Prepared by XTrack
            </StatusBadge>
            <StatusBadge tone="info" icon={FileCheck2}>
              Edited by you
            </StatusBadge>
          </div>
          <span className="xt-caption text-ink-subtle">Saved just now</span>
        </div>
      </div>
    </PanelShell>
  );
}

function ApprovalPanel() {
  return (
    <PanelShell
      icon={UserCheck}
      title="Approval before export"
      caption="Export copies the draft. XTrack never submits a claim or cancels a subscription for you."
    >
      <div className="rounded-2xl border border-line bg-xtrack-midnight/45 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="xt-meta text-ink-subtle">Export checklist</span>
          <StatusBadge tone="warning" dot>
            Awaiting approval
          </StatusBadge>
        </div>

        <ul className="mt-3 space-y-2">
          <li className="flex items-start gap-2.5 text-[0.8rem] text-ink">
            <CheckCircle2
              aria-hidden="true"
              className="mt-px size-4 shrink-0 text-xtrack-orange"
            />
            Evidence attached: receipt and warranty card
          </li>
          <li className="flex items-start gap-2.5 text-[0.8rem] text-ink">
            <CheckCircle2
              aria-hidden="true"
              className="mt-px size-4 shrink-0 text-xtrack-orange"
            />
            Draft reviewed and edited by you
          </li>
          <li className="flex items-start gap-2.5 text-[0.8rem] text-ink-muted">
            <Circle
              aria-hidden="true"
              className="mt-px size-4 shrink-0 text-ink-subtle"
            />
            Your approval to export a copy
          </li>
        </ul>

        <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
          <span className="xt-button xt-button-secondary min-h-9 w-full px-4 text-xs">
            Keep as draft
          </span>
          <span className="xt-button xt-button-primary min-h-9 w-full px-4 text-xs">
            Approve for export
          </span>
        </div>

        <p className="mt-3 flex items-start gap-2 text-[0.72rem] leading-snug text-ink-muted">
          <LockKeyhole
            aria-hidden="true"
            className="mt-px size-3.5 shrink-0 text-xtrack-orange"
          />
          Approval unlocks a copy of the draft. Sending it is still up to you.
        </p>
      </div>
    </PanelShell>
  );
}

const panels = [
  { Panel: EvidencePanel, from: -22, to: 22, offset: false },
  { Panel: ClarificationPanel, from: 26, to: -26, offset: true },
  { Panel: DraftPanel, from: 26, to: -26, offset: false },
  { Panel: ApprovalPanel, from: -22, to: 22, offset: true },
] as const;

export function ControlSection() {
  return (
    <section
      id="control"
      className="relative scroll-mt-24 py-20 sm:py-28 lg:py-32"
    >
      <PageContainer size="wide">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-12 xl:gap-16">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <StoryHeading
              index="06"
              eyebrow="Control stays with you"
              title="Intelligence that assists. You stay in control."
              accent="You stay in control."
            />

            <ScrollReveal delay={0.15} className="mt-6 max-w-md">
              <p className="xt-body-lg text-ink-muted">
                XTrack gathers evidence, asks for what is missing, and
                prepares drafts. It never submits a claim, sends a message, or
                cancels a subscription on its own.
              </p>
            </ScrollReveal>

            <ScrollReveal delay={0.25} className="mt-8 max-w-md">
              <div className="xt-glass flex items-start gap-3.5 rounded-2xl p-4 sm:p-5">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-xtrack-orange/40 bg-xtrack-orange/10">
                  <LockKeyhole
                    aria-hidden="true"
                    className="size-4 text-xtrack-orange"
                  />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Nothing leaves XTrack until you approve it.
                  </p>
                  <p className="xt-caption mt-1.5 text-ink-muted">
                    No automatic claim submission. No automatic subscription
                    cancellation. Your approval comes first.
                  </p>
                </div>
              </div>
            </ScrollReveal>
          </div>

          <StoryScene
            className="grid items-start gap-5 sm:grid-cols-2"
            offset={["start end", "end start"]}
          >
            {panels.map(({ Panel, from, to, offset }, index) => (
              <ParallaxLayer
                key={index}
                from={from}
                to={to}
                className={cn(offset && "lg:mt-14")}
              >
                <ScrollReveal amount={0.15} y={18}>
                  <Panel />
                </ScrollReveal>
              </ParallaxLayer>
            ))}
          </StoryScene>
        </div>
      </PageContainer>
    </section>
  );
}

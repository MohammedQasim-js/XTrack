import {
  CheckCircle2,
  ChevronRight,
  FileCheck2,
  FileText,
  ScanLine,
} from "lucide-react";

import { FloatingAgentPanel } from "@/components/ui/floating-agent-panel";
import { GlassCard } from "@/components/ui/glass-card";
import { GlassNavbar } from "@/components/ui/glass-navbar";
import { Stagger, StaggerItem } from "@/components/ui/stagger";
import { StatusBadge } from "@/components/ui/status-badge";
import { XTrackLogo } from "@/components/ui/xtrack-logo";

import {
  ShowcaseLabel,
  ShowcaseSection,
} from "./showcase-section";

const cardVariants = [
  {
    name: "Default",
    variant: "default",
    description: "Everyday panels and content blocks.",
  },
  {
    name: "Subtle",
    variant: "subtle",
    description: "Quiet grouping and secondary information.",
  },
  {
    name: "Elevated",
    variant: "elevated",
    description: "Hero panels, dialogs, and key moments.",
  },
] as const;

const agentSteps = [
  {
    icon: FileText,
    label: "Evidence located",
    detail: "Invoice and warranty card, page 1.",
  },
  {
    icon: ScanLine,
    label: "Facts matched",
    detail: "Purchase date, term, and start rule confirmed.",
  },
  {
    icon: FileCheck2,
    label: "Dates checked",
    detail: "Within 12 months of the purchase date.",
  },
] as const;

export function SurfacesSection() {
  return (
    <ShowcaseSection
      id="surfaces"
      eyebrow="Glass system"
      title="Surfaces with depth and restraint"
      description="Every glass surface uses the same blur, border, and shadow rules. Content stays readable above the layered background."
    >
      <Stagger className="grid gap-5 md:grid-cols-3">
        {cardVariants.map((item) => (
          <StaggerItem key={item.name} className="h-full">
            <GlassCard
              variant={item.variant}
              padding="md"
              className="h-full"
            >
              <p className="xt-meta text-ink-subtle">
                {item.name} card
              </p>
              <p className="xt-heading-3 mt-3">{item.name} surface</p>
              <p className="xt-body-sm mt-2 text-ink-muted">
                {item.description}
              </p>
            </GlassCard>
          </StaggerItem>
        ))}
      </Stagger>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-10">
        <div className="flex flex-col gap-8">
          <div>
            <ShowcaseLabel>Glass navigation bar</ShowcaseLabel>
            <GlassNavbar className="flex items-center justify-between gap-3 rounded-full px-4 py-3">
              <XTrackLogo size="sm" />
              <div className="hidden items-center gap-1 sm:flex">
                <span className="rounded-full bg-white/[0.07] px-3.5 py-1.5 text-xs font-medium text-ink">
                  Overview
                </span>
                <span className="rounded-full px-3.5 py-1.5 text-xs font-medium text-ink-muted">
                  Vault
                </span>
                <span className="rounded-full px-3.5 py-1.5 text-xs font-medium text-ink-muted">
                  Timeline
                </span>
              </div>
              <StatusBadge tone="neutral">Sample</StatusBadge>
            </GlassNavbar>
          </div>

          <div>
            <ShowcaseLabel>Sidebar panel</ShowcaseLabel>
            <div className="xt-glass-sidebar p-4">
              <p className="xt-meta px-3 text-ink-subtle">Workspace</p>
              <ul className="mt-3 space-y-1.5">
                <li className="flex items-center justify-between gap-3 rounded-2xl border border-xtrack-primary/45 bg-xtrack-primary/25 px-3 py-2.5 text-sm font-medium text-ink">
                  <span className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="size-1.5 rounded-full bg-xtrack-orange"
                    />
                    Overview
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-3.5 text-ink-subtle"
                  />
                </li>
                <li className="flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm font-medium text-ink-muted">
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full bg-line-strong"
                  />
                  My Vault
                </li>
                <li className="flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm font-medium text-ink-muted">
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full bg-line-strong"
                  />
                  Timeline
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div>
          <ShowcaseLabel>Floating agent panel</ShowcaseLabel>
          <FloatingAgentPanel
            title="Checking the record"
            eyebrow="Agent panel · sample"
          >
            <ul className="space-y-3">
              {agentSteps.map(({ icon: Icon, label, detail }) => (
                <li key={label} className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-lg border border-line bg-white/[0.06]">
                    <Icon className="size-3.5 text-xtrack-orange" />
                  </span>
                  <div className="min-w-0">
                    <p className="xt-caption font-semibold text-ink">
                      {label}
                    </p>
                    <p className="xt-caption text-ink-muted">{detail}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3.5">
              <StatusBadge tone="success" icon={CheckCircle2}>
                Within period
              </StatusBadge>
              <StatusBadge tone="warning" dot>
                Pending review
              </StatusBadge>
            </div>
          </FloatingAgentPanel>
          <p className="xt-caption mt-3 text-ink-subtle">
            Use this shell for live agent progress, clarifications, and saved
            result summaries.
          </p>
        </div>
      </div>
    </ShowcaseSection>
  );
}

"use client";

import {
  ArrowRight,
  CalendarClock,
  FileQuestion,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import { motion, useScroll, useTransform } from "motion/react";
import { useRef, useState } from "react";

import {
  ScrollReveal,
  StoryHeading,
} from "@/components/marketing/story";
import { PageContainer } from "@/components/ui/page-container";
import { StatusBadge } from "@/components/ui/status-badge";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { xtrackEase } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { StatusTone } from "@/types";

interface TimelineEvent {
  id: string;
  kind: string;
  icon: LucideIcon;
  title: string;
  date: string;
  chip: string;
  tone: StatusTone;
  statValue: string;
  statLabel: string;
  detail: string;
  evidence: string;
  nextStep: string;
}

const events: TimelineEvent[] = [
  {
    id: "renewal",
    kind: "Upcoming renewal",
    icon: RefreshCw,
    title: "Cloud backup renews",
    date: "01 Jan 2027",
    chip: "6 days",
    tone: "warning",
    statValue: "6 days",
    statLabel: "Until renewal",
    detail:
      "Your 2 TB cloud backup plan renews at $8.99 per month. The notice is linked to the record, so the date is never a surprise.",
    evidence: "Renewal notice · page 1",
    nextStep: "Review the renewal and decide what to do next.",
  },
  {
    id: "warranty",
    kind: "Approaching expiry",
    icon: ShieldCheck,
    title: "Headphones warranty ends",
    date: "12 Jan 2027",
    chip: "17 days",
    tone: "warning",
    statValue: "17 days",
    statLabel: "Until warranty ends",
    detail:
      "The 12-month limited warranty on your wireless headphones ends 12 Jan 2027. The period is confirmed from the receipt and the warranty card.",
    evidence: "receipt.pdf · p.1 + warranty card",
    nextStep: "Check the cover before the window closes.",
  },
  {
    id: "missing",
    kind: "Missing document",
    icon: FileQuestion,
    title: "Espresso machine receipt is missing",
    date: "No date yet",
    chip: "Open",
    tone: "neutral",
    statValue: "Open",
    statLabel: "Receipt not on file",
    detail:
      "The espresso machine is recorded, but its receipt is missing. Without it, XTrack cannot confirm the purchase date or the warranty terms.",
    evidence: "No source document yet",
    nextStep: "Add the receipt to close the gap.",
  },
  {
    id: "attention",
    kind: "Your attention",
    icon: UserCheck,
    title: "Claim draft is ready for review",
    date: "Ready now",
    chip: "1 draft",
    tone: "info",
    statValue: "1 draft",
    statLabel: "Waiting for your review",
    detail:
      "A claim draft for the wireless headphones is prepared from confirmed facts. It stays a draft until you read it and approve export.",
    evidence: "receipt.pdf · warranty card",
    nextStep: "Review the draft and approve it, or keep editing.",
  },
];

export function TimelineSection() {
  const [activeId, setActiveId] = useState("renewal");
  const boardRef = useRef<HTMLDivElement>(null);
  const reduceMotion = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({
    target: boardRef,
    offset: ["start 0.85", "end 0.55"],
  });
  const railFill = useTransform(scrollYProgress, [0, 1], [0, 1]);

  const active = events.find((event) => event.id === activeId) ?? events[0];

  return (
    <section
      id="timeline"
      className="relative scroll-mt-24 py-20 sm:py-28 lg:py-32"
    >
      <PageContainer size="wide">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.82fr)] lg:items-end lg:gap-16">
          <StoryHeading
            index="04"
            eyebrow="Never miss what matters"
            title="Know what needs attention, before it becomes a problem."
            accent="before it becomes a problem."
          />
          <ScrollReveal delay={0.12} className="lg:pb-2">
            <p className="xt-body-lg text-ink-muted">
              XTrack watches the dates that matter and shows you what needs a
              decision. Select a moment to see the evidence behind it.
            </p>
          </ScrollReveal>
        </div>

        <div ref={boardRef} className="relative mt-12 sm:mt-14">
          <div className="xt-glass rounded-[2rem] p-4 sm:p-6 lg:p-8">
            <div className="relative">
              {/* Horizontal rail, desktop only. The orange fill follows scroll. */}
              <div
                aria-hidden="true"
                className="absolute left-0 right-0 top-[1.15rem] hidden h-px bg-line-strong lg:block"
              />
              <motion.div
                aria-hidden="true"
                style={reduceMotion ? { scaleX: 1 } : { scaleX: railFill }}
                className="absolute left-0 right-0 top-[1.15rem] hidden h-[2px] origin-left rounded-full bg-gradient-to-r from-xtrack-primary via-xtrack-primary to-xtrack-orange lg:block"
              />

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
                {events.map((event, index) => {
                  const Icon = event.icon;
                  const isActive = event.id === activeId;

                  return (
                    <ScrollReveal
                      key={event.id}
                      delay={index * 0.07}
                      amount={0.15}
                      className="relative lg:pt-12"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute left-0 top-0 hidden size-[2.3rem] items-center justify-center rounded-full border backdrop-blur-md transition-colors duration-300 lg:inline-flex",
                          isActive
                            ? "border-xtrack-orange/70 bg-xtrack-orange/15 text-xtrack-orange shadow-[0_0_24px_-4px_rgb(250_147_44/0.55)]"
                            : "border-line bg-xtrack-midnight/70 text-ink-muted",
                        )}
                      >
                        <Icon className="size-4" />
                      </span>

                      <button
                        type="button"
                        onClick={() => setActiveId(event.id)}
                        aria-pressed={isActive}
                        aria-controls="timeline-detail"
                        className={cn(
                          "h-full w-full rounded-2xl border p-4 text-left backdrop-blur-md transition-[border-color,background-color,box-shadow,transform] duration-300",
                          isActive
                            ? "border-xtrack-orange/60 bg-white/[0.08] shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_20px_50px_-30px_rgb(250_147_44/0.5)]"
                            : "border-line bg-white/[0.035] hover:-translate-y-0.5 hover:border-line-strong hover:bg-white/[0.06]",
                        )}
                      >
                        <span className="flex flex-wrap items-center justify-between gap-2">
                          <span className="xt-meta text-ink-subtle">
                            {event.kind}
                          </span>
                          <StatusBadge tone={event.tone} dot>
                            {event.chip}
                          </StatusBadge>
                        </span>
                        <span className="mt-3 block text-[0.95rem] font-semibold leading-snug text-ink">
                          {event.title}
                        </span>
                        <span className="xt-caption mt-2 flex items-center gap-1.5 text-ink-muted">
                          <CalendarClock
                            aria-hidden="true"
                            className="size-3.5 shrink-0 text-ink-subtle"
                          />
                          {event.date}
                        </span>
                      </button>
                    </ScrollReveal>
                  );
                })}
              </div>
            </div>

            <div
              id="timeline-detail"
              aria-live="polite"
              className="mt-5 rounded-2xl border border-line bg-xtrack-midnight/45 p-5 sm:p-6"
            >
              <motion.div
                key={active.id}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.35,
                  ease: xtrackEase,
                }}
                className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-10"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <StatusBadge tone={active.tone} dot>
                      {active.kind}
                    </StatusBadge>
                    <span className="xt-caption text-ink-subtle">
                      Evidence: {active.evidence}
                    </span>
                  </div>
                  <h3 className="xt-heading-3 mt-3">{active.title}</h3>
                  <p className="xt-body-sm mt-2 max-w-2xl text-ink-muted">
                    {active.detail}
                  </p>
                  <p className="mt-3 flex items-start gap-2 text-[0.8rem] font-medium text-ink">
                    <ArrowRight
                      aria-hidden="true"
                      className="mt-0.5 size-3.5 shrink-0 text-xtrack-orange"
                    />
                    {active.nextStep}
                  </p>
                </div>

                <div className="flex items-center gap-5 border-t border-line pt-4 lg:min-w-[11rem] lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
                  <div>
                    <p className="font-display text-2xl font-bold tracking-tight text-xtrack-orange sm:text-3xl">
                      {active.statValue}
                    </p>
                    <p className="xt-meta mt-2 text-ink-subtle">
                      {active.statLabel}
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </PageContainer>
    </section>
  );
}

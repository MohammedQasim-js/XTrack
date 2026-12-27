"use client";

import {
  motion,
  useMotionValueEvent,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useState, type ReactNode } from "react";

import { agentSteps } from "@/components/marketing/agent-visuals";
import {
  ScrollReveal,
  StoryHeading,
  StoryScene,
  useStoryProgress,
} from "@/components/marketing/story";
import { PageContainer } from "@/components/ui/page-container";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";

/** Progress points where each step starts to fade in. */
const STEP_STARTS = [0, 0.19, 0.38, 0.57, 0.76] as const;

/** The step list highlights a step slightly before its visual arrives. */
const ACTIVE_STARTS = [0, 0.17, 0.36, 0.55, 0.74] as const;

function StepLayer({
  index,
  progress,
  children,
}: {
  index: number;
  progress: MotionValue<number>;
  children: ReactNode;
}) {
  const reduceMotion = usePrefersReducedMotion();
  const isFirst = index === 0;
  const isLast = index === agentSteps.length - 1;
  const start = STEP_STARTS[index];
  const end = STEP_STARTS[index + 1] ?? 1;

  // Opacity: the first layer starts visible and the last one stays visible.
  const opacityInput = isFirst
    ? [0, end - 0.035, end]
    : isLast
      ? [start - 0.04, start + 0.01, 1]
      : [start - 0.04, start + 0.01, end - 0.035, end];
  const opacityOutput = isFirst
    ? [1, 1, 0]
    : isLast
      ? [0, 1, 1]
      : [0, 1, 1, 0];
  const opacity = useTransform(progress, opacityInput, opacityOutput);

  // Gentle lift: cards rise in and drift up as they leave.
  const yInput = isFirst
    ? [0, end - 0.035, end]
    : isLast
      ? [start - 0.05, start + 0.01, 1]
      : [start - 0.05, start + 0.01, end - 0.035, end + 0.005];
  const yOutput = isFirst
    ? [0, 0, -36]
    : isLast
      ? [36, 0, 0]
      : [36, 0, 0, -36];
  const y = useTransform(progress, yInput, yOutput);

  return (
    <motion.div
      style={reduceMotion ? { opacity, y: 0 } : { opacity, y }}
      className="pointer-events-none absolute inset-0 flex select-none items-center justify-center"
    >
      <div className="w-full">{children}</div>
    </motion.div>
  );
}

/** The pinned desktop workspace. Reads progress from the parent StoryScene. */
function AgentScene() {
  const progress = useStoryProgress();
  const reduceMotion = usePrefersReducedMotion();
  const [activeStep, setActiveStep] = useState(0);

  useMotionValueEvent(progress, "change", (value) => {
    const next = ACTIVE_STARTS.reduce<number>(
      (current, start, index) => (value >= start ? index : current),
      0,
    );

    setActiveStep((current) => (current === next ? current : next));
  });

  const backgroundY = useTransform(progress, [0, 1], [-36, 36]);

  return (
    <div className="sticky top-0 h-dvh overflow-hidden">
      <div aria-hidden="true" className="absolute inset-0">
        <div className="xt-stage-grid absolute inset-0 opacity-60" />
        <motion.div
          style={reduceMotion ? { y: 0 } : { y: backgroundY }}
          className="absolute -inset-y-16 inset-x-0"
        >
          <div className="absolute right-[6%] top-1/2 size-[32rem] -translate-y-1/2 rounded-full bg-xtrack-primary/25 blur-[120px]" />
          <div className="absolute bottom-[6%] left-[10%] size-64 rounded-full bg-xtrack-orange/[0.07] blur-[90px]" />
        </motion.div>
      </div>

      <PageContainer
        size="wide"
        className="relative flex h-full flex-col justify-center pb-6 pt-20"
      >
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,0.84fr)_minmax(0,1.16fr)] xl:gap-12">
          <div>
            <StoryHeading
              index="05"
              eyebrow="From problem to prepared action"
              title="Tell XTrack what happened. Let it find what matters."
              accent="find what matters."
              titleClassName="xt-agent-title"
            />

            <ScrollReveal
              delay={0.1}
              className="mt-4 hidden max-w-md xl:block"
            >
              <p className="xt-body text-ink-muted">
                One message starts the search. Each step shows the exact
                record, source, or date XTrack used.
              </p>
            </ScrollReveal>

            <ol className="relative mt-5 space-y-1 xl:mt-6">
              {agentSteps.map((step, index) => {
                const isActive = index === activeStep;
                const isDone = index < activeStep;
                const Icon = step.icon;

                return (
                  <li
                    key={step.title}
                    className={cn(
                      "relative flex gap-3.5 rounded-2xl border px-3 py-2.5 transition-colors duration-300",
                      isActive
                        ? "border-xtrack-orange/45 bg-white/[0.06]"
                        : "border-transparent",
                    )}
                  >
                    <span
                      className={cn(
                        "relative z-10 mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full border text-[0.68rem] font-bold transition-colors duration-300",
                        isActive
                          ? "border-xtrack-orange bg-xtrack-orange text-xtrack-midnight"
                          : isDone
                            ? "border-xtrack-primary/60 bg-xtrack-primary/30 text-ink"
                            : "border-line bg-xtrack-midnight/60 text-ink-subtle",
                      )}
                    >
                      {isActive || isDone ? (
                        <Icon aria-hidden="true" className="size-3.5" />
                      ) : (
                        step.index
                      )}
                    </span>

                    {index < agentSteps.length - 1 ? (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute bottom-[-0.75rem] left-[1.75rem] top-11 w-px -translate-x-1/2 transition-colors duration-300",
                          index < activeStep
                            ? "bg-xtrack-primary/70"
                            : "bg-line",
                        )}
                      />
                    ) : null}

                    <div className="min-w-0 pb-0.5">
                      <p
                        className={cn(
                          "text-sm font-semibold transition-colors duration-300",
                          isActive ? "text-ink" : "text-ink-muted",
                        )}
                      >
                        {step.title}
                      </p>
                      <p
                        className={cn(
                          "xt-caption mt-0.5 hidden xl:block",
                          isActive ? "text-ink-muted" : "text-ink-subtle",
                        )}
                      >
                        {step.caption}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="relative h-[min(66vh,33rem)] w-full">
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-[2.5rem] border border-line/60 bg-gradient-to-b from-white/[0.05] to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-10 top-1/2 h-px bg-gradient-to-r from-transparent via-line-strong to-transparent"
            />

            {agentSteps.map((step, index) => {
              const Visual = step.Visual;
              return (
                <StepLayer key={step.title} index={index} progress={progress}>
                  <Visual />
                </StepLayer>
              );
            })}
          </div>
        </div>
      </PageContainer>
    </div>
  );
}

function AgentPinned() {
  return (
    <StoryScene
      className="relative h-[440vh]"
      offset={["start start", "end end"]}
    >
      <AgentScene />
    </StoryScene>
  );
}

/** Mobile and tablet: the same five beats as a vertical story. */
function AgentFlow() {
  return (
    <div>
      <StoryHeading
        index="05"
        eyebrow="From problem to prepared action"
        title="Tell XTrack what happened. Let it find what matters."
        accent="find what matters."
      />

      <ScrollReveal delay={0.12} className="mt-5 max-w-md">
        <p className="xt-body-lg text-ink-muted">
          One message starts the search. Each step shows the exact record,
          source, or date XTrack used.
        </p>
      </ScrollReveal>

      <div className="mt-10 space-y-10 sm:mt-12 sm:space-y-12">
        {agentSteps.map((step) => {
          const Visual = step.Visual;

          return (
            <div key={step.title} className="relative">
              <ScrollReveal>
                <div className="flex items-start gap-3.5">
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-xtrack-orange/60 bg-xtrack-orange/15 xt-meta text-xtrack-orange">
                    {step.index}
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-semibold leading-snug tracking-[-0.02em] text-ink sm:text-xl">
                      {step.title}
                    </h3>
                    <p className="xt-body-sm mt-1.5 text-ink-muted">
                      {step.caption}
                    </p>
                  </div>
                </div>
              </ScrollReveal>

              <ScrollReveal delay={0.08} className="mt-5">
                <Visual />
              </ScrollReveal>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AgentSection() {
  return (
    <section id="agent" className="relative scroll-mt-24">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute left-[-10%] top-[30%] size-[30rem] rounded-full bg-xtrack-deep-teal/50 blur-[120px]" />
      </div>

      <div className="relative hidden lg:block">
        <AgentPinned />
      </div>

      <div className="relative py-20 sm:py-28 lg:hidden">
        <PageContainer size="wide">
          <AgentFlow />
        </PageContainer>
      </div>
    </section>
  );
}

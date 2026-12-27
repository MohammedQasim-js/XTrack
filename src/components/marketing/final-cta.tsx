"use client";

import {
  ArrowRight,
  CalendarClock,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

import {
  Floating,
  ParallaxLayer,
  ScrollReveal,
  StoryScene,
  TextReveal,
} from "@/components/marketing/story";
import { PrimaryButton } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";

interface FloatingChip {
  icon: LucideIcon;
  label: string;
  position: string;
  from: number;
  to: number;
  duration: number;
  delay: number;
}

const chips: FloatingChip[] = [
  {
    icon: ReceiptText,
    label: "receipt.pdf · linked",
    position: "left-4 top-6 sm:left-6 lg:left-12 lg:top-10 xl:left-20",
    from: -18,
    to: 26,
    duration: 7.5,
    delay: 0,
  },
  {
    icon: ShieldCheck,
    label: "Warranty · 17 days left",
    position: "right-4 top-6 sm:right-6 lg:right-12 lg:top-14 xl:right-20",
    from: 22,
    to: -22,
    duration: 8.6,
    delay: 0.7,
  },
  {
    icon: RefreshCw,
    label: "Cloud backup · 6 days",
    position:
      "bottom-6 left-4 sm:left-6 lg:bottom-14 lg:left-14 xl:left-24",
    from: 24,
    to: -20,
    duration: 8,
    delay: 1.3,
  },
  {
    icon: CalendarClock,
    label: "12 Jan 2027 · deadline",
    position:
      "bottom-6 right-4 sm:right-6 lg:bottom-10 lg:right-10 xl:right-20",
    from: -20,
    to: 24,
    duration: 7,
    delay: 0.4,
  },
];

export function FinalCta() {
  return (
    <section
      id="start"
      className="relative scroll-mt-24 pb-20 pt-6 sm:pb-28 sm:pt-10"
    >
      <StoryScene offset={["start end", "end start"]} className="relative">
        <PageContainer size="wide">
          <div className="xt-glass xt-glass-elevated relative overflow-hidden rounded-[2.25rem] px-5 py-16 text-center sm:rounded-[2.75rem] sm:px-10 sm:py-20 lg:py-28">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
            >
              <div className="xt-stage-grid absolute inset-0 opacity-60" />

              <ParallaxLayer from={-30} to={40} className="absolute inset-0">
                <div className="absolute left-1/2 top-1/2 size-[24rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-xtrack-primary/30 blur-[100px] sm:size-[32rem]" />
                <div className="absolute left-[10%] top-[12%] size-40 rounded-full bg-xtrack-orange/10 blur-3xl" />
                <div className="absolute bottom-[8%] right-[8%] size-48 rounded-full bg-xtrack-deep-teal/60 blur-3xl" />
              </ParallaxLayer>

              <ParallaxLayer
                from={24}
                to={-48}
                className="absolute inset-0 flex items-center justify-center"
              >
                <span className="absolute size-[20rem] rounded-full border border-white/[0.07] sm:size-[30rem]" />
                <span className="xt-orbit-dashed xt-orbit-spin absolute size-[26rem] rounded-full border border-dashed border-white/[0.1] sm:size-[40rem]">
                  <span className="xt-orbit-dot" />
                </span>
                <span className="absolute size-[32rem] rounded-full border border-white/[0.05] sm:size-[50rem]" />
              </ParallaxLayer>
            </div>

            {/* Floating reminders that orbit the final call to action. */}
            <div aria-hidden="true" className="pointer-events-none inset-0 hidden sm:block">
              {chips.map((chip) => {
                const Icon = chip.icon;
                return (
                  <ParallaxLayer
                    key={chip.label}
                    from={chip.from}
                    to={chip.to}
                    className={`absolute ${chip.position}`}
                  >
                    <Floating
                      duration={chip.duration}
                      delay={chip.delay}
                      distance={6}
                    >
                      <span className="xt-glass flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2 text-[0.72rem] font-semibold text-ink">
                        <Icon className="size-3.5 shrink-0 text-xtrack-orange" />
                        {chip.label}
                      </span>
                    </Floating>
                  </ParallaxLayer>
                );
              })}
            </div>

            <div className="relative z-10 mx-auto flex max-w-2xl flex-col items-center">
              <ScrollReveal y={12} amount={0.2}>
                <p className="xt-eyebrow inline-flex items-center gap-2.5 rounded-full border border-line bg-white/[0.04] px-3.5 py-2 text-ink-muted backdrop-blur-md">
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full bg-xtrack-orange"
                  />
                  07 · Start your vault
                </p>
              </ScrollReveal>

              <TextReveal
                as="h2"
                text="Keep track of what matters."
                accent="what matters."
                className="xt-story-title mt-6"
              />

              <ScrollReveal delay={0.15} className="mt-5 max-w-xl">
                <p className="xt-body-lg text-ink-muted">
                  Your documents, ownership records and important deadlines
                  deserve one intelligent home.
                </p>
              </ScrollReveal>

              <ScrollReveal delay={0.25} className="mt-8">
                <PrimaryButton
                  href="/overview"
                  size="lg"
                  className="w-full sm:w-auto"
                  icon={<ArrowRight />}
                  iconPosition="right"
                >
                  Get started with XTrack
                </PrimaryButton>
              </ScrollReveal>

              <ScrollReveal delay={0.32}>
                <p className="xt-caption mt-4 text-ink-subtle">
                  Opens the XTrack workspace preview. Sign-in and document
                  intake come next.
                </p>
              </ScrollReveal>

              {/* Compact chip row for small screens. */}
              <ul className="mt-8 flex flex-wrap justify-center gap-2 sm:hidden">
                {chips.map((chip) => {
                  const Icon = chip.icon;
                  return (
                    <li
                      key={chip.label}
                      className="xt-glass flex items-center gap-2 rounded-full px-3 py-1.5 text-[0.7rem] font-semibold text-ink"
                    >
                      <Icon
                        aria-hidden="true"
                        className="size-3.5 shrink-0 text-xtrack-orange"
                      />
                      {chip.label}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </PageContainer>
      </StoryScene>
    </section>
  );
}

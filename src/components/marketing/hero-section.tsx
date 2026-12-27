"use client";

import {
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";

import {
  DeadlineCard,
  ReceiptCard,
  RenewalCard,
  WarrantyCard,
} from "@/components/marketing/hero-cards";
import {
  Floating,
  ParallaxLayer,
  ScrollReveal,
  StoryScene,
  TextReveal,
} from "@/components/marketing/story";
import { PrimaryButton, SecondaryButton } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";

const trustItems = [
  { label: "Private by design", icon: ShieldCheck },
  { label: "Evidence behind every fact", icon: BadgeCheck },
  { label: "You approve every step", icon: LockKeyhole },
] as const;

export function HeroSection() {
  return (
    <section className="relative overflow-hidden">
      <StoryScene
        className="relative"
        offset={["start start", "end start"]}
      >
        {/* Slow background atmosphere. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10"
        >
          <ParallaxLayer
            from={-30}
            to={60}
            className="absolute inset-0"
          >
            <div className="absolute left-1/2 top-1/2 size-[26rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-xtrack-primary/25 blur-[100px] sm:size-[34rem] lg:left-[72%] lg:size-[36rem]" />
            <div className="absolute left-[6%] top-[62%] size-44 rounded-full bg-xtrack-orange/10 blur-3xl sm:size-56" />
            <div className="absolute right-[4%] top-[8%] size-40 rounded-full bg-xtrack-deep-teal/50 blur-3xl sm:size-64" />
          </ParallaxLayer>
        </div>

        <PageContainer
          size="wide"
          className="relative flex min-h-[calc(100dvh-4.5rem)] flex-col justify-center pb-24 pt-10 sm:pt-14 lg:pb-24 lg:pt-12"
        >
          <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] lg:gap-8 xl:gap-10">
            <div className="relative z-10">
              <ScrollReveal y={14} amount={0.1} duration={0.5}>
                <p className="xt-eyebrow inline-flex items-center gap-2.5 rounded-full border border-line bg-white/[0.04] px-3.5 py-2 text-ink-muted backdrop-blur-md">
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full bg-xtrack-orange"
                  />
                  01 · The things we forget
                </p>
              </ScrollReveal>

              <TextReveal
                as="h1"
                text="Your purchases deserve a better memory."
                accent="better memory."
                delay={0.08}
                amount={0.1}
                className="xt-hero-title mt-6 max-w-[14ch]"
              />

              <ScrollReveal delay={0.28} amount={0.1} className="mt-6 max-w-xl">
                <p className="xt-body-lg text-ink-muted">
                  Receipts get lost. Warranties expire. Subscriptions renew.{" "}
                  <span className="text-ink">
                    XTrack brings everything important into one intelligent
                    space.
                  </span>
                </p>
              </ScrollReveal>

              <ScrollReveal
                delay={0.4}
                amount={0.1}
                className="mt-8 flex flex-col gap-3 sm:flex-row"
              >
                <PrimaryButton
                  href="/overview"
                  size="lg"
                  className="w-full sm:w-auto"
                  icon={<ArrowRight />}
                  iconPosition="right"
                >
                  Build your ownership vault
                </PrimaryButton>
                <SecondaryButton
                  href="#problem"
                  size="lg"
                  className="w-full sm:w-auto"
                  icon={<ArrowDown />}
                >
                  Explore XTrack
                </SecondaryButton>
              </ScrollReveal>

              <ScrollReveal delay={0.52} amount={0.1}>
                <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2.5">
                  {trustItems.map(({ label, icon: Icon }) => (
                    <li
                      key={label}
                      className="flex items-center gap-2 text-xs font-medium text-ink-muted"
                    >
                      <Icon
                        aria-hidden="true"
                        className="size-3.5 shrink-0 text-xtrack-orange"
                      />
                      {label}
                    </li>
                  ))}
                </ul>
              </ScrollReveal>
            </div>

            {/* Layered glass constellation. Decorative, so hidden from AT. */}
            <div
              aria-hidden="true"
              className="relative mx-auto h-[50.5rem] w-full max-w-[24rem] sm:h-[38rem] sm:max-w-[34rem] lg:h-[36.5rem] lg:max-w-none"
            >
              <ParallaxLayer
                from={30}
                to={-70}
                className="pointer-events-none absolute inset-0"
              >
                <div className="xt-orbit-ring left-1/2 top-1/2 size-[20rem] -translate-x-1/2 -translate-y-1/2 sm:size-[28rem] lg:size-[26rem] xl:size-[31rem]" />
                <div className="xt-orbit-ring xt-orbit-dashed xt-orbit-spin left-1/2 top-1/2 size-[25rem] -translate-x-1/2 -translate-y-1/2 sm:size-[34rem] lg:size-[32rem] xl:size-[37rem]">
                  <span className="xt-orbit-dot" />
                </div>
                <div className="xt-orbit-ring left-1/2 top-1/2 size-[30rem] -translate-x-1/2 -translate-y-1/2 opacity-60 sm:size-[40rem] lg:size-[38rem] xl:size-[43rem]" />
              </ParallaxLayer>

              <ParallaxLayer
                from={0}
                to={-40}
                className="absolute left-0 top-0 z-10 w-[72%] max-w-[16rem] sm:w-[48%] sm:max-w-none"
              >
                <Floating duration={7.5} distance={7}>
                  <div className="rotate-[-3deg] lg:rotate-[-2deg]">
                    <ReceiptCard />
                  </div>
                </Floating>
              </ParallaxLayer>

              <ParallaxLayer
                from={0}
                to={-80}
                className="absolute right-0 top-[9rem] z-20 w-[72%] max-w-[16rem] sm:top-10 sm:w-[48%] sm:max-w-none lg:top-8"
              >
                <Floating duration={8.6} distance={8} delay={0.6}>
                  <div className="rotate-[2.5deg]">
                    <WarrantyCard />
                  </div>
                </Floating>
              </ParallaxLayer>

              <ParallaxLayer
                from={0}
                to={-25}
                className="absolute left-0 top-[20.5rem] z-30 w-[70%] max-w-[16rem] sm:top-[19rem] sm:w-[48%] sm:max-w-none xl:top-[19.5rem]"
              >
                <Floating duration={6.8} distance={6} delay={1.2}>
                  <div className="rotate-[-2deg]">
                    <RenewalCard />
                  </div>
                </Floating>
              </ParallaxLayer>

              <ParallaxLayer
                from={0}
                to={-45}
                className="absolute right-0 top-[31.5rem] z-40 w-[74%] max-w-[17rem] sm:top-[17rem] sm:w-[48%] sm:max-w-none xl:top-[17.5rem]"
              >
                <Floating duration={9} distance={7} delay={0.3}>
                  <div className="rotate-[2deg]">
                    <DeadlineCard />
                  </div>
                </Floating>
              </ParallaxLayer>
            </div>
          </div>

          <div className="pointer-events-none absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2.5 lg:flex">
            <span className="xt-meta text-ink-subtle">
              Scroll to follow the story
            </span>
            <Floating distance={4} duration={2.6}>
              <span className="inline-flex size-8 items-center justify-center rounded-full border border-line bg-white/[0.04]">
                <ArrowDown
                  aria-hidden="true"
                  className="size-3.5 text-xtrack-orange"
                />
              </span>
            </Floating>
          </div>
        </PageContainer>
      </StoryScene>
    </section>
  );
}

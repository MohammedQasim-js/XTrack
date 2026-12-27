"use client";

import {
  CheckCircle2,
  Cloud,
  Coffee,
  FileQuestion,
  Headphones,
  History,
  ReceiptText,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Vault,
} from "lucide-react";
import {
  motion,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useRef } from "react";

import {
  ScrollReveal,
  StoryHeading,
} from "@/components/marketing/story";
import { PageContainer } from "@/components/ui/page-container";
import { StatusBadge } from "@/components/ui/status-badge";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";

const features = [
  {
    icon: ScanLine,
    title: "Document intelligence",
    detail: "Receipts and notices are read, linked, and searchable.",
  },
  {
    icon: History,
    title: "Ownership memory",
    detail: "Every item keeps its purchase date, price, and documents.",
  },
  {
    icon: ShieldCheck,
    title: "Warranty tracking",
    detail: "Cover periods are calculated from confirmed wording.",
  },
  {
    icon: RefreshCw,
    title: "Subscription tracking",
    detail: "Renewal dates and costs stay visible before they charge.",
  },
] as const;

const FEATURE_STARTS = [0.6, 0.7, 0.8, 0.9] as const;

const scatteredCards = [
  {
    label: "receipt.pdf",
    meta: "Purchase receipt",
    icon: ReceiptText,
    fromX: "-30cqw",
    fromY: "-30cqh",
    startRotate: -8,
  },
  {
    label: "warranty.pdf",
    meta: "12-month cover",
    icon: ShieldCheck,
    fromX: "30cqw",
    fromY: "-24cqh",
    startRotate: 7,
  },
  {
    label: "renewal.eml",
    meta: "Cloud backup",
    icon: RefreshCw,
    fromX: "-29cqw",
    fromY: "29cqh",
    startRotate: 6,
  },
  {
    label: "missing receipt",
    meta: "Espresso machine",
    icon: FileQuestion,
    fromX: "29cqw",
    fromY: "27cqh",
    startRotate: -6,
  },
] as const;

const vaultRows = [
  { icon: Headphones, title: "Wireless headphones", meta: "2 docs" },
  { icon: Coffee, title: "Espresso machine", meta: "Missing" },
  { icon: Cloud, title: "Cloud backup", meta: "01 Jan" },
] as const;

function SolutionCopy() {
  return (
    <div>
      <StoryHeading
        index="03"
        eyebrow="The solution"
        title="Meet your personal ownership companion."
        accent="ownership companion."
      />
      <ScrollReveal delay={0.15} className="mt-5 max-w-md">
        <p className="xt-body-lg text-ink-muted">
          Scattered files become one calm record. XTrack reads each document,
          keeps the original, and links every fact to its source.
        </p>
      </ScrollReveal>
    </div>
  );
}

function FeatureRow({
  feature,
  progress,
  start,
}: {
  feature: (typeof features)[number];
  progress: MotionValue<number>;
  start: number;
}) {
  const reduceMotion = usePrefersReducedMotion();
  const opacity = useTransform(
    progress,
    [start - 0.03, start + 0.04],
    [0.5, 1],
  );
  const Icon = feature.icon;

  return (
    <motion.li
      style={reduceMotion ? { opacity: 1 } : { opacity }}
      className="flex items-start gap-3 rounded-2xl border border-line/70 bg-white/[0.035] p-3"
    >
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-primary/20">
        <Icon aria-hidden="true" className="size-4 text-xtrack-orange" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink">{feature.title}</p>
        <p className="xt-caption mt-0.5 hidden text-ink-muted xl:block">
          {feature.detail}
        </p>
      </div>
    </motion.li>
  );
}

function FeatureList({
  progress,
  className,
}: {
  progress: MotionValue<number>;
  className?: string;
}) {
  return (
    <ul className={cn("space-y-2", className)}>
      {features.map((feature, index) => (
        <FeatureRow
          key={feature.title}
          feature={feature}
          progress={progress}
          start={FEATURE_STARTS[index]}
        />
      ))}
    </ul>
  );
}

function ConvergeCard({
  card,
  progress,
}: {
  card: (typeof scatteredCards)[number];
  progress: MotionValue<number>;
}) {
  const reduceMotion = usePrefersReducedMotion();
  const Icon = card.icon;

  const x = useTransform(progress, [0.06, 0.46], [card.fromX, "0cqw"]);
  const y = useTransform(progress, [0.06, 0.46], [card.fromY, "0cqh"]);
  const rotate = useTransform(
    progress,
    [0.06, 0.46],
    [card.startRotate, 0],
  );
  const scale = useTransform(progress, [0.06, 0.46], [1, 0.86]);
  const opacity = useTransform(
    progress,
    [0, 0.36, 0.5, 1],
    [1, 1, 0, 0],
  );

  return (
    <motion.div
      style={
        reduceMotion
          ? { x: "0cqw", y: "0cqh", rotate: 0, scale: 0.86, opacity: 0 }
          : { x, y, rotate, scale, opacity }
      }
      className="xt-converge-card z-10 w-[clamp(9.5rem,25cqw,13rem)]"
    >
      <div className="xt-glass rounded-2xl p-3 sm:p-3.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-xtrack-primary/20">
            <Icon className="size-3.5 text-xtrack-orange" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[0.78rem] font-semibold text-ink">
              {card.label}
            </p>
            <p className="truncate text-[0.66rem] text-ink-muted">
              {card.meta}
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function ConvergeStage({
  progress,
  className,
}: {
  progress: MotionValue<number>;
  className?: string;
}) {
  const reduceMotion = usePrefersReducedMotion();

  const glowOpacity = useTransform(progress, [0.15, 0.5, 1], [0.25, 0.85, 0.85]);
  const glowScale = useTransform(progress, [0.15, 0.55, 1], [0.6, 1, 1.05]);
  const ringOpacity = useTransform(progress, [0.28, 0.58], [0.15, 0.75]);
  const ringScale = useTransform(progress, [0.28, 0.62], [0.84, 1]);
  const vaultOpacity = useTransform(progress, [0.38, 0.56], [0, 1]);
  const vaultScale = useTransform(progress, [0.38, 0.56], [0.86, 1]);
  const vaultY = useTransform(progress, [0.38, 0.56], [24, 0]);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "xt-converge-stage mx-auto h-[30rem] w-full max-w-[24rem] sm:h-[34rem] sm:max-w-[34rem] lg:h-[min(64vh,32rem)] lg:max-w-none xl:h-[34rem]",
        className,
      )}
    >
      <div className="xt-stage-grid absolute inset-0 rounded-[2rem] opacity-70" />

      <motion.div
        style={
          reduceMotion
            ? { opacity: 0.85, scale: 1 }
            : { opacity: glowOpacity, scale: glowScale }
        }
        className="absolute left-1/2 top-1/2 size-[18rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-xtrack-primary/35 blur-[80px]"
      />

      <motion.div
        style={
          reduceMotion
            ? { opacity: 0.75, scale: 1 }
            : { opacity: ringOpacity, scale: ringScale }
        }
        className="absolute inset-0 flex items-center justify-center"
      >
        <span className="absolute aspect-square w-[56cqw] rounded-full border border-white/[0.08]" />
        <span className="absolute aspect-square w-[78cqw] rounded-full border border-dashed border-white/[0.1]" />
        <span className="absolute aspect-square w-[104cqw] rounded-full border border-white/[0.05]" />
      </motion.div>

      {scatteredCards.map((card) => (
        <ConvergeCard key={card.label} card={card} progress={progress} />
      ))}

      <motion.div
        style={
          reduceMotion
            ? { opacity: 1, scale: 1, y: 0 }
            : { opacity: vaultOpacity, scale: vaultScale, y: vaultY }
        }
        className="xt-converge-card z-20 w-[min(92%,21.5rem)]"
      >
        <div className="xt-glass xt-glass-elevated rounded-[1.75rem] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-xtrack-orange/40 bg-xtrack-orange/10">
                <Vault className="size-4 text-xtrack-orange" />
              </span>
              <div>
                <p className="xt-meta text-ink-subtle">XTrack</p>
                <p className="text-sm font-semibold text-ink">
                  Ownership vault
                </p>
              </div>
            </div>
            <StatusBadge tone="info" icon={CheckCircle2}>
              Organised
            </StatusBadge>
          </div>

          <ul className="mt-4 space-y-1.5">
            {vaultRows.map((row) => {
              const Icon = row.icon;
              return (
                <li
                  key={row.title}
                  className="flex items-center justify-between gap-2 rounded-xl border border-line/70 bg-white/[0.04] px-3 py-2.5"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon className="size-3.5 shrink-0 text-xtrack-orange" />
                    <span className="truncate text-[0.76rem] font-medium text-ink">
                      {row.title}
                    </span>
                  </span>
                  <span className="shrink-0 text-[0.66rem] text-ink-subtle">
                    {row.meta}
                  </span>
                </li>
              );
            })}
          </ul>

          <p className="xt-caption mt-3 text-center text-ink-subtle">
            One place. Every document linked.
          </p>
        </div>
      </motion.div>
    </div>
  );
}

/** Desktop: a tall track with a pinned viewport. */
function SolutionPinned() {
  const trackRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  return (
    <div ref={trackRef} className="relative h-[300vh]">
      <div className="sticky top-0 flex h-dvh items-center pb-6 pt-24">
        <div className="grid w-full items-center gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
          <div className="lg:col-start-1 lg:row-start-1">
            <SolutionCopy />
          </div>

          <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
            <ConvergeStage progress={scrollYProgress} />
          </div>

          <FeatureList
            progress={scrollYProgress}
            className="lg:col-start-1 lg:row-start-2"
          />
        </div>
      </div>
    </div>
  );
}

/** Mobile and tablet: the same beats in natural flow. */
function SolutionFlow() {
  const trackRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start 0.72", "end 0.6"],
  });

  return (
    <div ref={trackRef} className="flex flex-col gap-8">
      <SolutionCopy />
      <ConvergeStage progress={scrollYProgress} className="my-2" />
      <FeatureList progress={scrollYProgress} />
    </div>
  );
}

export function SolutionSection() {
  return (
    <section
      id="solution"
      className="relative scroll-mt-24 py-20 sm:py-28 lg:py-0"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute right-[-12%] top-[18%] size-[34rem] rounded-full bg-xtrack-primary/15 blur-[120px]" />
        <div className="absolute bottom-[6%] left-[-8%] size-[24rem] rounded-full bg-xtrack-orange/[0.06] blur-[110px]" />
      </div>

      <PageContainer size="wide" className="relative">
        <div className="hidden lg:block">
          <SolutionPinned />
        </div>
        <div className="lg:hidden">
          <SolutionFlow />
        </div>
      </PageContainer>
    </section>
  );
}

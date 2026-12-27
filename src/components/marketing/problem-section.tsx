"use client";

import {
  BuriedReceiptVisual,
  BuriedRenewalVisual,
  HiddenWarrantyVisual,
  MissingEvidenceVisual,
} from "@/components/marketing/problem-visuals";
import {
  ScrollReveal,
  StoryHeading,
  StoryScene,
} from "@/components/marketing/story";
import { PageContainer } from "@/components/ui/page-container";
import { cn } from "@/lib/utils";

const problems = [
  {
    index: "01",
    title: "A receipt buried in documents.",
    description:
      "The proof of purchase sits somewhere between downloads, scans, and old files.",
    Visual: BuriedReceiptVisual,
  },
  {
    index: "02",
    title: "A warranty card hidden in a folder.",
    description:
      "The cover you paid for is filed under a name you no longer remember.",
    Visual: HiddenWarrantyVisual,
  },
  {
    index: "03",
    title: "A renewal buried in notifications.",
    description:
      "The notice arrives, then disappears under a week of other alerts.",
    Visual: BuriedRenewalVisual,
  },
  {
    index: "04",
    title: "A product problem with no easy evidence.",
    description:
      "When something breaks, the first question is simple: where is the receipt?",
    Visual: MissingEvidenceVisual,
  },
] as const;

export function ProblemSection() {
  return (
    <section
      id="problem"
      className="relative scroll-mt-24 py-20 sm:py-28 lg:py-36"
    >
      <PageContainer size="wide">
        <div className="grid gap-14 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14 xl:gap-20">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <StoryHeading
              index="02"
              eyebrow="The problem"
              title="Important information. Scattered everywhere."
              accent="Scattered everywhere."
            />

            <ScrollReveal delay={0.15} className="mt-6 max-w-md">
              <p className="xt-body-lg text-ink-muted">
                The details that protect your purchases live in different
                places. When you need them, they are hard to find and easy to
                miss.
              </p>
            </ScrollReveal>

            <ScrollReveal delay={0.25} className="mt-8 max-w-md">
              <div className="xt-glass rounded-2xl p-4 sm:p-5">
                <p className="xt-meta text-ink-subtle">
                  Where your proof usually lives
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {["Downloads", "Inbox", "Photo gallery", "Paper drawer"].map(
                    (place) => (
                      <span
                        key={place}
                        className="rounded-full border border-line bg-white/[0.04] px-3 py-1.5 text-[0.72rem] font-medium text-ink-muted"
                      >
                        {place}
                      </span>
                    ),
                  )}
                </div>
              </div>
            </ScrollReveal>
          </div>

          <div className="space-y-16 sm:space-y-20 lg:space-y-24">
            {problems.map(({ index, title, description, Visual }, position) => {
              const shifted = position % 2 === 1;

              return (
                <StoryScene
                  key={index}
                  className="relative"
                  offset={["start end", "end start"]}
                >
                  <div
                    className={cn(
                      "relative",
                      shifted ? "lg:pl-12 xl:pl-16" : "lg:pr-12 xl:pr-16",
                    )}
                  >
                    <Visual />

                    <div className="relative mt-6 flex items-start gap-4">
                      <span className="xt-meta mt-1.5 shrink-0 text-xtrack-orange">
                        {index}
                      </span>
                      <div>
                        <h3 className="font-display text-xl font-semibold tracking-[-0.025em] text-ink sm:text-2xl">
                          {title}
                        </h3>
                        <p className="xt-body-sm mt-2 max-w-md text-ink-muted">
                          {description}
                        </p>
                      </div>
                    </div>
                  </div>
                </StoryScene>
              );
            })}
          </div>
        </div>
      </PageContainer>
    </section>
  );
}

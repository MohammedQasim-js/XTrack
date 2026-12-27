import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { GlassCard } from "@/components/ui/glass-card";
import { PageContainer } from "@/components/ui/page-container";

export interface LegalPageSection {
  heading: string;
  paragraphs: readonly string[];
}

interface LegalPageProps {
  eyebrow: string;
  title: string;
  updated: string;
  intro: string;
  sections: readonly LegalPageSection[];
}

/** Shared layout for the Privacy and Terms pages. */
export function LegalPage({
  eyebrow,
  title,
  updated,
  intro,
  sections,
}: LegalPageProps) {
  return (
    <PageContainer size="narrow" className="py-12 sm:py-16 lg:py-20">
      <Link
        href="/"
        className="xt-body-sm inline-flex items-center gap-2 font-medium text-ink-muted transition-colors hover:text-ink"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Back to home
      </Link>

      <p className="xt-eyebrow mt-8 flex items-center gap-3 text-ink-subtle">
        <span className="text-xtrack-orange">{eyebrow}</span>
        <span aria-hidden="true" className="h-px w-8 bg-line-strong" />
        <span>Last updated {updated}</span>
      </p>

      <h1 className="xt-story-title mt-5">{title}</h1>

      <p className="xt-body-lg mt-5 max-w-2xl text-ink-muted">{intro}</p>

      <GlassCard padding="lg" className="mt-10">
        <div className="space-y-7">
          {sections.map((section) => (
            <section
              key={section.heading}
              className="border-t border-line/70 pt-7 first:border-t-0 first:pt-0"
            >
              <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-ink">
                {section.heading}
              </h2>
              <div className="mt-3 space-y-3">
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph} className="xt-body-sm text-ink-muted">
                    {paragraph}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </GlassCard>
    </PageContainer>
  );
}

import { ArrowRight, FileText } from "lucide-react";

import { PrimaryButton, SecondaryButton } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { PageContainer } from "@/components/ui/page-container";
import { StatusBadge } from "@/components/ui/status-badge";
import { XTrackLogo } from "@/components/ui/xtrack-logo";

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="flex min-h-dvh items-center justify-center py-16"
    >
      <PageContainer size="narrow">
        <GlassCard
          variant="elevated"
          padding="lg"
          className="flex flex-col items-center text-center"
        >
          <XTrackLogo size="md" />
          <StatusBadge tone="neutral" icon={FileText} className="mt-6">
            404 · Page not found
          </StatusBadge>
          <h1 className="xt-heading-2 mt-5">
            This page is not in the vault.
          </h1>
          <p className="xt-body mt-3 max-w-md text-ink-muted">
            The address may be wrong, or the section is not built yet. Return to
            XTrack to continue.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <PrimaryButton
              href="/"
              icon={<ArrowRight />}
              iconPosition="right"
            >
              Back to home
            </PrimaryButton>
            <SecondaryButton href="/design-system">
              View design system
            </SecondaryButton>
          </div>
        </GlassCard>
      </PageContainer>
    </main>
  );
}

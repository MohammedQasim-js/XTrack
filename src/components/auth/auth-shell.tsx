import { ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";

import { GlassCard } from "@/components/ui/glass-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { XTrackLogo } from "@/components/ui/xtrack-logo";

interface AuthShellProps {
  title: string;
  description: string;
  children: ReactNode;
  footnote?: ReactNode;
}

export function AuthShell({
  title,
  description,
  children,
  footnote,
}: AuthShellProps) {
  return (
    <main
      id="main-content"
      className="flex min-h-dvh items-center justify-center px-5 py-12 sm:px-8"
    >
      <div className="w-full max-w-md">
        <div className="mb-7 flex justify-center">
          <XTrackLogo
            href="/"
            size="lg"
            showTagline
            className="items-center text-center"
          />
        </div>

        <GlassCard
          variant="elevated"
          padding="lg"
          className="relative overflow-hidden"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 size-52 rounded-full bg-xtrack-primary/25 blur-3xl"
          />
          <div className="relative">
            <StatusBadge tone="info" icon={ShieldCheck}>
              Secure access
            </StatusBadge>
            <h1 className="xt-heading-2 mt-5">{title}</h1>
            <p className="xt-body mt-3 text-ink-muted">{description}</p>
            <div className="mt-7">{children}</div>
            {footnote ? (
              <div className="mt-6 border-t border-line pt-5 text-center">
                <p className="xt-body-sm text-ink-muted">{footnote}</p>
              </div>
            ) : null}
          </div>
        </GlassCard>
      </div>
    </main>
  );
}

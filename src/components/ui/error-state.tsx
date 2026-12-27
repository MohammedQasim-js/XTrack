import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import { GlassCard } from "@/components/ui/glass-card";
import { cn } from "@/lib/utils";

interface ErrorStateProps {
  title?: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function ErrorState({
  title = "Something went wrong",
  description = "We could not load this view. Try again, or come back in a moment.",
  action,
  className,
}: ErrorStateProps) {
  return (
    <GlassCard
      variant="default"
      padding="lg"
      role="alert"
      className={cn("border-xtrack-orange/35", className)}
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl border border-xtrack-orange/40 bg-xtrack-orange/12 text-xtrack-orange">
          <TriangleAlert aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="xt-heading-3">{title}</h3>
          <p className="xt-body mt-2 max-w-2xl text-ink-muted">
            {description}
          </p>
          {action ? (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {action}
            </div>
          ) : null}
        </div>
      </div>
    </GlassCard>
  );
}

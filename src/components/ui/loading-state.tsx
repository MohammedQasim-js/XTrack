import { LoaderCircle } from "lucide-react";

import { GlassCard } from "@/components/ui/glass-card";
import { cn } from "@/lib/utils";

const skeletonWidths = ["100%", "82%", "64%", "90%", "72%", "56%"];

interface LoadingStateProps {
  label?: string;
  description?: string;
  variant?: "skeleton" | "spinner";
  rows?: number;
  className?: string;
}

export function LoadingState({
  label = "Loading",
  description,
  variant = "skeleton",
  rows = 3,
  className,
}: LoadingStateProps) {
  const rowCount = Math.min(Math.max(rows, 1), skeletonWidths.length);

  if (variant === "spinner") {
    return (
      <GlassCard
        variant="subtle"
        padding="lg"
        role="status"
        aria-live="polite"
        className={cn("flex flex-col items-center text-center", className)}
      >
        <LoaderCircle
          aria-hidden="true"
          className="size-7 animate-spin text-xtrack-orange motion-reduce:animate-none"
        />
        <p className="xt-body-sm mt-4 font-medium text-ink">{label}</p>
        {description ? (
          <p className="xt-caption mt-1.5 max-w-sm text-ink-muted">
            {description}
          </p>
        ) : null}
      </GlassCard>
    );
  }

  return (
    <GlassCard
      variant="subtle"
      padding="lg"
      role="status"
      aria-live="polite"
      className={className}
    >
      <div className="flex items-center gap-3">
        <LoaderCircle
          aria-hidden="true"
          className="size-4 animate-spin text-xtrack-orange motion-reduce:animate-none"
        />
        <p className="xt-body-sm font-medium text-ink">{label}</p>
      </div>
      {description ? (
        <p className="xt-caption mt-1.5 text-ink-muted">{description}</p>
      ) : null}
      <div aria-hidden="true" className="mt-5 space-y-3">
        {skeletonWidths.slice(0, rowCount).map((width, index) => (
          <div
            key={width}
            className="xt-skeleton h-3.5"
            style={{ width }}
            data-row={index}
          />
        ))}
      </div>
    </GlassCard>
  );
}

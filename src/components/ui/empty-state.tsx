import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { GlassCard } from "@/components/ui/glass-card";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  title: string;
  description?: ReactNode;
  icon?: LucideIcon;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon: Icon,
  action,
  className,
}: EmptyStateProps) {
  return (
    <GlassCard
      variant="subtle"
      padding="lg"
      className={cn("flex flex-col items-center text-center", className)}
    >
      {Icon ? (
        <span className="mb-5 inline-flex size-14 items-center justify-center rounded-2xl border border-line bg-xtrack-primary/15">
          <Icon aria-hidden="true" className="size-6 text-xtrack-orange" />
        </span>
      ) : null}
      <h3 className="xt-heading-3">{title}</h3>
      {description ? (
        <p className="xt-body mt-2 max-w-md text-ink-muted">{description}</p>
      ) : null}
      {action ? (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {action}
        </div>
      ) : null}
    </GlassCard>
  );
}

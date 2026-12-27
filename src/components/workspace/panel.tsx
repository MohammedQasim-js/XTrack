import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { GlassCard } from "@/components/ui/glass-card";
import { cn } from "@/lib/utils";

interface WorkspacePanelProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Classes for the body wrapper. Defaults to padded content. */
  bodyClassName?: string;
}

/** Glass panel with a consistent header, used across workspace pages. */
export function WorkspacePanel({
  title,
  description,
  icon: Icon,
  action,
  children,
  className,
  bodyClassName,
}: WorkspacePanelProps) {
  return (
    <GlassCard
      variant="default"
      padding="none"
      className={cn("flex min-w-0 flex-col overflow-hidden", className)}
    >
      <div className="flex items-start justify-between gap-3 px-5 pb-4 pt-5 sm:px-6 sm:pt-6">
        <div className="flex min-w-0 items-start gap-3">
          {Icon ? (
            <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-primary/20 text-xtrack-orange">
              <Icon aria-hidden="true" className="size-4" />
            </span>
          ) : null}
          <div className="min-w-0">
            <h2 className="xt-heading-3">{title}</h2>
            {description ? (
              <p className="xt-caption mt-1 text-ink-muted">{description}</p>
            ) : null}
          </div>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div
        className={cn(
          "min-h-0 flex-1",
          bodyClassName ?? "px-5 pb-5 sm:px-6 sm:pb-6",
        )}
      >
        {children}
      </div>
    </GlassCard>
  );
}

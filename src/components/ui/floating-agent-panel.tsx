import { Sparkles, type LucideIcon } from "lucide-react";
import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils";

interface FloatingAgentPanelProps extends HTMLAttributes<HTMLDivElement> {
  title: string;
  eyebrow?: string;
  icon?: LucideIcon;
}

/** Presentational shell for agent status, traces, and saved draft previews. */
export function FloatingAgentPanel({
  title,
  eyebrow = "XTrack agent",
  icon: Icon = Sparkles,
  className,
  children,
  ...props
}: FloatingAgentPanelProps) {
  return (
    <div
      className={cn("xt-glass xt-glass-agent p-5", className)}
      {...props}
    >
      <div className="mb-4 flex items-center gap-3">
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-xtrack-primary/40 bg-xtrack-primary/25 text-ink">
          <Icon aria-hidden="true" className="size-4 text-xtrack-orange" />
        </span>
        <div className="min-w-0">
          <p className="xt-meta text-ink-subtle">{eyebrow}</p>
          <p className="xt-body-sm font-semibold text-ink">{title}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

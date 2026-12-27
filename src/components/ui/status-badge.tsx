import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import type { StatusTone } from "@/types";

const toneClasses: Record<StatusTone, string> = {
  neutral: "xt-badge-neutral",
  info: "xt-badge-info",
  success: "xt-badge-success",
  warning: "xt-badge-warning",
  danger: "xt-badge-danger",
};

interface StatusBadgeProps {
  children: ReactNode;
  tone?: StatusTone;
  icon?: LucideIcon;
  dot?: boolean;
  className?: string;
}

/**
 * Status is always shown with text. Colour and shape only support the label,
 * so the meaning never depends on colour alone.
 */
export function StatusBadge({
  children,
  tone = "neutral",
  icon: Icon,
  dot = false,
  className,
}: StatusBadgeProps) {
  return (
    <span className={cn("xt-badge", toneClasses[tone], className)}>
      {Icon ? (
        <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      ) : dot ? (
        <span
          aria-hidden="true"
          className="size-1.5 shrink-0 rounded-full bg-current"
        />
      ) : null}
      {children}
    </span>
  );
}

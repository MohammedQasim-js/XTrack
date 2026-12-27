import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils";

const variantClasses = {
  default: "xt-glass",
  subtle: "xt-glass xt-glass-subtle",
  elevated: "xt-glass xt-glass-elevated",
  interactive: "xt-glass xt-glass-interactive",
} as const;

const paddingClasses = {
  none: "",
  sm: "p-4 sm:p-5",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
} as const;

export interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: keyof typeof variantClasses;
  padding?: keyof typeof paddingClasses;
}

export function GlassCard({
  variant = "default",
  padding = "md",
  className,
  ...props
}: GlassCardProps) {
  return (
    <div
      className={cn(variantClasses[variant], paddingClasses[padding], className)}
      {...props}
    />
  );
}

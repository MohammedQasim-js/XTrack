import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils";

interface GlassNavbarProps extends HTMLAttributes<HTMLElement> {
  as?: "nav" | "header" | "div";
}

export function GlassNavbar({
  as: Component = "nav",
  className,
  ...props
}: GlassNavbarProps) {
  return <Component className={cn("xt-glass-nav", className)} {...props} />;
}

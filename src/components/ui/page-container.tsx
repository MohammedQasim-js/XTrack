import type { ElementType, ReactNode } from "react";

import { cn } from "@/lib/utils";

const widthClasses = {
  narrow: "max-w-3xl",
  default: "max-w-6xl",
  wide: "max-w-7xl",
  full: "max-w-none",
} as const;

interface PageContainerProps {
  children: ReactNode;
  size?: keyof typeof widthClasses;
  as?: ElementType;
  className?: string;
}

export function PageContainer({
  children,
  size = "default",
  as: Component = "div",
  className,
}: PageContainerProps) {
  return (
    <Component
      className={cn(
        "mx-auto w-full px-5 sm:px-8 lg:px-10",
        widthClasses[size],
        className,
      )}
    >
      {children}
    </Component>
  );
}

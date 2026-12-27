import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface ShowcaseSectionProps {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  className?: string;
}

export function ShowcaseSection({
  id,
  eyebrow,
  title,
  description,
  children,
  className,
}: ShowcaseSectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(
        "scroll-mt-28 border-t border-line/70 pt-10 sm:pt-12",
        className,
      )}
    >
      <div className="mb-7 max-w-3xl">
        <p className="xt-eyebrow text-xtrack-orange">{eyebrow}</p>
        <h2 id={`${id}-title`} className="xt-heading-2 mt-3">
          {title}
        </h2>
        <p className="xt-body mt-3 text-ink-muted">{description}</p>
      </div>
      {children}
    </section>
  );
}

export function ShowcaseLabel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <h3 className={cn("xt-meta mb-3 text-ink-subtle", className)}>
      {children}
    </h3>
  );
}

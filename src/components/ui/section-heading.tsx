import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

const headingClasses = {
  h1: "xt-heading-1",
  h2: "xt-heading-2",
  h3: "xt-heading-3",
} as const;

interface SectionHeadingProps {
  title: ReactNode;
  eyebrow?: string;
  description?: ReactNode;
  as?: keyof typeof headingClasses;
  align?: "left" | "center";
  actions?: ReactNode;
  className?: string;
  id?: string;
}

export function SectionHeading({
  title,
  eyebrow,
  description,
  as = "h2",
  align = "left",
  actions,
  className,
  id,
}: SectionHeadingProps) {
  const Heading = as;
  const centered = align === "center";

  return (
    <div
      className={cn(
        "flex flex-col gap-5",
        centered
          ? "items-center text-center"
          : "md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div className={cn("max-w-3xl", centered && "mx-auto")}>
        {eyebrow ? (
          <p className="xt-eyebrow mb-3 text-xtrack-orange">{eyebrow}</p>
        ) : null}
        <Heading id={id} className={headingClasses[as]}>
          {title}
        </Heading>
        {description ? (
          <p className="xt-body-lg mt-4 text-ink-muted">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          {actions}
        </div>
      ) : null}
    </div>
  );
}

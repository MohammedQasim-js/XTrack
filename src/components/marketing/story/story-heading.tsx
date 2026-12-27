import { cn } from "@/lib/utils";

import { TextReveal } from "./text-reveal";

interface StoryHeadingProps {
  index: string;
  eyebrow: string;
  title: string;
  accent?: string;
  as?: "h1" | "h2";
  className?: string;
  titleClassName?: string;
  delay?: number;
}

/** Section marker: small numbered eyebrow plus a word-staggered headline. */
export function StoryHeading({
  index,
  eyebrow,
  title,
  accent,
  as = "h2",
  className,
  titleClassName,
  delay = 0,
}: StoryHeadingProps) {
  return (
    <div className={className}>
      <p className="xt-eyebrow flex items-center gap-3 text-ink-subtle">
        <span className="text-xtrack-orange">{index}</span>
        <span aria-hidden="true" className="h-px w-8 bg-line-strong" />
        <span>{eyebrow}</span>
      </p>
      <TextReveal
        as={as}
        text={title}
        accent={accent}
        delay={delay}
        className={cn("xt-story-title mt-5", titleClassName)}
      />
    </div>
  );
}

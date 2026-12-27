import Link from "next/link";

import { cn } from "@/lib/utils";

const sizeStyles = {
  sm: {
    wordmark: "text-xl",
    tagline: "text-[0.56rem] tracking-[0.18em]",
  },
  md: {
    wordmark: "text-2xl sm:text-[1.7rem]",
    tagline: "text-[0.6rem] tracking-[0.16em]",
  },
  lg: {
    wordmark: "text-4xl sm:text-5xl",
    tagline: "text-[0.62rem] tracking-[0.15em] sm:text-[0.7rem]",
  },
} as const;

type XTrackLogoSize = keyof typeof sizeStyles;

interface XTrackLogoProps {
  size?: XTrackLogoSize;
  showTagline?: boolean;
  href?: string;
  className?: string;
}

/**
 * Text-based wordmark. Every layout renders this component, so the logo can
 * later change to a symbol or image without touching page structure.
 */
export function XTrackLogo({
  size = "md",
  showTagline = false,
  href,
  className,
}: XTrackLogoProps) {
  const content = (
    <span className={cn("inline-flex flex-col items-start", className)}>
      <span
        className={cn(
          "font-display font-bold leading-none tracking-[-0.05em]",
          sizeStyles[size].wordmark,
        )}
        aria-hidden="true"
      >
        <span className="text-xtrack-orange">X</span>
        <span className="text-ink">Track</span>
      </span>
      {showTagline ? (
        <span
          className={cn(
            "mt-2 max-w-[22rem] font-semibold uppercase leading-relaxed text-ink-subtle",
            sizeStyles[size].tagline,
          )}
        >
          Tracking what matters. Guiding what&apos;s next.
        </span>
      ) : null}
    </span>
  );

  if (href) {
    return (
      <Link
        href={href}
        aria-label="XTrack home"
        className="inline-flex rounded-lg"
      >
        {content}
      </Link>
    );
  }

  return (
    <span role="img" aria-label="XTrack" className="inline-flex">
      {content}
    </span>
  );
}

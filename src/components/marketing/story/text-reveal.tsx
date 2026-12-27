"use client";

import { motion, type Variants } from "motion/react";

import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { xtrackEase } from "@/lib/motion";
import { cn } from "@/lib/utils";

type TextRevealTag = "h1" | "h2" | "h3" | "p" | "div" | "span";

interface TextRevealProps {
  /** Full copy. Screen readers get this exact text as one string. */
  text: string;
  /** Optional substring that is shown in the accent colour. */
  accent?: string;
  as?: TextRevealTag;
  className?: string;
  delay?: number;
  amount?: number;
}

interface WordToken {
  word: string;
  accent: boolean;
}

function buildWords(text: string, accent?: string): WordToken[] {
  const tokens: WordToken[] = [];

  const push = (part: string, highlighted: boolean) => {
    part
      .split(/\s+/)
      .filter(Boolean)
      .forEach((word) => tokens.push({ word, accent: highlighted }));
  };

  if (accent) {
    const index = text.indexOf(accent);

    if (index >= 0) {
      push(text.slice(0, index), false);
      push(accent, true);
      push(text.slice(index + accent.length), false);
      return tokens;
    }
  }

  push(text, false);
  return tokens;
}

/** Headline reveal: words rise into place one after another. */
export function TextReveal({
  text,
  accent,
  as: Tag = "h2",
  className,
  delay = 0,
  amount = 0.35,
}: TextRevealProps) {
  const reduceMotion = usePrefersReducedMotion();
  const words = buildWords(text, accent);

  const container: Variants = {
    hidden: {},
    show: {
      transition: {
        delayChildren: reduceMotion ? 0 : delay,
        staggerChildren: reduceMotion ? 0 : 0.045,
      },
    },
  };

  const word: Variants = {
    hidden: {
      opacity: 0,
      y: reduceMotion ? 0 : "0.4em",
      filter: reduceMotion ? "none" : "blur(6px)",
    },
    show: {
      opacity: 1,
      y: 0,
      filter: "blur(0px)",
      transition: {
        duration: reduceMotion ? 0 : 0.55,
        ease: xtrackEase,
      },
    },
  };

  return (
    <Tag className={className}>
      <span className="sr-only">{text}</span>
      <motion.span
        aria-hidden="true"
        className="inline"
        variants={container}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount }}
      >
        {words.map((token, index) => (
          <span key={`${token.word}-${index}`}>
            <motion.span
              variants={word}
              className={cn(
                "inline-block",
                token.accent && "text-xtrack-orange",
              )}
            >
              {token.word}
            </motion.span>
            {index < words.length - 1 ? " " : null}
          </span>
        ))}
      </motion.span>
    </Tag>
  );
}

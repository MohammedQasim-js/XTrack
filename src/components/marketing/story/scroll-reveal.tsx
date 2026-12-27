"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { xtrackEase } from "@/lib/motion";

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  x?: number;
  duration?: number;
  amount?: number;
  once?: boolean;
}

/** Fades and lifts its children once when they scroll into view. */
export function ScrollReveal({
  children,
  className,
  delay = 0,
  y = 22,
  x = 0,
  duration = 0.6,
  amount = 0.2,
  once = true,
}: ScrollRevealProps) {
  const reduceMotion = usePrefersReducedMotion();

  return (
    <motion.div
      className={className}
      initial={{
        opacity: 0,
        x: reduceMotion ? 0 : x,
        y: reduceMotion ? 0 : y,
      }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once, amount }}
      transition={{
        duration: reduceMotion ? 0 : duration,
        ease: xtrackEase,
        delay: reduceMotion ? 0 : delay,
      }}
    >
      {children}
    </motion.div>
  );
}

"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";

interface FloatingProps {
  children: ReactNode;
  className?: string;
  /** Travel in px. Keep it small so cards never distract from reading. */
  distance?: number;
  duration?: number;
  delay?: number;
  rotate?: number;
}

/** Restrained idle float. The motion is removed for reduced-motion users. */
export function Floating({
  children,
  className,
  distance = 8,
  duration = 7,
  delay = 0,
  rotate = 0,
}: FloatingProps) {
  const reduceMotion = usePrefersReducedMotion();

  if (reduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      animate={{
        y: [0, -distance, 0],
        rotate: rotate === 0 ? 0 : [0, rotate, 0],
      }}
      transition={{
        duration,
        delay,
        repeat: Infinity,
        ease: "easeInOut",
      }}
    >
      {children}
    </motion.div>
  );
}

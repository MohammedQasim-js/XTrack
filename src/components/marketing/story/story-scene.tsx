"use client";

import { createContext, useContext, useRef, type ReactNode } from "react";
import {
  motion,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";

import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";

type SceneOffset = NonNullable<Parameters<typeof useScroll>[0]>["offset"];

const StoryProgressContext = createContext<MotionValue<number> | null>(null);

interface StorySceneProps {
  children: ReactNode;
  className?: string;
  /** Scroll range that drives this scene. Defaults to "enters bottom → leaves top". */
  offset?: SceneOffset;
}

/**
 * A scroll-linked scene. It measures its own place in the viewport and shares
 * a 0 → 1 progress value with every ParallaxLayer inside it.
 */
export function StoryScene({
  children,
  className,
  offset = ["start end", "end start"],
}: StorySceneProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset });

  return (
    <StoryProgressContext.Provider value={scrollYProgress}>
      <div ref={ref} className={className}>
        {children}
      </div>
    </StoryProgressContext.Provider>
  );
}

/** Read the progress of the nearest StoryScene. */
export function useStoryProgress(): MotionValue<number> {
  const progress = useContext(StoryProgressContext);

  if (!progress) {
    throw new Error("useStoryProgress must be used inside <StoryScene>.");
  }

  return progress;
}

interface ParallaxLayerProps {
  children: ReactNode;
  className?: string;
  /** Vertical offset in px at the start of the scene. */
  from?: number;
  /** Vertical offset in px at the end of the scene. */
  to?: number;
  /** Half-range of rotation in degrees; 0 keeps the layer level. */
  rotate?: number;
  scaleFrom?: number;
  scaleTo?: number;
}

/**
 * One depth layer inside a StoryScene. Layers with different from/to values
 * move at different speeds, which creates the parallax depth.
 */
export function ParallaxLayer(props: ParallaxLayerProps) {
  const progress = useContext(StoryProgressContext);

  if (!progress) {
    return <div className={props.className}>{props.children}</div>;
  }

  return <ParallaxLayerInner {...props} progress={progress} />;
}

function ParallaxLayerInner({
  children,
  className,
  from = 40,
  to = -40,
  rotate = 0,
  scaleFrom = 1,
  scaleTo = 1,
  progress,
}: ParallaxLayerProps & { progress: MotionValue<number> }) {
  const reduceMotion = usePrefersReducedMotion();
  const y = useTransform(progress, [0, 1], [from, to]);
  const rotation = useTransform(progress, [0, 1], [-rotate, rotate]);
  const scale = useTransform(progress, [0, 1], [scaleFrom, scaleTo]);

  // Reduced motion swaps the scroll-linked values for a still layer. The
  // style object changes explicitly, so the switch holds after hydration.
  return (
    <motion.div
      className={className}
      style={
        reduceMotion ? { y: 0, rotate: 0, scale: 1 } : { y, rotate: rotation, scale }
      }
    >
      {children}
    </motion.div>
  );
}

"use client";

import { useReducedMotion } from "motion/react";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * False during SSR and hydration, true once the client has mounted.
 * Motion branches on this value, so it must be identical on the server and
 * on the first client render to keep hydration clean.
 */
function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/**
 * One place for reduced-motion checks so every JS animation follows the
 * operating-system setting. CSS animations are handled in src/styles/base.css.
 *
 * The preference resolves right after hydration. Server HTML and the first
 * client render always use the full-motion branch; reduced-motion users then
 * switch to the still version before any below-the-fold scene is revealed.
 */
export function usePrefersReducedMotion(): boolean {
  const prefersReduced = useReducedMotion() ?? false;
  const hydrated = useHydrated();

  return hydrated && prefersReduced;
}

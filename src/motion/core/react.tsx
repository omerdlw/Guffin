"use client";

import { useSyncExternalStore } from "react";
import { REDUCED_MOTION_QUERY, sharedEngine } from "./engine";

export const useEngine = sharedEngine;

function subscribeReducedMotion(change: () => void) {
  const media = matchMedia(REDUCED_MOTION_QUERY);
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
}

/**
 * Whether the reader asked for less motion. False on the server and through
 * hydration, so markup that depends on it never mismatches; the one hook for
 * this across the app (`@/motion` exports it).
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  );
}

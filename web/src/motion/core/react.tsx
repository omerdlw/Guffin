"use client";

import { useSyncExternalStore } from "react";
import { REDUCED_MOTION_QUERY, sharedEngine } from "./engine";

export const useEngine = sharedEngine;

function subscribeReducedMotion(change: () => void) {
  const media = matchMedia(REDUCED_MOTION_QUERY);
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
}

export function useHydratedReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  );
}

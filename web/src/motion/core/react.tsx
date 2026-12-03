"use client";

import { useEffect, useSyncExternalStore } from "react";
import { REDUCED_MOTION_QUERY, sharedEngine } from "./engine";
import { driverOf } from "./scroll";

export const useEngine = sharedEngine;

export function useScrollDriver() {
  return driverOf(sharedEngine());
}

export function ScrollDriver(): null {
  useEffect(() => {
    const driver = driverOf(sharedEngine());
    driver.start();
    return () => driver.stop();
  }, []);
  return null;
}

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

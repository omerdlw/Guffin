import { defineMotion, gpuTransform } from "@omerdlw/base-framework/utils";
import type { Bezier } from "@/motion/choreography/choreo";
import {
  EASE_EXIT,
  EASE_LIGHT,
  exit,
  LINEAR,
  type SpringName,
  SPRINGS,
} from "@/motion/choreography/pace";

export { SPRINGS, STAGGER } from "@/motion/choreography/pace";

export const INSTANT = { type: "tween", duration: 0 } as const;

export const moduleMotion = defineMotion({
  reducedMotion: "user",
  still: INSTANT,
});

export const TRAVEL = {
  hair: 3,
  nudge: 5,
  step: 8,
  rise: 13,
  reach: 21,
  stride: 34,
} as const;

export const tween = (duration: number, ease: Bezier, delay = 0) => ({
  type: "tween" as const,
  duration,
  ease,
  delay,
});

/** A module's move on a named spring. */
export const spring = (name: SpringName, delay = 0) => ({
  type: "spring" as const,
  visualDuration: SPRINGS[name].duration as number,
  bounce: SPRINGS[name].bounce as number,
  delay,
});

/**
 * A size (width, height, a layout move) on a named spring's time, never
 * overshooting: a size that swings past its mark lays its content out twice,
 * and text and glass shake as it comes back.
 */
export const size = (name: SpringName, delay = 0) => ({
  ...spring(name, delay),
  bounce: 0,
});

export const leave = (name: SpringName) =>
  tween(exit(name).duration, EASE_EXIT);

/** Opacity beside a move: it only covers the first 120ms. */
export const cover = (delay = 0) => tween(0.12, LINEAR, delay);

/** Light coming up: a backdrop, never a thing that moves. */
export const light = () => tween(SPRINGS.smooth.duration, EASE_LIGHT);

export { EASE_EXIT };

export const at = (y = 0, scale = 1, x = 0) => gpuTransform(y, scale, x);

export const away = (y = 0, scale = 1) => ({
  opacity: 0,
  transform: at(y, scale),
});
export const here = (opacity = 1) => ({ opacity, transform: at() });

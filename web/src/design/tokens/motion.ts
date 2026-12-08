import { defineMotion, gpuTransform } from "@omerdlw/base-framework/utils";
import type { Bezier } from "@/motion/choreography/choreo";
import { bounce, STAGGER as PAGE } from "@/motion/choreography/pace";

export {
  beat,
  CRITICAL,
  DEVELOP,
  LEAVE,
  SETTLE,
  TOUCH,
  tone,
} from "@/motion/choreography/pace";

export const INSTANT = { type: "tween", duration: 0 } as const;

export const moduleMotion = defineMotion({
  reducedMotion: "user",
  still: INSTANT,
});

export const STAGGER = {
  item: PAGE.word,
  line: PAGE.item,
  step: PAGE.row,
} as const;
export const TRAVEL = {
  hair: 3,
  nudge: 5,
  step: 8,
  rise: 13,
  reach: 21,
  stride: 34,
} as const;

type Ease = Bezier;

export const tween = (duration: number, ease: Ease, delay = 0) => ({
  type: "tween" as const,
  duration,
  ease,
  delay,
});

export const spring = (visualDuration: number, overshoot?: number) => ({
  type: "spring" as const,
  visualDuration,
  bounce: bounce(overshoot),
});

export const at = (y = 0, scale = 1, x = 0) => gpuTransform(y, scale, x);

export const away = (y = 0, scale = 1) => ({
  opacity: 0,
  transform: at(y, scale),
});
export const here = (opacity = 1) => ({ opacity, transform: at() });

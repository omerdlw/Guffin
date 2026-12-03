import { tone } from "@/design/theme/motion";
import { clamp } from "@/motion/core/math";

export const FEEL = {
  press: tone(8, 9),
  hover: tone(8),
  slide: tone(7, 7),
  drag: tone(15),
  glassOn: tone(11, 8),
  glassOff: tone(7, 13),
  jelly: tone(7, 4),
  open: tone(7, 9),
  close: tone(9, 13),
} as const;

const HOVER_GROW_PX = 1;
const PRESS_GROW_PX = 2;
export const LENS_SCALE = 1.55;

const grown = (px: number, width: number, height: number) => ({
  sx: 1 + (2 * px) / Math.max(width, 1),
  sy: 1 + (2 * px) / Math.max(height, 1),
});

export function hoverScale(width: number, height: number) {
  return grown(HOVER_GROW_PX, width, height);
}

export function pressScale(width: number, height: number) {
  return grown(PRESS_GROW_PX, width, height);
}

const HANDOFF = {
  outFrom: 0.02,
  outTo: 0.3,
  outBlur: 3,
  inFrom: 0.4,
  inTo: 0.9,
  inBlur: 6,
  staggerMost: 8,
} as const;

const ROW_DELAY = (1 - HANDOFF.inTo) / HANDOFF.staggerMost;

const smooth = (from: number, to: number, x: number) => {
  const t = clamp((x - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

export function handoffOut(progress: number) {
  const t = smooth(HANDOFF.outFrom, HANDOFF.outTo, progress);
  return { opacity: 1 - t, blur: HANDOFF.outBlur * t };
}

export function handoffIn(progress: number, index = 0) {
  const delay = ROW_DELAY * clamp(index, 0, HANDOFF.staggerMost);
  const t = smooth(HANDOFF.inFrom + delay, HANDOFF.inTo + delay, progress);
  return { opacity: t, blur: HANDOFF.inBlur * (1 - t) };
}

export function handoffRow(
  progress: number,
  index: number,
  firstShown: number,
) {
  const offset = index - firstShown;
  if (offset >= 0 && offset <= HANDOFF.staggerMost) {
    return handoffIn(progress, offset);
  }
  return { opacity: progress >= 1 ? 1 : 0, blur: 0 };
}

const MOTION_TINT_MOST = 0.3;

export function motionTint(speed: number, reference: number) {
  return clamp(Math.abs(speed) / reference, 0, 1) * MOTION_TINT_MOST;
}

export function tintFor(amount: number) {
  if (amount < 0.005) return "";
  const percent = Math.round(amount * 100);
  return `color-mix(in oklab, var(--liquid-tint), var(--plate) ${percent}%)`;
}

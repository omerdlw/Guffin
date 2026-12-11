import { fixed, PHI } from "@/design/tokens/harmony";
import { oscillate } from "../core/math";
import type { Bezier, Enter, Look, TextMoves } from "./choreo";

/*
 * The motion vocabulary: four springs, two curves, one stagger, and one
 * entrance per material. A spring is the pair SwiftUI uses, so a value can be
 * carried to the iOS app.
 */
export const SPRINGS = {
  touch: { duration: 0.25, bounce: 0 },
  snappy: { duration: 0.35, bounce: 0.15 },
  smooth: { duration: 0.55, bounce: 0 },
  heavy: { duration: 0.9, bounce: 0.1 },
} as const;

export type SpringName = keyof typeof SPRINGS;

/** Light and colour coming up on a picture. */
export const EASE_LIGHT: Bezier = [0.382, 0, 0.146, 1];
/** Anything leaving. */
export const EASE_EXIT: Bezier = [0.618, 0, 0.854, 0.382];
export const LINEAR: Bezier = [0, 0, 1, 1];

export const STAGGER = 0.04;
export const STAGGER_CAP = 8;
export const EXIT = 0.6;
export const GLIDE = 0.32;
/** How long a page's own opening plays before the first row below it. */
export const OPENING = 0.35;

const STILL = 0.001;
const SAMPLES = 32;

const milli = (value: number) => Math.round(value * 1000) / 1000;

export function physics(name: SpringName) {
  const { duration, bounce } = SPRINGS[name];
  const omega = (2 * Math.PI) / duration;
  return { stiffness: omega ** 2, damping: 2 * (1 - bounce) * omega };
}

/** The spring as CSS reads it: how long until it rests, and its shape. */
function sample(name: SpringName) {
  const feel = physics(name);
  const at = (t: number) => oscillate(0, 0, 1, feel, t)[0];
  const step = SPRINGS[name].duration / 100;
  let rest = 0;
  for (let t = step; t <= SPRINGS[name].duration * 4; t += step)
    if (Math.abs(1 - at(t)) > STILL) rest = t + step;
  const points = Array.from({ length: SAMPLES }, (_, index) =>
    fixed(at((rest * index) / SAMPLES), 3),
  );
  const ease = `linear(${[...points, 1].join(", ")})` as const;
  return { duration: milli(rest), ease };
}

const SAMPLED = {
  touch: sample("touch"),
  snappy: sample("snappy"),
  smooth: sample("smooth"),
  heavy: sample("heavy"),
};

/** A move on a named spring: spread it into a hover, press, rest or follow. */
export const spring = (name: SpringName) => ({ ...SAMPLED[name] });

/** Leaving takes about 60% of the arrival and never bounces. */
export const exit = (name: SpringName) => ({
  duration: milli(SPRINGS[name].duration * EXIT),
  ease: EASE_EXIT,
});

/** A spring for code that moves something itself, such as a scroll. */
export function pan(name: SpringName) {
  const feel = physics(name);
  const { duration } = SAMPLED[name];
  return {
    duration,
    ease: (t: number) =>
      t >= 1 ? 1 : oscillate(0, 0, 1, feel, t * duration)[0],
  };
}

type More = Partial<Enter>;

const enter = (name: SpringName, from: Look, more: More): Enter => ({
  on: "view",
  from,
  ...spring(name),
  ...more,
});

/** A card is dealt: it has weight and comes from the side its row scrolls from. */
export const deal = (more: More = {}): Enter =>
  enter("heavy", { opacity: 0, x: 28, rotate: 2 }, more);

/** A poster, portrait or mark lands first. */
export const land = (more: More = {}): Enter =>
  enter("heavy", { opacity: 0, y: 28, scale: 0.92 }, more);

/** A headline rises from behind its own baseline. */
export const riseLines = (more: More = {}): Enter =>
  enter("smooth", { y: "100%", clip: "inset(0 0 100% 0)" }, more);

/** The same, line by line, for a headline split into words. */
export const lines = (more: More = {}): TextMoves => ({
  by: "word",
  mask: true,
  stagger: 0,
  line: STAGGER * 2,
  enter: enter("smooth", { y: "110%" }, more),
});

/** Text moves as one block and has no motion of its own: reading starts at once. */
export const settle = (more: More = {}): Enter =>
  enter("smooth", { opacity: 0, y: 12 }, more);

/** A rule, a chart or a rating is drawn from its origin. */
export const draw = (more: More = {}): Enter =>
  enter("smooth", { clip: "inset(0 100% 0 0)" }, more);

/** A picture exposes: dark and slightly close, then the light comes up. */
export const expose = (more: More = {}): { screen: Enter; picture: Enter } => ({
  screen: {
    on: "ready",
    from: { opacity: 0, scale: 1.12 },
    duration: PHI,
    ease: EASE_LIGHT,
    ...more,
  },
  picture: {
    on: "ready",
    from: { bright: 0.236, saturate: 0 },
    duration: PHI,
    ease: EASE_LIGHT,
    ...more,
  },
});

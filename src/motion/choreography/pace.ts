import { fixed, PHI } from "@/design/tokens/harmony";
import { feel, oscillate } from "../core/math";
import type { Bezier, Enter, Moves } from "./choreo";

/*
 * The motion vocabulary: four springs and a few curves. A spring is the pair
 * SwiftUI uses, so a value can be carried to the iOS app.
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
const EXIT = 0.6;
/** How long a hover mark or a tip pans from one place to the next. */
export const PAN_TIME = 0.32;

const STILL = 0.001;
const SAMPLES = 32;

const milli = (value: number) => Math.round(value * 1000) / 1000;

/** The spring as CSS reads it: how long until it rests, and its shape. */
function sample(name: SpringName) {
  const springFeel = feel(SPRINGS[name]);
  const at = (t: number) => oscillate(0, 0, 1, springFeel, t)[0];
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

type More = Partial<Enter>;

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

/** The picture's layer only fades in: the projector brings up its light. */
export const premiere = (more: More = {}): { screen: Enter; spill: Enter } => ({
  screen: {
    on: "ready",
    from: { opacity: 0 },
    duration: 1.6,
    ease: EASE_LIGHT,
    ...more,
  },
  spill: {
    on: "ready",
    from: { opacity: 0 },
    duration: 2.6,
    delay: 0.6,
    ease: EASE_LIGHT,
    ...more,
  },
});

/** How far the picture drifts and closes in over the first screen of scroll. */
const DRIFT = ["0px", "100vh"] as const;

/**
 * The whole motion of a page's picture (its `backdrop` part): the entrance,
 * played once it has loaded, and the drift as the page scrolls. `fade` lets
 * the picture fade to that opacity as it drifts (the home reel).
 */
export function backdrop(
  entrance: { screen: Enter; spill?: Enter; picture?: Enter },
  { fade }: { fade?: number } = {},
): Moves {
  return {
    scroll: {
      to: fade === undefined ? { y: "13%" } : { y: "13%", opacity: fade },
      range: DRIFT,
    },
    slots: {
      screen: {
        origin: "center 38%",
        enter: entrance.screen,
        scroll: { to: { scale: 1.055 }, range: DRIFT },
      },
      ...(entrance.spill && { spill: { enter: entrance.spill } }),
      ...(entrance.picture && { picture: { enter: entrance.picture } }),
    },
  };
}

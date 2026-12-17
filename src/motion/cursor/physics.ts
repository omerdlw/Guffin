/**
 * The cursor's mechanics, kept apart from the page so they can be reasoned
 * about and tested alone. Nothing here touches the DOM.
 *
 * - `Spring` / `Spring2`: a value and its velocity, stepped by the exact
 *   solution of a damped spring (`oscillate`), so the motion is the same at
 *   any frame rate and momentum carries across a change of goal.
 * - `Velocity`: the hand's speed, read from every (coalesced) pointer event
 *   and smoothed over a fixed time constant, not over frames; it decays on
 *   its own when the events stop, so a still hand reads as still.
 * - `stretch`: a squash and stretch along the direction of travel that keeps
 *   the drop's area, written as one 2×2 matrix.
 * - `quantise`: the glass is laid out in coarse steps and the rest of its size
 *   is a scale, so its refraction is rebuilt a few times per move, not on
 *   every frame.
 */
import { type Feel, oscillate } from "@/motion/core/math";

export interface Box {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

/** Settled: both the distance to the goal and the speed are under this. */
export const STILL = 0.01;

export class Spring {
  v = 0;
  constructor(public x = 0) {}

  /** Steps toward `to` over `dt` seconds; reports whether it has settled. */
  step(to: number, dt: number, feel: Feel): boolean {
    [this.x, this.v] = oscillate(this.x, this.v, to, feel, dt);
    return Math.abs(this.v) < STILL && Math.abs(this.x - to) < STILL;
  }

  jump(to: number) {
    this.x = to;
    this.v = 0;
  }
}

export class Spring2 {
  readonly x = new Spring();
  readonly y = new Spring();

  step(tx: number, ty: number, dt: number, feel: Feel): boolean {
    const a = this.x.step(tx, dt, feel);
    const b = this.y.step(ty, dt, feel);
    return a && b;
  }
}

/** Seconds over which the hand's speed is averaged. */
const VELOCITY_TAU = 0.032;
/** After this long with no event the hand is taken to be slowing. */
const VELOCITY_HOLD = 0.012;

export class Velocity {
  x = 0;
  y = 0;
  private at = Number.NaN;
  private px = 0;
  private py = 0;

  /** One pointer sample; `t` in seconds. */
  add(x: number, y: number, t: number) {
    if (Number.isNaN(this.at)) {
      this.at = t;
      this.px = x;
      this.py = y;
      return;
    }
    const dt = t - this.at;
    if (dt <= 0) {
      this.px = x;
      this.py = y;
      return;
    }
    /* A gap this long is a new gesture, not a speed. */
    if (dt > 0.1) {
      this.x = 0;
      this.y = 0;
    } else {
      const k = 1 - Math.exp(-dt / VELOCITY_TAU);
      this.x += ((x - this.px) / dt - this.x) * k;
      this.y += ((y - this.py) / dt - this.y) * k;
    }
    this.at = t;
    this.px = x;
    this.py = y;
  }

  /** The speed now: it fades once the events stop coming. */
  read(t: number): [number, number] {
    if (Number.isNaN(this.at)) return [0, 0];
    const quiet = Math.max(0, t - this.at - VELOCITY_HOLD);
    const k = Math.exp(-quiet / VELOCITY_TAU);
    return [this.x * k, this.y * k];
  }

  reset() {
    this.at = Number.NaN;
    this.x = 0;
    this.y = 0;
  }
}

/**
 * A stretch by `amount` (0 is none) along the direction (dx, dy), squashed
 * across it by the same factor, so the area never changes:
 * M = R · diag(s, 1/s) · Rᵀ. Returned as CSS matrix(a, b, c, d).
 */
export function stretch(
  dx: number,
  dy: number,
  amount: number,
): [a: number, b: number, c: number, d: number] {
  const length = Math.hypot(dx, dy);
  if (length < 1e-9 || amount <= 0) return [1, 0, 0, 1];
  const ux = dx / length;
  const uy = dy / length;
  const along = 1 + amount;
  const across = 1 / along;
  const shear = (along - across) * ux * uy;
  return [
    along * ux * ux + across * uy * uy,
    shear,
    shear,
    along * uy * uy + across * ux * ux,
  ];
}

/**
 * The size the glass is laid out at: the next step up from `size`, so the
 * visible size is a scale of at most a few percent below it. Small glass
 * steps finely, large glass coarsely; the ratio stays near 1 either way.
 */
export function quantise(size: number): number {
  if (size <= 0) return 0;
  const step = size < 64 ? 2 : size < 160 ? 4 : 8;
  return Math.ceil(size / step) * step;
}

/**
 * Which feel an edge takes on its way to `goal`: an edge going out from the
 * glass leads, one coming in trails, so a jump to a new target reaches for
 * it first and draws in after, like a drop flowing across.
 */
export function edgeLeads(
  side: "left" | "top" | "right" | "bottom",
  from: number,
  goal: number,
): boolean {
  return side === "left" || side === "top" ? goal < from : goal > from;
}

export function grown(box: Box, by: number): Box {
  return {
    bottom: box.bottom + by,
    left: box.left - by,
    right: box.right + by,
    top: box.top - by,
  };
}

export function contains(box: Box, x: number, y: number): boolean {
  return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
}

/**
 * A pull of the glass toward the hand while it sits on a control: `gain` of
 * the offset, eased so it never leaves the control (at most `most` pixels).
 */
export function magnet(offset: number, gain: number, most: number): number {
  if (most <= 0) return 0;
  return most * Math.tanh((offset * gain) / most);
}

/** How far a box is from where it is going: its centre and size together. */
export function distance(from: Box, to: Box): number {
  const dx =
    Math.abs(from.left + from.right - to.left - to.right) / 2 +
    Math.abs(from.right - from.left - (to.right - to.left)) / 2;
  const dy =
    Math.abs(from.top + from.bottom - to.top - to.bottom) / 2 +
    Math.abs(from.bottom - from.top - (to.bottom - to.top)) / 2;
  return Math.max(dx, dy);
}

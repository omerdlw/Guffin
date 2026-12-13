/**
 * The wheel's inertia: a target the notches move, and the page following it
 * on a critically damped spring. Pure and frame-rate independent: each step is
 * the spring's exact solution over `dt`, so 60 Hz and 144 Hz draw one path.
 */
export interface InertiaOptions {
  /** How much of the browser's distance a notch asks for. */
  weight: number;
  /** The most one notch may ask for, in px. */
  notch: number;
  /**
   * Seconds a full notch takes to come to rest, to the half pixel. What the
   * eye reads is the glide's time constant, about an eighth of this: most of
   * the way is covered in that first eighth, the rest is an unseen tail.
   */
  settle: number;
}

export interface Inertia {
  /** A notch: returns the new target. `at` is the page's scrollY now. */
  push(delta: number, at: number, reach: number): number;
  step(dt: number, reach: number): { y: number; moving: boolean };
  /** The page moved by someone else: drop the glide where it stands. */
  resync(y: number): void;
  readonly y: number;
  readonly target: number;
  readonly velocity: number;
}

export const INERTIA: InertiaOptions = { weight: 0.7, notch: 220, settle: 1.3 };

/** Within this, the page snaps to its target and the glide ends. */
const REST_PX = 0.5;
const REST_SPEED = 1;

/**
 * The spring's stiffness: the least ω for which a full notch, set off at the
 * speed that makes it a pure decay (see `push`), is within half a pixel and
 * under a pixel a second after `settle`.
 */
function omegaFor({ notch, settle }: InertiaOptions): number {
  const rested = (u: number) => {
    const fade = Math.exp(-u);
    return notch * fade <= REST_PX && (u / settle) * notch * fade <= REST_SPEED;
  };
  let u = 1;
  while (!rested(u)) u += 0.01;
  return u / settle;
}

const clamp = (value: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, value));

export function createInertia(options: InertiaOptions, from: number): Inertia {
  const omega = omegaFor(options);
  let y = from;
  let target = from;
  let velocity = 0;

  const resting = () =>
    Math.abs(target - y) < REST_PX && Math.abs(velocity) < REST_SPEED;

  return {
    push(delta, at, reach) {
      const ask = clamp(delta * options.weight, -options.notch, options.notch);
      const heading = Math.sign(target - y);
      const along = !resting() && heading !== 0 && heading === Math.sign(ask);
      y = at;
      /* A turn the other way starts from the page, not from its momentum. */
      if (!along && Math.sign(velocity) !== Math.sign(ask)) velocity = 0;
      target = clamp(along ? target + ask : at + ask, 0, Math.max(0, reach));
      /*
       * The page sets off at once: at least the speed for which the spring's
       * lead is zero, so it closes the gap as a pure decay, never from a
       * standstill and never past the target.
       */
      const away = target - y;
      const off = omega * away;
      if (
        Math.abs(off) > Math.abs(velocity) ||
        Math.sign(velocity) !== Math.sign(away)
      )
        velocity = off;
      return target;
    },

    step(dt, reach) {
      const end = Math.max(0, reach);
      target = clamp(target, 0, end);
      y = Math.min(y, end);
      if (!resting() && dt > 0) {
        const gap = y - target;
        const lead = velocity + omega * gap;
        const fade = Math.exp(-omega * dt);
        const next = (gap + lead * dt) * fade;
        velocity = (velocity - omega * lead * dt) * fade;
        /* Never past the target: a glide only ever comes to it. */
        if (Math.sign(next) !== Math.sign(gap)) {
          y = target;
          velocity = 0;
        } else y = target + next;
      }
      if (resting()) {
        y = target;
        velocity = 0;
        return { y, moving: false };
      }
      return { y, moving: true };
    },

    resync(at) {
      y = at;
      target = at;
      velocity = 0;
    },

    get y() {
      return y;
    },
    get target() {
      return target;
    },
    get velocity() {
      return velocity;
    },
  };
}

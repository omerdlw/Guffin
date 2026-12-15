import type { Curve } from "./engine";

/** A spring as the loop solves it: stiffness and damping, per unit mass. */
export interface Feel {
  stiffness: number;
  damping: number;
}

/**
 * The one way a spring is written, here and in pace.ts: SwiftUI's pair, so a
 * value carries to the iOS app. `duration` is the period of its swing in
 * seconds; `bounce` is 0 for no overshoot and rises toward 1 as the damping
 * goes. A hand-written stiffness or damping is refused by tests/motion.test.ts.
 */
export function feel({
  duration,
  bounce,
}: {
  duration: number;
  bounce: number;
}): Feel {
  const omega = (2 * Math.PI) / duration;
  return { stiffness: omega ** 2, damping: 2 * (1 - bounce) * omega };
}

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const EPSILON = 1e-6;

export function bezier(x1: number, y1: number, x2: number, y2: number): Curve {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  const x = (t: number) => ((ax * t + bx) * t + cx) * t;
  const y = (t: number) => ((ay * t + by) * t + cy) * t;
  const slope = (t: number) => (3 * ax * t + 2 * bx) * t + cx;

  function solve(v: number) {
    let t = v;
    for (let i = 0; i < 8; i++) {
      const error = x(t) - v;
      if (Math.abs(error) < EPSILON) return t;
      const d = slope(t);
      if (Math.abs(d) < EPSILON) break;
      t -= error / d;
    }
    let lo = 0;
    let hi = 1;
    t = v;
    for (let i = 0; i < 40; i++) {
      const at = x(t);
      if (Math.abs(at - v) < EPSILON) return t;
      if (v > at) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return t;
  }

  return (v) => (v <= 0 ? 0 : v >= 1 ? 1 : y(solve(v)));
}

export function oscillate(
  x: number,
  v: number,
  to: number,
  { stiffness, damping }: Feel,
  dt: number,
): [x: number, v: number] {
  const e = x - to;
  const omega = Math.sqrt(stiffness);
  const zeta = damping / (2 * omega);

  if (Math.abs(zeta - 1) < 1e-6) {
    const decay = Math.exp(-omega * dt);
    const lift = v + omega * e;
    return [to + (e + lift * dt) * decay, (v - omega * lift * dt) * decay];
  }

  if (zeta < 1) {
    const a = zeta * omega;
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    const decay = Math.exp(-a * dt);
    const cos = Math.cos(wd * dt);
    const sin = Math.sin(wd * dt);
    return [
      to + decay * (e * cos + ((v + a * e) / wd) * sin),
      decay * (v * cos - ((a * v + stiffness * e) / wd) * sin),
    ];
  }

  const root = omega * Math.sqrt(zeta * zeta - 1);
  const r1 = -zeta * omega + root;
  const r2 = -zeta * omega - root;
  const A = (v - r2 * e) / (r1 - r2);
  const B = e - A;
  const e1 = Math.exp(r1 * dt);
  const e2 = Math.exp(r2 * dt);
  return [to + A * e1 + B * e2, A * r1 * e1 + B * r2 * e2];
}

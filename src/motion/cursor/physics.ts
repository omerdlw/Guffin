import { type Feel, oscillate } from "@/motion/core/math";

export interface Box {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

const STILL = 0.01;

export class Spring {
  v = 0;
  constructor(public x = 0) {}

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

const VELOCITY_TAU = 0.032;
const VELOCITY_HOLD = 0.012;

export class Velocity {
  x = 0;
  y = 0;
  private at = Number.NaN;
  private px = 0;
  private py = 0;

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

export function quantise(size: number): number {
  if (size <= 0) return 0;
  const step = size < 64 ? 2 : size < 160 ? 4 : 8;
  return Math.ceil(size / step) * step;
}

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

export function magnet(offset: number, gain: number, most: number): number {
  if (most <= 0) return 0;
  return most * Math.tanh((offset * gain) / most);
}

export function distance(from: Box, to: Box): number {
  const dx =
    Math.abs(from.left + from.right - to.left - to.right) / 2 +
    Math.abs(from.right - from.left - (to.right - to.left)) / 2;
  const dy =
    Math.abs(from.top + from.bottom - to.top - to.bottom) / 2 +
    Math.abs(from.bottom - from.top - (to.bottom - to.top)) / 2;
  return Math.max(dx, dy);
}

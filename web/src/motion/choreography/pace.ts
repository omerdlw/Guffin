import { fib, fixed, PHI } from "@/design/tokens/harmony";
import { oscillate } from "../core/math";
import type { Bezier, Enter, Look } from "./choreo";

export const TEMPO = 1.5;
export const HERO = 0.618;
export const OPENING = HERO + 0.236;

export const beat = (n: number) => Math.round(PHI ** n * 1000) / 1000;

export const STAGGER = {
  char: fib(8) / 1000,
  word: fib(9) / 1000,
  item: fib(10) / 1000,
  row: fib(11) / 1000,
} as const;

export const CRITICAL = Infinity;

export const period = (q: number) => PHI ** (-q / 4);

export function ratioFor(n: number) {
  if (n === CRITICAL) return 1;
  const decay = n * Math.log(PHI);
  return decay / Math.sqrt(Math.PI ** 2 + decay ** 2);
}

export interface Tone {
  stiffness: number;
  damping: number;
}

export function tone(q: number, n = CRITICAL): Tone {
  const omega = (2 * Math.PI) / period(q);
  return { stiffness: omega ** 2, damping: 2 * ratioFor(n) * omega };
}

export const bounce = (n = CRITICAL) => 1 - ratioFor(n);

export const GLIDE = 0.32;

export const SETTLE: Bezier = [0.236, 0.382, 0.146, 1];
export const DEVELOP: Bezier = [0.382, 0, 0.146, 1];
export const SWEEP: Bezier = [0.618, 0, 0.382, 1];
export const LEAVE: Bezier = [0.618, 0, 0.854, 0.382];
export const TOUCH: Bezier = [0.382, 0.236, 0.146, 1];
export const PRESS: Bezier = [0.382, 0, 0.236, 1];
export const FOCUS: Bezier = [0.236, 0, 0.146, 1];
export function springEase(
  n: number,
  peak: number,
  samples = 32,
): `linear(${string})` {
  const zeta = ratioFor(n);
  const wd = Math.PI / peak;
  const omega = wd / Math.sqrt(1 - zeta ** 2);
  const feel = { stiffness: omega ** 2, damping: 2 * zeta * omega };
  const points = [0];
  for (let i = 1; i < samples; i++)
    points.push(fixed(oscillate(0, 0, 1, feel, i / samples)[0], 3));
  return `linear(${[...points, 1].join(", ")})`;
}

export const SPRING = springEase(8, 1 - PHI ** -4);
export const DOLLY: Bezier = [0.146, 0.618, 0.146, 1];

export const load = (from: Look, more: Partial<Enter> = {}): Enter => ({
  on: "load",
  from,
  duration: beat(-1),
  ease: SETTLE,
  ...more,
});

type Weight = 1 | 2 | 3;
const FOCUS_PX: Record<Weight, number> = { 1: fib(7), 2: fib(6), 3: fib(5) };

export const rise = (
  weight: Weight,
  more: Omit<Partial<Enter>, "duration" | "from"> = {},
): Enter =>
  reveal(
    { opacity: 0, blur: FOCUS_PX[weight] },
    { duration: beat(-weight), ...more },
  );

export const fade = (
  weight: Weight,
  more: Omit<Partial<Enter>, "duration" | "from"> = {},
): Enter => reveal({ opacity: 0 }, { duration: beat(-weight), ...more });

export const reveal = (from: Look, more: Partial<Enter> = {}): Enter => ({
  on: "view",
  from,
  duration: beat(-1),
  ease: SETTLE,
  ...more,
});

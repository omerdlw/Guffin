import { fib, semitone } from "./harmony";

export const RADIUS_PITCH = {
  mark: -29,
  thumb: -8,
  inset: -5,
  tile: -2,
  card: 2,
  panel: 7,
  sheet: 10,
  shell: 12,
} as const;

const pitched = <K extends string>(pitches: Record<K, number>) =>
  Object.fromEntries(
    Object.entries(pitches).map(([k, n]) => [
      k,
      Math.round(semitone(n as number)),
    ]),
  ) as Record<K, number>;

export const RADIUS = pitched(RADIUS_PITCH);

export const CONTROL_PITCH = {
  xs: 7,
  sm: 12,
  chrome: 14,
  md: 16,
  lg: 19,
} as const;

export const CONTROL = pitched(CONTROL_PITCH);

export const FIB_SPACING = Object.fromEntries(
  [1, 2, 3, 4, 5, 6, 7].map((k) => [k, fib(k + 4)]),
) as Record<1 | 2 | 3 | 4 | 5 | 6 | 7, number>;

export const HAIR = fib(4);
export const SWELL = fib(5);

export const nested = (outer: number, padding: number) =>
  Math.max(0, outer - padding);

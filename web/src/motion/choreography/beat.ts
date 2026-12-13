/*
 * A page's pulse. Each page declares its own beat (seconds) and writes every
 * entrance in beats: `const b = beats(0.36)` and then `duration: b(3)`. The
 * helper holds no beat of its own: pages must not share a tempo.
 */

/** Seconds for `n` beats of `beat`, to the millisecond. */
export const beats =
  (beat: number) =>
  (n: number): number =>
    Math.round(beat * n * 1000) / 1000;

export type Beats = ReturnType<typeof beats>;

/** What an entrance is timed by: every one of these sits on the grid. */
const TIMED = new Set([
  "duration",
  "delay",
  "stagger",
  "gap",
  "budget",
  "cover",
  "floor",
  "line",
  "opening",
  "tempo",
  "patience",
]);

/** Kept by springs and the hand, not by the page's pulse. */
const OWN_TIME = new Set(["hover", "rest", "press", "follow", "leave", "glide"]);

const TOLERANCE = 0.001;

/**
 * The paths of every timing in `tree` that does not fall on `k × beat / d`
 * for an integer k and some d in `divisions` (±1 ms). Springs (hover, rest,
 * press, follow, leave, glide) keep their own time and are not asked.
 */
export function onGrid(
  tree: object,
  beat: number,
  divisions: readonly number[] = [1, 2, 3, 4],
): string[] {
  const off: string[] = [];
  const fits = (value: number) =>
    divisions.some((d) => {
      const step = beat / d;
      return Math.abs(value - Math.round(value / step) * step) <= TOLERANCE;
    });
  const walk = (node: unknown, path: string) => {
    if (!node || typeof node !== "object") return;
    for (const [key, value] of Object.entries(node)) {
      if (OWN_TIME.has(key)) continue;
      const here = path ? `${path}.${key}` : key;
      if (typeof value === "number") {
        if (TIMED.has(key) && !fits(value)) off.push(here);
      } else walk(value, here);
    }
  };
  walk(tree, "");
  return off;
}

/** The golden ratio: the measure an opening can be written in instead of a beat. */
export const PHI = (1 + Math.sqrt(5)) / 2;

/**
 * Seconds on the golden ladder: `golden(n)` is φⁿ, to the millisecond.
 * …0.146, 0.236, 0.382, 0.618, 1, 1.618, 2.618, 4.236… Each rung is the sum
 * of the two below it, so a gap of one rung plus the next equals the one above:
 * a sequence written on it adds up to its own steps.
 */
export const golden = (n: number): number =>
  Math.round(PHI ** n * 1000) / 1000;

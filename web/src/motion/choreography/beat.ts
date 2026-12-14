/*
 * A page's pulse. Each page has its own beat and writes every entrance in
 * beats: `const b = beats(HOME_BEAT)` and then `duration: b(3)`.
 *
 * The one dial is TEMPO. Every page's beat is its own character (PULSE) times
 * it, so 1.25 slows every entrance on every page by a quarter and 0.8 quickens
 * them, and the pages keep their proportions to one another. What a hand
 * drives (hover, press, follow, the springs in `pace.ts`) does not move with
 * it: a control answers at the same speed however slowly a page is told.
 */

/** The one dial for the speed of every page's entrances: 1 is as written. */
export const TEMPO = 1;

/**
 * Each page's character, in seconds a beat at TEMPO 1: the home page a
 * crotchet at 120, a life a little slower than a hand along a shelf, the
 * member's page the lightest. The film's page counts on the golden ladder
 * (`golden`), whose unit second is `feature`.
 */
export const PULSE = {
  home: 0.5,
  person: 0.42,
  account: 0.32,
  feature: 1,
} as const;

export type Page = keyof typeof PULSE;

/** A page's beat in seconds, with TEMPO applied, to the millisecond. */
export const pulse = (page: Page): number =>
  Math.round(PULSE[page] * TEMPO * 1000) / 1000;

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
  Math.round(PHI ** n * pulse("feature") * 1000) / 1000;

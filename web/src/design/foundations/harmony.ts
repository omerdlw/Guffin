export const PHI = (1 + Math.sqrt(5)) / 2;

export const fib = (n: number) => Math.round(PHI ** n / Math.sqrt(5));

const ROOT = 16;

export const semitone = (n: number, root = ROOT) => root * 2 ** (n / 12);

export const INTERVAL = {
  unison: 1,
  minorThird: 6 / 5,
  fourth: 4 / 3,
  fifth: 3 / 2,
  golden: PHI,
  octave: 2,
} as const;

export function snap(x: number, grid = 1, mode: "round" | "ceil" = "round") {
  const lines = x / grid;
  return (mode === "ceil" ? Math.ceil(lines - 1e-9) : Math.round(lines)) * grid;
}

export const fixed = (x: number, places: number) =>
  Math.round(x * 10 ** places) / 10 ** places + 0;

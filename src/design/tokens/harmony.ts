export const PHI = (1 + Math.sqrt(5)) / 2;

export const fib = (n: number) => Math.round(PHI ** n / Math.sqrt(5));

export function snap(x: number, grid = 1, mode: "round" | "ceil" = "round") {
  const lines = x / grid;
  return (mode === "ceil" ? Math.ceil(lines - 1e-9) : Math.round(lines)) * grid;
}

export const fixed = (x: number, places: number) =>
  Math.round(x * 10 ** places) / 10 ** places + 0;

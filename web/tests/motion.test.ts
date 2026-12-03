import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import { PHI } from "@/design/foundations/harmony";
import { spring, STAGGER as MODULE_STAGGER } from "@/design/theme/motion";
import {
  type Bezier,
  type Choreography,
  paced,
} from "@/motion/choreography/choreo";
import * as pace from "@/motion/choreography/pace";
import {
  beat,
  bounce,
  CRITICAL,
  period,
  ratioFor,
  reveal,
  tone,
} from "@/motion/choreography/pace";
import { bezier, oscillate } from "@/motion/core/math";

const FIBONACCI_MS = [5, 8, 13, 21, 34, 55, 89, 144];

const CURVES: Record<string, Bezier> = {
  SETTLE: pace.SETTLE,
  DEVELOP: pace.DEVELOP,
  SWEEP: pace.SWEEP,
  LEAVE: pace.LEAVE,
  TOUCH: pace.TOUCH,
  PRESS: pace.PRESS,
  FOCUS: pace.FOCUS,
  DOLLY: pace.DOLLY,
};

describe("beat", () => {
  test("is φⁿ seconds, rounded to the millisecond", () => {
    expect(pace.beat(0)).toBe(1);
    expect(pace.beat(-1)).toBe(0.618);
    expect(pace.beat(-2)).toBe(0.382);
    expect(pace.beat(-3)).toBe(0.236);
    expect(pace.beat(1)).toBe(1.618);
  });

  test("uses the same φ as the motion core", () => {
    expect(pace.beat(5)).toBe(Math.round(PHI ** 5 * 1000) / 1000);
  });
});

describe("STAGGER", () => {
  test("every rung is a Fibonacci number of milliseconds, rising", () => {
    const rungs = [
      pace.STAGGER.char,
      pace.STAGGER.word,
      pace.STAGGER.item,
      pace.STAGGER.row,
    ];
    for (const rung of rungs)
      expect(FIBONACCI_MS).toContain(Math.round(rung * 1000));
    expect([...rungs].sort((a, b) => a - b)).toEqual(rungs);
  });

  test("modules step on the page ladder, one rung down", () => {
    expect(MODULE_STAGGER).toEqual({
      item: pace.STAGGER.word,
      line: pace.STAGGER.item,
      step: pace.STAGGER.row,
    });
  });
});

describe("curves", () => {
  test.each(Object.entries(CURVES))(
    "%s keeps x inside 0…1",
    (_, [x1, , x2]) => {
      for (const x of [x1, x2]) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(1);
      }
    },
  );

  test.each(Object.entries(CURVES).filter(([name]) => name !== "DOLLY"))(
    "%s starts under twice the average speed",
    (_, [x1, y1]) => {
      expect(x1 === 0 ? y1 : y1 / x1).toBeLessThan(2);
    },
  );

  test.each(Object.entries(CURVES))("%s runs from 0 to 1", (_, curve) => {
    const ease = bezier(...curve);
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
  });
});

describe("SPRING, a spring's own motion", () => {
  const points = pace.SPRING.slice(7, -1).split(", ").map(Number);

  test("runs from 0 to 1", () => {
    expect(points[0]).toBe(0);
    expect(points.at(-1)).toBe(1);
  });

  test("overshoots by φ^−8 at 1 − φ^−4 of the run", () => {
    const peak = Math.max(...points);
    expect(peak - 1).toBeCloseTo(PHI ** -8, 2);
    const crest = points.flatMap((p, i) => (p === peak ? [i] : []));
    const at = (crest[0] + crest.at(-1)!) / 2 / (points.length - 1);
    expect(Math.abs(at - (1 - PHI ** -4))).toBeLessThan(1 / 32);
  });

  test("starts under twice the average speed", () => {
    expect(points[1] * (points.length - 1)).toBeLessThan(2);
  });
});

describe("enters", () => {
  test("rise develops heavier roles longer and deeper out of focus", () => {
    const [block, line, mark] = ([1, 2, 3] as const).map((w) => pace.rise(w));
    expect(block.duration).toBe(pace.beat(-1));
    expect(mark.duration).toBe(pace.beat(-3));
    expect([block.from, line.from, mark.from]).toEqual([
      { opacity: 0, blur: 13 },
      { opacity: 0, blur: 8 },
      { opacity: 0, blur: 5 },
    ]);
  });

  test("load plays with the opening, reveal when in view", () => {
    expect(pace.load({ opacity: 0 }).on).toBe("load");
    expect(pace.reveal({ opacity: 0 }).on).toBe("view");
  });
});

const CHOREO: Choreography<"title", "list"> = {
  parts: {
    title: {
      enter: reveal({ opacity: 0, y: 8 }, { delay: beat(-2), stagger: 0.034 }),
    },
  },
};

test("tempo 1 and reach 1 leave the choreography untouched", () => {
  expect(paced(CHOREO, { tempo: 1, reach: 1 })).toBe(CHOREO);
});

test("tempo stretches time, reach stretches travel", () => {
  const enter = paced(CHOREO, { tempo: 1.5, reach: 2 }).parts?.title?.enter;
  expect(enter?.duration).toBeCloseTo(beat(-1) * 1.5);
  expect(enter?.delay).toBeCloseTo(beat(-2) * 1.5);
  expect(enter?.stagger).toBeCloseTo(0.034 * 1.5);
  expect(enter?.from).toMatchObject({ opacity: 0, y: 16 });
});

function run(q: number, n: number, hz = 60) {
  const feel = tone(q, n);
  const dt = 1 / hz;
  let x = 0;
  let v = 0;
  let peak = 0;
  let crossed = Infinity;
  for (let t = 0; t < 4; t += dt) {
    [x, v] = oscillate(x, v, 1, feel, dt);
    peak = Math.max(peak, x);
    if (x >= 1 && crossed === Infinity) crossed = t;
  }
  return { overshoot: peak - 1, crossed };
}

function euler(q: number, n: number, seconds: number) {
  const { stiffness, damping } = tone(q, n);
  const dt = 1e-5;
  let x = 0;
  let v = 0;
  for (let t = 0; t < seconds - 1e-12; t += dt) {
    v += ((1 - x) * stiffness - v * damping) * dt;
    x += v * dt;
  }
  return x;
}

describe("the lattice", () => {
  test("four quarter-beats are one beat", () => {
    for (let q = -8; q <= 16; q++)
      expect(period(q + 4)).toBeCloseTo(period(q) / PHI, 12);
    expect(period(4)).toBeCloseTo(beat(-1), 3);
  });

  test("a critical spring has a damping ratio of 1 and never overshoots", () => {
    expect(ratioFor(CRITICAL)).toBe(1);
    expect(run(8, CRITICAL).overshoot).toBeLessThan(1e-9);
    expect(bounce()).toBe(0);
  });

  test("the damping ratio rises with n toward critical", () => {
    for (let n = 1; n < 20; n++)
      expect(ratioFor(n + 1)).toBeGreaterThan(ratioFor(n));
    expect(ratioFor(20)).toBeLessThan(1);
  });

  test.each([3, 4, 5, 6, 7, 9, 11])(
    "overshoot n = %i peaks at φ^(−n) of the travel, at 60 and 120 Hz",
    (n) => {
      for (const q of [6, 8, 11, 13])
        for (const hz of [60, 120]) {
          const { overshoot } = run(q, n, hz);
          const seen = Math.log(overshoot) / Math.log(1 / PHI);
          expect(seen, `q ${q} ${hz} Hz`).toBeGreaterThanOrEqual(n - 1e-9);
          expect(seen, `q ${q} ${hz} Hz`).toBeLessThan(n + 0.35);
        }
    },
  );

  test.each([
    [8, 9],
    [7, 4],
    [11, CRITICAL],
    [2, 11],
  ])("tone(%i, %i) moved exactly matches a fine numerical solution", (q, n) => {
    for (const seconds of [0.05, 0.2, 0.5]) {
      const [x] = oscillate(0, 0, 1, tone(q, n), seconds);
      expect(x).toBeCloseTo(euler(q, n, seconds), 3);
    }
  });

  test("one long step lands where many short ones do", () => {
    const feel = tone(9, 3);
    let [x, v] = [0, 0];
    for (let i = 0; i < 30; i++) [x, v] = oscillate(x, v, 1, feel, 1 / 60);
    const [y, w] = oscillate(0, 0, 1, feel, 0.5);
    expect(x).toBeCloseTo(y, 10);
    expect(v).toBeCloseTo(w, 8);
  });

  test("an over-damped spring creeps in without crossing", () => {
    const thick = { stiffness: 400, damping: 2 * 1.3 * 20 };
    let [x, v] = [0, 0];
    for (let i = 0; i < 240; i++) {
      [x, v] = oscillate(x, v, 1, thick, 1 / 60);
      expect(x).toBeLessThanOrEqual(1);
    }
    expect(x).toBeCloseTo(1, 4);
  });

  test("a higher q is a quicker spring", () => {
    for (let q = 4; q < 14; q++)
      expect(run(q + 1, 6, 4800).crossed).toBeLessThan(run(q, 6, 4800).crossed);
  });

  test("a module spring's bounce is 1 − ζ", () => {
    expect(spring(beat(-2), 9).bounce).toBeCloseTo(1 - ratioFor(9), 12);
    expect(spring(beat(-2)).bounce).toBe(0);
  });
});

describe("no hand-tuned springs", () => {
  const root = process.cwd();
  const walk = (dir: string, out: string[] = []): string[] => {
    for (const entry of readdirSync(join(root, dir))) {
      const path = `${dir}/${entry}`;
      if (statSync(join(root, path)).isDirectory()) walk(path, out);
      else if (/\.(ts|tsx)$/.test(path)) out.push(path);
    }
    return out;
  };
  const RAW =
    /\b(stiffness|damping):\s*\d[\d.]*\s*[,}]|\bmass:\s*(?!1\b)\d|\bfeel\(\d|spring\([^)]*,\s*0\.\d/;

  test.each(walk("src"))("%s writes no spring by hand", (path) => {
    const lines = readFileSync(join(root, path), "utf8").split("\n");
    const raw = lines.filter(
      (line) => RAW.test(line) && !/\bperiod:/.test(line),
    );
    expect(raw).toEqual([]);
  });
});

const sheets = vi.hoisted(() => new Map<string, string>());

vi.mock("@/motion/choreography/choreo", async (original) => {
  const real = await original<typeof import("@/motion/choreography/choreo")>();
  return {
    ...real,
    compile: (...args: Parameters<typeof real.compile>) => {
      const css = real.compile(...args);
      sheets.set(args[0], css);
      return css;
    },
  };
});

const STAGES = {
  surface: () => import("@/design/surface/surface"),
  home: () => import("@/features/home/motion"),
  detail: () => import("@/features/detail-page/motion"),
  person: () => import("@/features/person/motion"),
  profile: () => import("@/features/profile/motion"),
  search: () => import("@/features/search/motion"),
  legal: () => import("@/features/legal/motion"),
  company: () => import("@/features/company/motion"),
  salon: () => import("@/features/spotlights/components/shell"),
};

test.each(Object.entries(STAGES))(
  "%s compiles to the same stylesheet",
  async (_, load) => {
    const before = new Set(sheets.keys());
    await load();
    const scopes = [...sheets.keys()].filter((scope) => !before.has(scope));
    expect(scopes.length).toBeGreaterThan(0);
    for (const scope of scopes) {
      const css = sheets.get(scope)!;
      expect(css.length).toBeGreaterThan(0);
      expect(css).toMatchSnapshot(scope);
    }
  },
);

test("no stage scales a button on hover", async () => {
  for (const load of Object.values(STAGES)) await load();
  for (const css of sheets.values()) {
    const rules = css.match(/\.choreo-button:hover\{[^}]*\}/g) ?? [];
    for (const rule of rules) expect(rule).not.toMatch(/[{;]scale:/);
  }
});

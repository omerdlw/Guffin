import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import type { Bezier } from "@/motion/choreography/choreo";
import * as pace from "@/motion/choreography/pace";
import { bezier, feel, oscillate } from "@/motion/core/math";
import { HAND } from "@/motion/motion";

type Pair = { duration: number; bounce: number };

function run(pair: Pair, hz = 60) {
  const spring = feel(pair);
  const dt = 1 / hz;
  let x = 0;
  let v = 0;
  let peak = 0;
  let crossed = Infinity;
  for (let t = 0; t < 4; t += dt) {
    [x, v] = oscillate(x, v, 1, spring, dt);
    peak = Math.max(peak, x);
    if (x >= 1 && crossed === Infinity) crossed = t;
  }
  return { overshoot: peak - 1, crossed };
}

function euler(pair: Pair, seconds: number) {
  const { stiffness, damping } = feel(pair);
  const dt = 1e-5;
  let x = 0;
  let v = 0;
  for (let t = 0; t < seconds - 1e-12; t += dt) {
    v += ((1 - x) * stiffness - v * damping) * dt;
    x += v * dt;
  }
  return x;
}

describe("springs", () => {
  test("are the four SwiftUI pairs", () => {
    expect(pace.SPRINGS).toEqual({
      touch: { duration: 0.25, bounce: 0 },
      snappy: { duration: 0.35, bounce: 0.15 },
      smooth: { duration: 0.55, bounce: 0 },
      heavy: { duration: 0.9, bounce: 0.1 },
    });
  });

  test.each(["touch", "snappy", "smooth", "heavy"] as const)(
    "%s is written to CSS from 0 to 1 and rests there",
    (name) => {
      const { ease, duration } = pace.spring(name);
      const points = ease.slice(7, -1).split(", ").map(Number);
      expect(points[0]).toBe(0);
      expect(points.at(-1)).toBe(1);
      expect(Math.abs(points.at(-2)! - 1)).toBeLessThan(0.01);
      expect(duration).toBeGreaterThan(pace.SPRINGS[name].duration * 0.5);
      const peak = Math.max(...points);
      if (pace.SPRINGS[name].bounce) expect(peak).toBeGreaterThan(1);
      else expect(peak).toBe(1);
    },
  );

  test("leaving is 60% of the arrival and never bounces", () => {
    expect(pace.exit("smooth")).toEqual({
      duration: 0.33,
      ease: pace.EASE_EXIT,
    });
  });

  test.each([pace.EASE_LIGHT, pace.EASE_EXIT])(
    "a curve runs 0 to 1",
    (...c) => {
      const ease = bezier(...(c as unknown as Bezier));
      expect(ease(0)).toBe(0);
      expect(ease(1)).toBe(1);
    },
  );
});

describe("feel: the one spring", () => {
  test("is SwiftUI's pair: the period, and a damping ratio of 1 − bounce", () => {
    const { stiffness, damping } = feel({ duration: 0.5, bounce: 0.25 });
    const omega = (2 * Math.PI) / 0.5;
    expect(stiffness).toBeCloseTo(omega ** 2, 9);
    expect(damping / (2 * Math.sqrt(stiffness))).toBeCloseTo(0.75, 9);
  });

  test("bounce 0 is critical and never overshoots", () => {
    expect(run({ duration: 0.382, bounce: 0 }).overshoot).toBeLessThan(1e-9);
  });

  test("more bounce overshoots more, at 60 and 120 Hz", () => {
    for (const hz of [60, 120]) {
      let last = 0;
      for (const bounce of [0.1, 0.2, 0.3, 0.45, 0.6]) {
        const { overshoot } = run({ duration: 0.4, bounce }, hz);
        expect(overshoot, `${bounce} at ${hz} Hz`).toBeGreaterThan(last);
        last = overshoot;
      }
    }
  });

  test.each([
    [0.382, 0.191],
    [0.431, 0.478],
    [0.266, 0],
    [0.786, 0.14],
  ])(
    "{ %f, %f } moved exactly matches a fine numerical solution",
    (duration, bounce) => {
      for (const seconds of [0.05, 0.2, 0.5]) {
        const [x] = oscillate(0, 0, 1, feel({ duration, bounce }), seconds);
        expect(x).toBeCloseTo(euler({ duration, bounce }, seconds), 3);
      }
    },
  );

  test("one long step lands where many short ones do", () => {
    const spring = feel({ duration: 0.339, bounce: 0.582 });
    let [x, v] = [0, 0];
    for (let i = 0; i < 30; i++) [x, v] = oscillate(x, v, 1, spring, 1 / 60);
    const [y, w] = oscillate(0, 0, 1, spring, 0.5);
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

  test("a shorter spring is a quicker one", () => {
    for (let duration = 0.2; duration < 1; duration += 0.1)
      expect(run({ duration, bounce: 0.3 }, 4800).crossed).toBeLessThan(
        run({ duration: duration + 0.1, bounce: 0.3 }, 4800).crossed,
      );
  });
});

describe("a hand answers on named springs", () => {
  const named = Object.keys(pace.SPRINGS).map((name) =>
    pace.spring(name as pace.SpringName),
  );
  const beats: [string, { duration: number; ease?: unknown }][] = [];
  const collect = (path: string, moves: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(moves)) {
      if (!value || typeof value !== "object") continue;
      if (key === "slots")
        for (const [slot, inner] of Object.entries(value))
          collect(`${path}.${slot}`, inner as Record<string, unknown>);
      else if ("duration" in value)
        beats.push([`${path}.${key}`, value as { duration: number }]);
    }
  };
  for (const [kind, moves] of Object.entries(HAND))
    collect(kind, moves as Record<string, unknown>);

  test("HAND has beats to check", () =>
    expect(beats.length).toBeGreaterThan(8));

  test.each(beats)("%s is a named spring's time and curve", (_, beat) => {
    expect(
      named.some((s) => s.duration === beat.duration && s.ease === beat.ease),
    ).toBe(true);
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
  surface: () => import("@/design/dock/surface"),
  home: () => import("@/discover/home/theme"),
  detail: () => import("@/screen/detail/theme"),
  person: () => import("@/screen/person/theme"),
  profile: () => import("@/social/account/theme"),
  search: () => import("@/discover/search/theme"),
  company: () => import("@/screen/company/theme"),
  salon: () => import("@/discover/top-100/shell"),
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

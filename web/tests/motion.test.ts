import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import { PHI } from "@/design/tokens/harmony";
import {
  type Bezier,
  type Choreography,
  compile,
} from "@/motion/choreography/choreo";
import * as pace from "@/motion/choreography/pace";
import { createWrites } from "@/motion/choreography/writes";
import { createInertia, INERTIA } from "@/motion/effects/inertia";
import { arriving, type ArrivalAnimation } from "@/motion/choreography/arrival";
import { beats, onGrid, PULSE, pulse, TEMPO } from "@/motion/choreography/beat";
import { bezier, oscillate } from "@/motion/core/math";
import { CRITICAL, period, ratioFor, tone } from "@/motion/core/lattice";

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

describe("materials", () => {
  test("each arrives its own way, none in a blur", () => {
    const { screen, picture } = pace.expose();
    const all = [
      pace.deal(),
      pace.land(),
      pace.riseLines(),
      pace.settle(),
      pace.draw(),
      screen,
      picture,
    ];
    for (const enter of all) expect(enter.from).not.toHaveProperty("blur");
  });

  test("a card is dealt from the side its row scrolls from", () => {
    expect(pace.deal().from).toEqual({ opacity: 0, x: 28, rotate: 2 });
    // a scene plays its spring a little longer than a touch would
    expect(pace.deal().duration).toBeGreaterThan(pace.spring("heavy").duration);
    expect(pace.deal({ duration: 1 }).duration).toBe(1);
  });

  test("text moves 12px as one block", () => {
    expect(pace.settle().from).toEqual({ opacity: 0, y: 12 });
  });

  test("a line is drawn, a headline rises behind its baseline", () => {
    expect(pace.draw().from).toEqual({ clip: "inset(0 100% 0 0)" });
    expect(pace.riseLines().from).toEqual({
      y: "100%",
      clip: "inset(0 0 100% 0)",
    });
  });
});

const CHOREO: Choreography<"title", "list"> = {
  parts: {
    title: { enter: pace.settle({ on: "load", stagger: pace.STAGGER }) },
  },
};

describe("gates", () => {
  test("a piece that plays along its section waits on the section, positively", () => {
    const css = compile("t", {
      sections: { s: {} },
      parts: {
        p: {
          enter: {
            on: "view",
            along: "section",
            from: { opacity: 0 },
            duration: 1,
          },
        },
      },
    } as Choreography<string, string>);
    expect(css).not.toContain(":not([data-section]:not([data-seen]) *)");
    expect(css).toContain(
      '[data-choreo="t"][data-play] [data-section][data-seen] [data-part="p"]',
    );
  });

  test("a seen outer section does not open a piece whose own section is unseen", () => {
    const css = compile("t", {
      sections: { s: {} },
      parts: {
        p: {
          enter: {
            on: "view",
            along: "section",
            from: { opacity: 0 },
            duration: 1,
          },
        },
      },
    } as Choreography<string, string>);
    expect(css).toContain(
      '[data-section][data-seen] [data-part="p"]:not([data-section]:not([data-seen]) [data-part="p"])',
    );
  });

  test("a held piece's resting rule names no subtree under :not", () => {
    const css = compile("t", {
      parts: { p: { enter: { on: "view", from: { opacity: 0 }, duration: 1 } } },
    } as Choreography<string, string>);
    expect(css).toMatch(/\[data-part="p"\]:not\(\[data-seen\]\)/);
  });
});

describe("compiled entrances", () => {
  const css = compile("t", CHOREO);

  test("opacity covers only the first 120ms of a move", () => {
    const [motion, reduced] = css.split("prefers-reduced-motion: reduce");
    expect(motion).toMatch(
      /c-t-p-title-o 120ms linear\(|c-t-p-title-o 120ms cubic-bezier\(0, 0, 1, 1\)/,
    );
    expect(motion).toMatch(/@keyframes c-t-p-title\{from\{translate:[^}]*\}/);
    expect(reduced).not.toContain("translate");
  });

  test("every animation keeps its own timeline beside a scroll drift", () => {
    const drifting = compile("d", {
      parts: {
        title: {
          enter: pace.expose().screen,
          scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
        },
      },
    } as Choreography<"title", "list">);
    const rules = [
      ...drifting.matchAll(/animation: ([^;}]*);animation-timeline: ([^;}]*)/g),
    ];
    expect(rules.length).toBeGreaterThan(0);
    for (const [, animations, timelines] of rules) {
      const names = animations!.replace(/\([^()]*\)/g, "").split(",");
      const lines = timelines!.replace(/\([^()]*\)/g, "").split(",");
      expect(lines.length).toBe(names.length);
    }
  });

  test("what a hover reveals, the keyboard reveals too", () => {
    const css = compile("r", {
      parts: {
        title: { hover: { opacity: 1, ...pace.spring("touch") } },
        list: { hover: { y: -2, ...pace.spring("touch") } },
      },
    } as unknown as Choreography<"title" | "list", never>);
    expect(css).toContain(
      'html[data-keyboard] [data-choreo="r"] [data-part="title"]:focus-within{opacity: 1',
    );
    expect(css).not.toContain(":has(");
  });

  test("the stagger stops growing at the eighth", () => {
    expect(css).toContain("min(var(--i, 0), 7) * 40ms");
  });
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
    expect(period(4)).toBeCloseTo(1 / PHI, 3);
  });

  test("a critical spring has a damping ratio of 1 and never overshoots", () => {
    expect(ratioFor(CRITICAL)).toBe(1);
    expect(run(8, CRITICAL).overshoot).toBeLessThan(1e-9);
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

describe("writes", () => {
  const fakeNode = () => {
    const calls: string[] = [];
    const node = {
      style: { setProperty: (p: string, v: string) => calls.push(`${p}=${v}`) },
      setAttribute: (a: string, v: string) => calls.push(`@${a}=${v}`),
    } as unknown as Element;
    return { node, calls };
  };

  test("the last write to one property wins, once", () => {
    let flush = () => {};
    const writes = createWrites((f) => (flush = f));
    const { node, calls } = fakeNode();
    writes.set(node, "--cue", "10ms");
    writes.set(node, "--cue", "40ms");
    flush();
    expect(calls).toEqual(["--cue=40ms"]);
  });

  test("a batch schedules one flush", () => {
    const schedule = vi.fn();
    const writes = createWrites(schedule);
    const { node } = fakeNode();
    writes.mark(node, "data-seen");
    writes.set(node, "--pace", "1");
    expect(schedule).toHaveBeenCalledTimes(1);
  });

  test("a flush leaves nothing pending, styles before marks", () => {
    let flush = () => {};
    const writes = createWrites((f) => (flush = f));
    const { node, calls } = fakeNode();
    writes.mark(node, "data-seen");
    writes.set(node, "--pace", "1");
    expect(writes.pending()).toBe(2);
    flush();
    expect(writes.pending()).toBe(0);
    expect(calls).toEqual(["--pace=1", "@data-seen="]);
  });
});

describe("scroll-time paint", () => {
  test("a piece beyond the visible row arrives at once, unanimated", () => {
    const css = compile("b", {
      parts: {
        card: {
          enter: {
            on: "view",
            from: { opacity: 0, x: 48 },
            duration: 1,
            stagger: 0.1,
            beyond: "var(--i, 0) + 1 - var(--deal-n, 99)",
          },
        },
      },
    } as Choreography<string, string>);
    const gone = "(1 - clamp(0, var(--i, 0) + 1 - var(--deal-n, 99), 1))";
    const animation = css.match(/animation: (c-b-p-card [^;]*)/)![1]!;
    expect(animation.split(gone).length - 1).toBeGreaterThanOrEqual(4);
  });

  test("the gallery's stills and the neighbours' posters past the row do not enter", async () => {
    await import("@/screen/detail/feature");
    const css = sheets.get("feature")!;
    expect(css).toMatch(/c-feature-p-still calc\([^;]*var\(--deal-n, 99\)/);
    expect(css).toMatch(/c-feature-p-slide calc\([^;]*var\(--deal-n, 99\)/);
  });

  test("the archive's cards past the row do not enter", async () => {
    await STAGES.person();
    expect(sheets.get("person")).toContain("var(--deal-n, 99)");
  });

  test("the career bars rise on the compositor, not by clip-path", async () => {
    await STAGES.person();
    const css = sheets.get("person")!;
    for (const name of ["c-person-p-strip-bar", "c-person-p-strip-rule"]) {
      const frames = css.match(new RegExp(`@keyframes ${name}\\{[^@]*?\\}\\}`));
      expect(frames?.[0]).toBeDefined();
      expect(frames![0]).not.toContain("clip-path");
      expect(frames![0]).toContain("scale");
    }
  });
});

describe("inertia", () => {
  const REACH = 1e4;
  const glide = (from = 0) => createInertia(INERTIA, from);

  test("a notch asks for 0.7 of it", () => {
    expect(glide().push(100, 0, REACH)).toBeCloseTo(70);
  });

  test("a notch is clamped", () => {
    expect(glide().push(1000, 0, REACH)).toBe(220);
  });

  test("notches add while gliding", () => {
    const inertia = glide();
    inertia.push(100, 0, REACH);
    inertia.step(1 / 120, REACH);
    inertia.push(100, inertia.y, REACH);
    inertia.step(1 / 120, REACH);
    expect(inertia.push(100, inertia.y, REACH)).toBeCloseTo(210);
  });

  test("reversal starts from the page", () => {
    const inertia = glide();
    inertia.push(100, 0, REACH);
    inertia.push(100, 0, REACH);
    inertia.push(100, 0, REACH);
    while (inertia.y < 60) inertia.step(1 / 120, REACH);
    const at = inertia.y;
    expect(inertia.push(-100, at, REACH)).toBe(Math.max(0, at - 70));
    expect(glide().push(-100, 60, REACH)).toBe(0);
  });

  test("a notch moves the page on its first frame, not after a heavy start", () => {
    const inertia = glide();
    inertia.push(1000, 0, REACH);
    expect(inertia.step(1 / 60, REACH).y).toBeGreaterThan(0.08 * 220);
  });

  test("a notch is still visibly on its way after 200 ms: a glide, not a jump", () => {
    const inertia = glide();
    inertia.push(1000, 0, REACH);
    for (let i = 0; i < 24; i++) inertia.step(1 / 120, REACH);
    expect(inertia.y).toBeLessThan(0.75 * 220);
    expect(inertia.y).toBeGreaterThan(0.5 * 220);
  });

  test("reversal leaves the old momentum behind", () => {
    const inertia = glide();
    inertia.push(300, 0, REACH);
    while (inertia.y < 100) inertia.step(1 / 120, REACH);
    const at = inertia.y;
    inertia.push(-100, at, REACH);
    expect(inertia.step(1 / 120, REACH).y).toBeLessThan(at);
  });

  test("settles in time without overshoot", () => {
    const inertia = glide();
    inertia.push(1000, 0, REACH);
    let t = 0;
    let most = 0;
    let state = { y: 0, moving: true };
    while (t < INERTIA.settle - 1e-9) {
      state = inertia.step(1 / 120, REACH);
      t += 1 / 120;
      most = Math.max(most, state.y);
    }
    expect(most).toBeLessThanOrEqual(220);
    expect(Math.abs(state.y - 220)).toBeLessThan(0.5);
    state = inertia.step(1 / 120, REACH);
    expect(state.moving).toBe(false);
    expect(state.y).toBe(220);
  });

  test("same path at 60 and 144 Hz", () => {
    const at = (hz: number) => {
      const inertia = glide();
      inertia.push(1000, 0, REACH);
      for (let i = 0; i < Math.round(0.25 * hz); i++)
        inertia.step(1 / hz, REACH);
      return inertia.y;
    };
    expect(Math.abs(at(60) - at(144))).toBeLessThan(0.5);
  });

  test("clamps to a shrinking reach", () => {
    const inertia = glide(680);
    expect(inertia.push(1000, 680, REACH)).toBe(900);
    for (let i = 0; i < 120; i++) {
      const { y } = inertia.step(1 / 120, 500);
      expect(y).toBeLessThanOrEqual(500);
    }
    expect(inertia.target).toBe(500);
  });

  test("resync cancels a glide", () => {
    const inertia = glide();
    inertia.push(1000, 0, REACH);
    inertia.step(1 / 60, REACH);
    inertia.resync(1234);
    expect(inertia.y).toBe(1234);
    expect(inertia.target).toBe(1234);
    expect(inertia.step(1 / 60, REACH).moving).toBe(false);
  });
});

describe("beat", () => {
  test("beats count in seconds, to the millisecond", () => {
    expect(beats(0.4)(2.5)).toBe(1);
    expect(beats(0.36)(1 / 3)).toBe(0.12);
  });

  test("onGrid names what falls between the beats", () => {
    const off = { parts: { a: { enter: { on: "view", from: {}, duration: 0.33 } } } };
    const on = { parts: { a: { enter: { on: "view", from: {}, duration: 1.2 } } } };
    expect(onGrid(off, 0.4)).toEqual(["parts.a.enter.duration"]);
    expect(onGrid(on, 0.4)).toEqual([]);
  });

  test("springs keep their own time", () => {
    const touch = { parts: { a: { hover: { duration: 0.217 }, rest: { duration: 0.31 } } } };
    expect(onGrid(touch, 0.4)).toEqual([]);
  });
});

describe("the tempo", () => {
  test("is the one dial: every page's beat is its character times it", async () => {
    const home = await import("@/discover/home/theme");
    const person = await import("@/screen/person/theme");
    const account = await import("@/social/account/theme");
    expect(home.HOME_BEAT).toBe(pulse("home"));
    expect(person.PERSON_BEAT).toBe(pulse("person"));
    expect(account.ACCOUNT_BEAT).toBe(pulse("account"));
    expect(pulse("home")).toBeCloseTo(PULSE.home * TEMPO, 3);
  });

  test("the account's blocks all come in the same way", async () => {
    const { ACCOUNT_MOTION } = await import("@/social/account/theme");
    const enters = Object.entries(ACCOUNT_MOTION.sections ?? {})
      .map(([, moves]) => moves?.enter)
      .filter(Boolean);
    expect(enters.length).toBeGreaterThan(10);
    expect(new Set(enters.map((e) => JSON.stringify(e))).size).toBe(1);
  });

  test("the pages keep different characters", () => {
    expect(new Set(Object.values(PULSE)).size).toBe(Object.keys(PULSE).length);
  });
});

describe("the person's composition", () => {
  test("keeps every entrance on its own beat, unlike the film's or the series'", async () => {
    const person = await import("@/screen/person/theme");
    expect(person.PERSON_BEAT).toBeGreaterThan(0);
    expect(Object.keys(person.PERSON_MOTION.parts ?? {}).length).toBeGreaterThan(15);
    expect(onGrid(person.PERSON_MOTION, person.PERSON_BEAT)).toEqual([]);
    expect(onGrid(person.PERSON_OPTIONS, person.PERSON_BEAT)).toEqual([]);
    expect(person.PERSON_BEAT).not.toBe(pulse("feature"));
  });
});

describe("the account's composition", () => {
  test("keeps every entrance on its own beat, unlike the person's or home's", async () => {
    const account = await import("@/social/account/theme");
    const person = await import("@/screen/person/theme");
    const home = await import("@/discover/home/theme");
    expect(account.ACCOUNT_BEAT).toBeGreaterThan(0);
    // a plain page: the card's parts and one entrance per block
    expect(
      Object.keys(account.ACCOUNT_MOTION.sections ?? {}).length,
    ).toBeGreaterThan(10);
    expect(onGrid(account.ACCOUNT_MOTION, account.ACCOUNT_BEAT)).toEqual([]);
    expect(onGrid(account.ACCOUNT_OPTIONS, account.ACCOUNT_BEAT)).toEqual([]);
    expect(account.ACCOUNT_BEAT).not.toBe(person.PERSON_BEAT);
    expect(account.ACCOUNT_BEAT).not.toBe(home.HOME_BEAT);
  });
});

describe("the home page's composition", () => {
  /* A beat, a dotted beat, or a half of one, down to a 32nd of a second. */
  const PARTS_OF_A_BEAT = [1, 2, 4, 8, 16];

  test("keeps every entrance on its own beat, unlike the person's", async () => {
    const home = await import("@/discover/home/theme");
    const person = await import("@/screen/person/theme");
    const parts = Object.keys(home.HOME_MOTION.parts ?? {});
    expect(parts.length).toBeGreaterThan(30);
    const { HOME_BEAT, HOME_MOTION, HOME_OPTIONS } = home;
    expect(onGrid(HOME_MOTION, HOME_BEAT, PARTS_OF_A_BEAT)).toEqual([]);
    expect(onGrid(HOME_OPTIONS, HOME_BEAT, PARTS_OF_A_BEAT)).toEqual([]);
    expect(HOME_BEAT).not.toBe(person.PERSON_BEAT);
  });

  test("every chapter's name speaks before what it heads", async () => {
    const { leads } = (await import("@/discover/home/theme")).HOME_OPTIONS;
    expect(leads.title).toBeGreaterThan(0);
    expect(leads.marquee).toBe(leads.title);
  });
});

describe("arrival", () => {
  const entrance = (over: Partial<ArrivalAnimation> = {}): ArrivalAnimation => ({
    name: "c-feature-p-person",
    playState: "running",
    onPage: true,
    ...over,
  });

  test("a card on its way, or waiting for its cue, is still arriving", () => {
    expect(arriving([entrance()])).toBe(true);
  });

  test("a compiled hover waits for its group to land", () => {
    const css = compile("t", {
      parts: { p: { hover: { y: -2, duration: 0.2 } } },
    } as Choreography<string, string>);
    expect(css).toContain('[data-part="p"]:hover:not([data-arriving] *)');
  });

  test("landed, leaving or scroll-driven: nothing is arriving", () => {
    expect(arriving([])).toBe(false);
    expect(arriving([entrance({ playState: "finished" })])).toBe(false);
    expect(arriving([entrance({ name: "c-feature-p-person-x" })])).toBe(false);
    expect(arriving([entrance({ onPage: false })])).toBe(false);
  });
});

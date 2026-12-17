import { describe, expect, test } from "vitest";
import { feel } from "@/motion/core/math";
import {
  contains,
  distance,
  edgeLeads,
  grown,
  magnet,
  quantise,
  Spring,
  stretch,
  Velocity,
} from "@/motion/cursor/physics";
import { findShape, radiusPx, type ShapeProbe } from "@/motion/cursor/resolve";

describe("stretch", () => {
  test("keeps the drop's area whatever the direction", () => {
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [3, -4],
      [-2, 7],
    ] as const) {
      const [a, b, c, d] = stretch(dx, dy, 0.4);
      expect(a * d - b * c).toBeCloseTo(1, 9);
    }
  });

  test("lengthens along the travel and shortens across it", () => {
    const [a, b, c, d] = stretch(1, 0, 0.4);
    expect(a).toBeCloseTo(1.4, 9);
    expect(d).toBeCloseTo(1 / 1.4, 9);
    expect(b).toBeCloseTo(0, 9);
    expect(c).toBeCloseTo(0, 9);
  });

  test("is the identity at rest", () => {
    expect(stretch(0, 0, 0.3)).toEqual([1, 0, 0, 1]);
    expect(stretch(1, 1, 0)).toEqual([1, 0, 0, 1]);
  });
});

describe("quantise", () => {
  test("lays the glass out at or just above its size", () => {
    for (let size = 1; size < 900; size += 0.7) {
      const laid = quantise(size);
      expect(laid).toBeGreaterThanOrEqual(size);
      expect(laid - size).toBeLessThan(size < 64 ? 2 : size < 160 ? 4 : 8);
      if (size >= 40) expect(size / laid).toBeGreaterThanOrEqual(0.94);
    }
  });

  test("changes only a few times across a long resize", () => {
    const sizes = new Set<number>();
    for (let size = 200; size < 260; size += 0.25) sizes.add(quantise(size));
    expect(sizes.size).toBeLessThanOrEqual(9);
  });
});

describe("Velocity", () => {
  test("reads a steady hand's speed", () => {
    const hand = new Velocity();
    for (let i = 0; i <= 30; i++) hand.add(i * 8, 0, i / 120);
    const [vx, vy] = hand.read(30 / 120);
    expect(vx).toBeGreaterThan(900);
    expect(vx).toBeLessThan(1000);
    expect(vy).toBeCloseTo(0, 6);
  });

  test("fades once the events stop", () => {
    const hand = new Velocity();
    for (let i = 0; i <= 30; i++) hand.add(i * 8, 0, i / 120);
    const [moving] = hand.read(30 / 120);
    const [later] = hand.read(30 / 120 + 0.2);
    expect(later).toBeLessThan(moving * 0.01);
  });

  test("takes a long gap for a new gesture, not a speed", () => {
    const hand = new Velocity();
    hand.add(0, 0, 0);
    hand.add(500, 0, 1);
    expect(hand.read(1)).toEqual([0, 0]);
  });
});

describe("Spring", () => {
  test("lands on its goal at any frame rate", () => {
    const tune = feel({ duration: 0.3, bounce: 0.2 });
    for (const fps of [30, 60, 120, 240]) {
      const spring = new Spring(0);
      for (let t = 0; t < 2; t += 1 / fps) spring.step(100, 1 / fps, tune);
      expect(spring.x).toBeCloseTo(100, 3);
    }
  });

  test("carries its momentum across a change of goal", () => {
    const tune = feel({ duration: 0.3, bounce: 0 });
    const spring = new Spring(0);
    for (let i = 0; i < 6; i++) spring.step(100, 1 / 60, tune);
    const { v, x } = spring;
    /* The goal turns back; the glass does not stop dead or jump. */
    spring.step(0, 1 / 1000, tune);
    expect(spring.v).toBeGreaterThan(v * 0.9);
    expect(spring.x).toBeGreaterThan(x);
  });
});

describe("edges", () => {
  test("an edge going out leads, one coming in trails", () => {
    expect(edgeLeads("left", 100, 50)).toBe(true);
    expect(edgeLeads("left", 100, 150)).toBe(false);
    expect(edgeLeads("right", 100, 150)).toBe(true);
    expect(edgeLeads("bottom", 100, 50)).toBe(false);
    expect(edgeLeads("top", 100, 50)).toBe(true);
  });

  test("the hold round a target is spatial", () => {
    const box = { bottom: 100, left: 0, right: 100, top: 0 };
    expect(contains(grown(box, 14), 110, 50)).toBe(true);
    expect(contains(grown(box, 14), 120, 50)).toBe(false);
  });

  test("distance counts the centre and the size together", () => {
    const a = { bottom: 10, left: 0, right: 10, top: 0 };
    expect(distance(a, a)).toBe(0);
    expect(distance(a, { bottom: 10, left: 5, right: 15, top: 0 })).toBe(5);
    expect(distance(a, { bottom: 10, left: 0, right: 20, top: 0 })).toBe(10);
  });
});

describe("magnet", () => {
  test("leans toward the hand but never past its reach", () => {
    expect(magnet(0, 0.14, 3)).toBe(0);
    expect(magnet(10, 0.14, 3)).toBeGreaterThan(0);
    expect(magnet(10, 0.14, 3)).toBeLessThan(1.4);
    expect(magnet(10_000, 0.14, 3)).toBeLessThanOrEqual(3);
    expect(magnet(-10_000, 0.14, 3)).toBeGreaterThanOrEqual(-3);
  });
});

interface Node {
  box: [number, number, number, number];
  children?: Node[];
  painted?: boolean;
  radius?: string;
}

const probe: ShapeProbe<Node> = {
  children: (node) => node.children ?? [],
  painted: (node) => Boolean(node.painted),
  radius: (node) => node.radius ?? "0px",
  rect: ({ box: [left, top, right, bottom] }) => ({ bottom, left, right, top }),
};

describe("findShape", () => {
  test("a bare link round an avatar takes the avatar's circle", () => {
    const avatar: Node = { box: [0, 0, 40, 40], radius: "50%" };
    const link: Node = { box: [0, 0, 40, 40], children: [avatar] };
    expect(findShape(link, probe)).toEqual({ node: avatar, radius: 20 });
  });

  test("stops at a painted node", () => {
    const icon: Node = { box: [10, 10, 30, 30], radius: "50%" };
    const button: Node = {
      box: [0, 0, 40, 40],
      children: [icon],
      painted: true,
    };
    expect(findShape(button, probe).node).toBe(button);
  });

  test("does not descend into a child much smaller than its parent", () => {
    const label: Node = { box: [0, 0, 20, 10], radius: "4px" };
    const row: Node = { box: [0, 0, 200, 40], children: [label] };
    expect(findShape(row, probe)).toEqual({ node: row, radius: 0 });
  });

  test("a corner never exceeds half the short side", () => {
    expect(radiusPx("999px", 40, 20)).toBe(10);
    expect(radiusPx("50%", 40, 20)).toBe(10);
    expect(radiusPx("0px", 40, 20)).toBe(0);
  });
});

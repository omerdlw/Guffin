/**
 * Continuous (G2) corners. Pure geometry, no DOM.
 *
 * Frame: the vertex is the origin, the two edges run along +x and +y, the
 * shape's interior is the positive quadrant. The outline leaves the x-edge at
 * (reach, 0), runs a cubic, a circular arc of radius r centred at (r, r) (so
 * its diagonal depth is the plain circle's), a mirrored cubic, and meets the
 * y-edge at (0, reach).
 */

import type { CSSProperties } from "react";
import { RADIUS } from "@/design/tokens/shape";

export const SMOOTHING = 0.528;

export type Pt = { x: number; y: number };
type Cubic = [Pt, Pt, Pt, Pt];

export type CornerSegments = {
  reach: number;
  /** cubic from the x-edge to the arc: P0, P1, P2, J */
  a: Cubic;
  arc: { center: Pt; r: number; from: Pt; to: Pt };
  /** mirrored cubic from the arc to the y-edge: J', Q2, Q1, Q0 */
  b: Cubic;
};

const swap = (p: Pt): Pt => ({ x: p.y, y: p.x });

const cache = new Map<string, CornerSegments>();

export function cornerSegments(r: number, xi = SMOOTHING): CornerSegments {
  const key = `${r}:${xi}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const reach = (1 + xi) * r;
  const theta = (Math.PI / 2) * (1 - xi);
  const beta = (Math.PI / 4) * xi;
  const angle = (5 * Math.PI) / 4 + theta / 2;
  const j: Pt = { x: r + r * Math.cos(angle), y: r + r * Math.sin(angle) };
  const len = j.y / Math.sin(beta);
  const p2: Pt = { x: j.x + len * Math.cos(beta), y: 0 };
  const k = (3 * len * len) / (2 * r * Math.sin(beta));
  const p1: Pt = { x: p2.x + k, y: 0 };
  const p0: Pt = { x: reach, y: 0 };

  if (p1.x > reach + 1e-9)
    throw new Error(`corner handle leaves the lead-in (r=${r}, xi=${xi})`);

  const a: Cubic = [p0, p1, p2, j];
  const jEnd = swap(j);
  const b: Cubic = [jEnd, swap(p2), swap(p1), swap(p0)];
  const out = {
    reach,
    a,
    arc: { center: { x: r, y: r }, r, from: j, to: jEnd },
    b,
  };
  cache.set(key, out);
  return out;
}

const cubicAt = ([p0, p1, p2, p3]: Cubic, t: number): Pt => {
  const u = 1 - t;
  const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return {
    x: w[0] * p0.x + w[1] * p1.x + w[2] * p2.x + w[3] * p3.x,
    y: w[0] * p0.y + w[1] * p1.y + w[2] * p2.y + w[3] * p3.y,
  };
};

const cubicKappa = ([p0, p1, p2, p3]: Cubic, t: number) => {
  const u = 1 - t;
  const d1 = (f: (p: Pt) => number) =>
    3 *
    (u * u * (f(p1) - f(p0)) +
      2 * u * t * (f(p2) - f(p1)) +
      t * t * (f(p3) - f(p2)));
  const d2 = (f: (p: Pt) => number) =>
    6 * (u * (f(p2) - 2 * f(p1) + f(p0)) + t * (f(p3) - 2 * f(p2) + f(p1)));
  const x = (p: Pt) => p.x;
  const y = (p: Pt) => p.y;
  const dx = d1(x);
  const dy = d1(y);
  return Math.abs(dx * d2(y) - dy * d2(x)) / Math.hypot(dx, dy) ** 3;
};

/**
 * Curvature along the whole corner. `t` in [0, 1] splits into thirds: first
 * cubic, arc, second cubic.
 */
export function curvatureAt(r: number, t: number, xi = SMOOTHING): number {
  const { a, b } = cornerSegments(r, xi);
  if (t < 1 / 3) return cubicKappa(a, t * 3);
  if (t > 2 / 3) return cubicKappa(b, (t - 2 / 3) * 3);
  return 1 / r;
}

const polylines = new Map<string, Pt[]>();

/** The corner as a dense polyline, vertex-relative, x-edge end to y-edge end. */
export function cornerPolyline(r: number, xi = SMOOTHING, n = 64): Pt[] {
  const key = `${r}:${xi}:${n}`;
  const hit = polylines.get(key);
  if (hit) return hit;
  const { a, arc, b } = cornerSegments(r, xi);
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) pts.push(cubicAt(a, i / n));
  const from = Math.atan2(arc.from.y - arc.center.y, arc.from.x - arc.center.x);
  const to = Math.atan2(arc.to.y - arc.center.y, arc.to.x - arc.center.x);
  // the arc runs through the vertex side (angle 225deg): from > to, decreasing
  const start = from;
  const end = to < start ? to : to + Math.PI * 2;
  for (let i = 1; i < n; i++) {
    const th = start + ((end - start) * i) / n;
    pts.push({
      x: arc.center.x + r * Math.cos(th),
      y: arc.center.y + r * Math.sin(th),
    });
  }
  for (let i = 0; i <= n; i++) pts.push(cubicAt(b, i / n));
  polylines.set(key, pts);
  return pts;
}

/**
 * Signed distance (negative inside) and outward unit normal from a point to a
 * smoothed rounded rect of size w x h, origin at its top-left.
 */
export function cornerDistance(
  r: number,
  w: number,
  h: number,
  pt: Pt,
  xi = SMOOTHING,
): { distance: number; normal: Pt } {
  const flipX = pt.x >= w / 2;
  const flipY = pt.y >= h / 2;
  const x = flipX ? w - pt.x : pt.x;
  const y = flipY ? h - pt.y : pt.y;
  const reach = (1 + xi) * r;
  const sx = flipX ? -1 : 1;
  const sy = flipY ? -1 : 1;

  if (r <= 0 || x >= reach) return { distance: -y, normal: { x: 0, y: -sy } };
  if (y >= reach) return { distance: -x, normal: { x: -sx, y: 0 } };

  const line = cornerPolyline(r, xi);
  let best = Infinity;
  let bn: Pt = { x: -1, y: -1 };
  let bSigned = 1;
  for (let i = 0; i < line.length - 1; i++) {
    const p = line[i];
    const q = line[i + 1];
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len2 = dx * dx + dy * dy;
    const t =
      len2 === 0
        ? 0
        : Math.max(0, Math.min(1, ((x - p.x) * dx + (y - p.y) * dy) / len2));
    const cx = p.x + t * dx;
    const cy = p.y + t * dy;
    const d = Math.hypot(x - cx, y - cy);
    if (d < best) {
      best = d;
      const l = Math.sqrt(len2);
      let nx = -dy / l;
      let ny = dx / l;
      if (nx + ny > 0) {
        nx = -nx;
        ny = -ny;
      }
      bn = { x: nx, y: ny };
      bSigned = (x - cx) * nx + (y - cy) * ny > 0 ? 1 : -1;
    }
  }
  return {
    distance: bSigned * best,
    normal: { x: bn.x * sx, y: bn.y * sy },
  };
}

const f = (n: number) => String(Math.round(n * 100) / 100);

export const SIDES = [
  "all",
  "t",
  "b",
  "l",
  "r",
  "tl",
  "tr",
  "bl",
  "br",
] as const;
export type Side = (typeof SIDES)[number];

/** Side variants generated per token (the ones the product uses). */
export const TOKEN_SIDES: Partial<
  Record<keyof typeof RADIUS, readonly Side[]>
> = {
  mark: ["t", "tl", "tr", "bl", "br"],
  shell: ["t", "b", "l", "r"],
};
const sidesOf = (token: keyof typeof RADIUS): Side[] => [
  "all",
  ...(TOKEN_SIDES[token] ?? []),
];

/** Widths the ring/rim bands are generated for, in px. */
export const RING_WIDTHS = [1, 1.5] as const;
const ringKey = (w: number) => String(w).replace(".", "-");

/** A point anchored to a box corner: x/y measured from the left/right and top/bottom edge. */
type Anchor = { x: number; y: number; ax: "l" | "r"; ay: "t" | "b" };
type Command =
  | { op: "M" | "L"; pts: [Anchor] }
  | { op: "C"; pts: [Anchor, Anchor, Anchor] }
  | { op: "A"; pts: [Anchor]; r: number; ccw?: boolean };

const ROUNDED: Record<Side, readonly ("tl" | "tr" | "br" | "bl")[]> = {
  all: ["tl", "tr", "br", "bl"],
  t: ["tl", "tr"],
  b: ["bl", "br"],
  l: ["tl", "bl"],
  r: ["tr", "br"],
  tl: ["tl"],
  tr: ["tr"],
  bl: ["bl"],
  br: ["br"],
};

const FRAMES = [
  { id: "tl", ax: "l", ay: "t", reversed: true },
  { id: "tr", ax: "r", ay: "t", reversed: false },
  { id: "br", ax: "r", ay: "b", reversed: true },
  { id: "bl", ax: "l", ay: "b", reversed: false },
] as const;

/**
 * The outline of a w x h box (clockwise) as anchored commands, inset by
 * `inset` on every side. Rounded corners use radius `r - inset`; corners not
 * in `side` stay square. Always starts with an `M` and does not close.
 */
function outline(r: number, side: Side, inset: number, xi: number): Command[] {
  const rr = r - inset;
  const cmds: Command[] = [];
  for (const { id, ax, ay, reversed } of FRAMES) {
    const at = (p: Pt): Anchor => ({ x: inset + p.x, y: inset + p.y, ax, ay });
    const lead = (to: Anchor) =>
      cmds.push({ op: cmds.length ? "L" : "M", pts: [to] });
    if (!ROUNDED[side].includes(id) || rr <= 0) {
      lead(at({ x: 0, y: 0 }));
      continue;
    }
    const { a, arc, b } = cornerSegments(rr, xi);
    const arcTo = (p: Pt): Command => ({ op: "A", pts: [at(p)], r: rr });
    if (!reversed) {
      lead(at(a[0]));
      cmds.push({ op: "C", pts: [at(a[1]), at(a[2]), at(a[3])] });
      cmds.push(arcTo(arc.to));
      cmds.push({ op: "C", pts: [at(b[1]), at(b[2]), at(b[3])] });
    } else {
      lead(at(b[3]));
      cmds.push({ op: "C", pts: [at(b[2]), at(b[1]), at(b[0])] });
      cmds.push(arcTo(arc.from));
      cmds.push({ op: "C", pts: [at(a[2]), at(a[1]), at(a[0])] });
    }
  }
  return cmds;
}

/**
 * SVG path commands for one corner, mapped from the vertex frame into the
 * caller's frame by `map`. Starts with an `L` to the first point. `reversed`
 * walks the corner from the y-edge to the x-edge, for clockwise paths.
 */
export function cornerSvg(
  r: number,
  map: (p: Pt) => Pt,
  reversed: boolean,
  xi = SMOOTHING,
): string {
  const { a, arc, b } = cornerSegments(r, xi);
  const pt = (p: Pt) => {
    const q = map(p);
    return `${f(q.x)} ${f(q.y)}`;
  };
  const arcTo = (p: Pt) => `A${f(r)} ${f(r)} 0 0 1 ${pt(p)}`;
  return reversed
    ? [
        `L${pt(b[3])}`,
        `C${pt(b[2])} ${pt(b[1])} ${pt(b[0])}`,
        arcTo(arc.from),
        `C${pt(a[2])} ${pt(a[1])} ${pt(a[0])}`,
      ].join("")
    : [
        `L${pt(a[0])}`,
        `C${pt(a[1])} ${pt(a[2])} ${pt(a[3])}`,
        arcTo(arc.to),
        `C${pt(b[1])} ${pt(b[2])} ${pt(b[3])}`,
      ].join("");
}

/** SVG `path()` data for a smoothed rounded rect, clockwise. */
export function cornerPath(
  w: number,
  h: number,
  r: number,
  xi = SMOOTHING,
): string {
  const d = [
    cornerSvg(r, (p) => p, true, xi),
    cornerSvg(r, (p) => ({ x: w - p.x, y: p.y }), false, xi),
    cornerSvg(r, (p) => ({ x: w - p.x, y: h - p.y }), true, xi),
    cornerSvg(r, (p) => ({ x: p.x, y: h - p.y }), false, xi),
  ].join("");
  return `M${d.slice(1)}Z`;
}

const far = (n: number, zero: string) =>
  n === 0 ? zero : n < 0 ? `calc(100% + ${f(-n)}px)` : `calc(100% - ${f(n)}px)`;
const cssX = (p: Anchor) =>
  p.ax === "l" ? (p.x === 0 ? "0" : `${f(p.x)}px`) : far(p.x, "100%");
const cssY = (p: Anchor) =>
  p.ay === "t" ? (p.y === 0 ? "0" : `${f(p.y)}px`) : far(p.y, "100%");
const cssPt = (p: Anchor) => `${cssX(p)} ${cssY(p)}`;

const cssBody = (cmds: Command[], first: "from" | "move to") =>
  cmds
    .map((c) => {
      if (c.op === "A")
        return `arc to ${cssPt(c.pts[0])} of ${f(c.r)}px ${c.ccw ? "ccw" : "cw"}`;
      if (c.op === "C")
        return `curve to ${cssPt(c.pts[2])} with ${cssPt(c.pts[0])} / ${cssPt(c.pts[1])}`;
      return c.op === "M"
        ? `${first} ${cssPt(c.pts[0])}`
        : `line to ${cssPt(c.pts[0])}`;
    })
    .concat("close")
    .join(", ");

/**
 * CSS `shape()` of a corner token's outline. With `ring` the shape is the
 * band between the outline and the outline inset by `ring` px (evenodd).
 */
export function shapeOf(
  r: number,
  side: Side = "all",
  ring = 0,
  xi = SMOOTHING,
): string {
  const outer = cssBody(outline(r, side, 0, xi), "from");
  if (!ring) return `shape(${outer})`;
  return `shape(evenodd ${outer}, ${cssBody(outline(r, side, ring, xi), "move to")})`;
}

/** How far the open clip reaches beyond the box (shadows, overflowing children). */
const OPEN = 4000;

/** Each rounded corner's wedge: the box corner cut off by the smoothed curve. */
function wedges(r: number, side: Side, xi: number): Command[][] {
  return FRAMES.filter(({ id }) => ROUNDED[side].includes(id) && r > 0).map(
    ({ ax, ay }) => {
      const at = (p: Pt): Anchor => ({ x: p.x, y: p.y, ax, ay });
      const { a, arc, b } = cornerSegments(r, xi);
      return [
        { op: "M", pts: [at({ x: 0, y: 0 })] },
        { op: "L", pts: [at(a[0])] },
        { op: "C", pts: [at(a[1]), at(a[2]), at(a[3])] },
        // tl and br are mirrored zero or two times: the arc runs counter-clockwise
        { op: "A", pts: [at(arc.to)], r, ccw: (ax === "l") === (ay === "t") },
        { op: "C", pts: [at(b[1]), at(b[2]), at(b[3])] },
      ] as Command[];
    },
  );
}

/**
 * The clip a `rounded-*` host wears: everything except the four corner
 * wedges. Open outside the box so outer shadows and overflowing children still
 * paint; the circular `border-radius` underneath keeps shadows round.
 */
export function openShapeOf(
  r: number,
  side: Side = "all",
  xi = SMOOTHING,
): string {
  const frame: Command[] = [
    { op: "M", pts: [{ x: -OPEN, y: -OPEN, ax: "l", ay: "t" }] },
    { op: "L", pts: [{ x: -OPEN, y: -OPEN, ax: "r", ay: "t" }] },
    { op: "L", pts: [{ x: -OPEN, y: -OPEN, ax: "r", ay: "b" }] },
    { op: "L", pts: [{ x: -OPEN, y: -OPEN, ax: "l", ay: "b" }] },
  ];
  const parts = [cssBody(frame, "from")];
  for (const w of wedges(r, side, xi)) parts.push(cssBody(w, "move to"));
  return `shape(evenodd ${parts.join(", ")})`;
}

const SUPPORTS = "(clip-path: shape(from 0 0, line to 0 0))";

const utilityName = (token: string, side: Side) =>
  `rounded-${side === "all" ? "" : `${side}-`}${token}`;

/**
 * Rim and ring edges on the smoothed curve. Hosts are the `rounded-*`
 * utilities; elsewhere (pills, `rounded-[inherit]`) the circular fallbacks stay.
 */
function edgesCss(): string {
  const hosts = (Object.keys(RADIUS) as (keyof typeof RADIUS)[])
    .flatMap((token) =>
      sidesOf(token).map((side) => `.${utilityName(token, side)}`),
    )
    .join(", ");
  const own = ".liquid, .rim, .liquid-control";
  const ring = `[class~="ring-1"][class~="ring-inset"]:is(${hosts}):not(${own})`;
  return [
    `@supports ${SUPPORTS} {`,
    `  :is(${own}):is(${hosts})::after { -webkit-mask: none; mask: none; padding: 0; clip-path: var(--corner-ring-1); }`,
    `  [data-reticle] :is(${own}):is(${hosts})::after { clip-path: var(--corner-ring-1-5); }`,
    `  @layer base { ${ring} { position: relative; } }`,
    `  ${ring} { --tw-ring-shadow: 0 0 #0000; }`,
    `  ${ring}::after { background: var(--tw-ring-color, currentcolor); clip-path: var(--corner-ring-1); content: ""; inset: 0; pointer-events: none; position: absolute; }`,
    `}`,
  ].join("\n");
}

/** `corner.css`: shapes per token and side, and the `rounded-*` clip utilities. */
export function cornerCss(): string {
  const tokens = Object.keys(RADIUS) as (keyof typeof RADIUS)[];
  const out: string[] = [];
  const vars: string[] = [];
  for (const token of tokens)
    for (const side of sidesOf(token)) {
      const suffix = side === "all" ? "" : `-${side}`;
      vars.push(
        `--corner-${token}${suffix}: ${openShapeOf(RADIUS[token], side)};`,
      );
      for (const w of RING_WIDTHS)
        vars.push(
          `--corner-${token}${suffix}-ring-${ringKey(w)}: ${shapeOf(RADIUS[token], side, w)};`,
        );
    }
  out.push(`:root {\n${vars.map((v) => `  ${v}`).join("\n")}\n}`);
  for (const token of tokens)
    for (const side of sidesOf(token)) {
      const suffix = side === "all" ? "" : `-${side}`;
      const ring = RING_WIDTHS.map(
        (w) =>
          `--corner-ring-${ringKey(w)}: var(--corner-${token}${suffix}-ring-${ringKey(w)});`,
      ).join(" ");
      out.push(
        `@utility ${utilityName(token, side)} { --corner: var(--corner-${token}${suffix}); ${ring} @supports ${SUPPORTS} { clip-path: var(--corner); } }`,
      );
    }
  out.push(edgesCss());
  for (const name of ["full", "none"])
    out.push(`@utility rounded-${name} { --corner: none; clip-path: none; }`);
  out.push(
    `.rounded-\\[inherit\\] { @supports ${SUPPORTS} { clip-path: inherit; } }`,
  );
  return out.join("\n");
}

/**
 * How far (px, worst case) the smoothed corner of radius `outer - pad`, inset
 * by `pad`, strays from the true parallel curve of the outer smoothed corner.
 */
export function nestedGap(outer: number, pad: number, xi = SMOOTHING): number {
  const inner = outer - pad;
  if (inner <= 0) return 0;
  let worst = 0;
  for (const p of cornerPolyline(inner, xi)) {
    const { distance } = cornerDistance(
      outer,
      800,
      800,
      { x: pad + p.x, y: pad + p.y },
      xi,
    );
    worst = Math.max(worst, Math.abs(-distance - pad));
  }
  return worst;
}

/**
 * Inline style for a radius that is not a token (nested or computed): the
 * same open clip and ring bands the `rounded-*` classes give, from the same
 * generator. Browsers without `shape()` drop `clipPath` and keep the radius.
 */
export function cornerStyle(r: number, xi = SMOOTHING): CSSProperties {
  return {
    borderRadius: r,
    clipPath: openShapeOf(r, "all", xi),
    ...Object.fromEntries(
      RING_WIDTHS.map((w) => [
        `--corner-ring-${ringKey(w)}`,
        shapeOf(r, "all", w, xi),
      ]),
    ),
  } as CSSProperties;
}

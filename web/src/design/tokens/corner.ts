/**
 * Continuous (G2) corners. Pure geometry, no DOM.
 *
 * Frame: the vertex is the origin, the two edges run along +x and +y, the
 * shape's interior is the positive quadrant. The outline leaves the x-edge at
 * (reach, 0), runs a cubic, a circular arc of radius r centred at (r, r) (so
 * its diagonal depth is the plain circle's), a mirrored cubic, and meets the
 * y-edge at (0, reach).
 */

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
  const out = { reach, a, arc: { center: { x: r, y: r }, r, from: j, to: jEnd }, b };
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
    3 * (u * u * (f(p1) - f(p0)) + 2 * u * t * (f(p2) - f(p1)) + t * t * (f(p3) - f(p2)));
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
    pts.push({ x: arc.center.x + r * Math.cos(th), y: arc.center.y + r * Math.sin(th) });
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

  if (r <= 0 || x >= reach)
    return { distance: -y, normal: { x: 0, y: -sy } };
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
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - p.x) * dx + (y - p.y) * dy) / len2));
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

const f = (n: number) => String(Math.round(n * 1000) / 1000);

/** SVG `path()` data for a smoothed rounded rect, clockwise. */
export function cornerPath(w: number, h: number, r: number, xi = SMOOTHING): string {
  const { a, arc, b } = cornerSegments(r, xi);
  const frames: Array<[(p: Pt) => Pt, boolean]> = [
    [(p) => p, true],
    [(p) => ({ x: w - p.x, y: p.y }), false],
    [(p) => ({ x: w - p.x, y: h - p.y }), true],
    [(p) => ({ x: p.x, y: h - p.y }), false],
  ];
  const pt = (p: Pt) => `${f(p.x)} ${f(p.y)}`;
  const arcTo = (p: Pt) => `A ${f(r)} ${f(r)} 0 0 1 ${pt(p)}`;
  const parts: string[] = [];
  frames.forEach(([map, reversed], i) => {
    const m = (p: Pt) => map(p);
    const lead = i === 0 ? "M" : "L";
    if (!reversed) {
      parts.push(
        `${lead} ${pt(m(a[0]))}`,
        `C ${pt(m(a[1]))} ${pt(m(a[2]))} ${pt(m(a[3]))}`,
        arcTo(m(arc.to)),
        `C ${pt(m(b[1]))} ${pt(m(b[2]))} ${pt(m(b[3]))}`,
      );
    } else {
      parts.push(
        `${lead} ${pt(m(b[3]))}`,
        `C ${pt(m(b[2]))} ${pt(m(b[1]))} ${pt(m(b[0]))}`,
        arcTo(m(arc.from)),
        `C ${pt(m(a[2]))} ${pt(m(a[1]))} ${pt(m(a[0]))}`,
      );
    }
  });
  return `${parts.join(" ")} Z`;
}

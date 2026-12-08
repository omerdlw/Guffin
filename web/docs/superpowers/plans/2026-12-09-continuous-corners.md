# Continuous Corners Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every rounded corner in Guffin becomes a G2-continuous (Apple/Figma-style) corner, drawn by one TS formula, generated into CSS `clip-path: shape()`, and followed by rim, ring, shadow and glass refraction.

**Architecture:** `src/design/tokens/corner.ts` holds the pure curve math. A generator `cornerCss()` (beside `dealCss()`) writes `src/design/styles/tokens/corner.css`; `rounded-<token>` keeps `border-radius` as fallback and adds a `shape()` clip under `@supports`. Edge layers (rim, ring, bevel, shadow) are redrawn as clipped pseudo-elements or sibling layers on the same curve. The liquid-glass lib gains a smoothing option in its prober, using a copy of the curve.

**Tech Stack:** TypeScript, Vitest, Tailwind v4 CSS, CSS `shape()`, `@omerdlw/liquid-glass` (separate repo, built with Guffin's `tsc`/`esbuild`).

**Spec:** `docs/superpowers/specs/2026-12-09-continuous-corners-design.md`

## Global Constraints

- Corner model: radius token `r` + smoothing `ξ`, written once in TS, generated into CSS. `ξ = 0.528` (tunable 0.5–0.6 by eye, one value system-wide).
- Curve: `p = (1+ξ)·r`, `θ = 90°(1−ξ)`, `β = 45°·ξ`, `J` = arc end point, `L = J.y / sin β`, `P2 = J − L·(cos β, sin β)`, `P1 = P2 − (k, 0)`, `k = 3L² / (2 r sin β)`, `P0 = corner − p` on the edge. G2 at every joint: κ = 0 at the edge end, κ = 1/r on the arc. Constraint `0 ≤ P2.x − k − P0.x`, asserted by the generator.
- Token values (`RADIUS`, `CONTROL`) do not change; diagonal depth equals the circle's `r·(√2 − 1)`. `nested(outer, pad)` stays `outer − pad` unless the nested-error test fails (gap must be < 0.5px), then it solves for the best-fit inner `r`.
- Browsers: Safari 18.4+, Chrome/Edge 135+, Firefox 148+ via `@supports (clip-path: shape(from 0 0, line to 0 0))`. Older browsers keep circular `border-radius`.
- Pure CSS: no JS measuring of elements. Boxes are assumed ≥ `2p` per side; smaller boxes get a smaller token or `rounded-full`.
- `rounded-full` pills stay true semicircles. No `corner-shape`. No per-size smoothing.
- No corner may have a smoothed fill with a circular rim/ring/focus/shadow.
- `npm run audit:design` must pass at the end.

## Review Focus

- Box smaller than `2p` on a side (e.g. `rounded-card` on a 32px control): must not produce a self-intersecting shape; sweep test lists offenders.
- Side variants (`t`, `b`, `l`, `r`, single corners): unsmoothed corners must stay square, not rounded.
- `rounded-[inherit]` children: must inherit both radius and clip.
- Elements using both `::before` and `::after` that also need a ring/rim: must get a child layer, not lose a layer.
- Outer shadow on a clipped host: must not appear (clipped) and must not darken behind translucent glass.
- Browser without `shape()`: must render exactly today's output.

---

### Task 1: Corner curve math

**Files:**
- Create: `src/design/tokens/corner.ts`
- Test: `tests/design.test.ts` (new `describe("continuous corners")`)

**Interfaces:**
- Produces:
  - `export const SMOOTHING = 0.528`
  - `export type Pt = { x: number; y: number }`
  - `export type CornerSegments = { reach: number; start: Pt; c1: Pt; c2: Pt; arcStart: Pt; arcEnd: Pt; /* then mirrored cubic */ c3: Pt; c4: Pt; end: Pt }` — corner at origin, edges along +x and +y, all points as offsets from the vertex.
  - `export function cornerSegments(r: number, xi?: number): CornerSegments`
  - `export function cornerPolyline(r: number, xi?: number, n?: number): Pt[]` — dense sample, vertex-relative.
  - `export function curvatureAt(r: number, t: number, xi?: number): number` — κ along the full corner, `t ∈ [0,1]`.
  - `export function cornerDistance(r: number, w: number, h: number, p: Pt, xi?: number): { distance: number; normal: Pt }` — signed distance (negative inside) and outward normal of a smoothed rounded rect.
  - `export function cornerPath(w: number, h: number, r: number, xi?: number): string` — SVG `path()` string for hand-drawn clips.

- [ ] **Step 1: Write failing tests** in `tests/design.test.ts`:
  - `cornerSegments(18)`: `reach === (1+SMOOTHING)*18`; `arcEnd`/`arcStart` lie on a circle of radius 18; handles satisfy `c2.x - (c2.x - c1.x) >= start.x` (lead-in constraint).
  - `curvatureAt(r, 0) ≈ 0`, `curvatureAt(r, 1/2) ≈ 1/r` (arc middle), κ at both cubic/arc joints `≈ 1/r` within 1e-6 for every `r` in `Object.values(RADIUS)` and `ξ ∈ {0.5, 0.528, 0.6}`.
  - Position and tangent continuous at each joint (< 1e-9).
  - Diagonal depth: distance from vertex to the curve along the diagonal equals `r·(√2 − 1)` within 1e-6 for every `RADIUS` value.
  - `cornerDistance` is `0` on `cornerPolyline` points and negative at the box centre.
- [ ] **Step 2: Run** `npx vitest run tests/design.test.ts -t "continuous corners"`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `corner.ts` per the spec's formula. Place the arc on the diagonal as in Figma (arc centred on the diagonal); throw if the lead-in constraint fails. `cornerDistance` samples the polyline once per `(r, ξ)` (memoised) and takes the nearest segment; straight edges handled analytically.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(design): continuous corner curve`.

### Task 2: Generator and `corner.css`

**Files:**
- Modify: `src/design/tokens/corner.ts`, `src/design/styles/tokens/index.css` (import), `src/design/index.ts` (export if `dealCss` is exported there)
- Create: `src/design/styles/tokens/corner.css` (generated)
- Create: `scripts/gen-corner-css.mjs` or a vitest-free node entry, following how `deal.css` is regenerated today (check `package.json` scripts and mirror it)
- Test: `tests/design.test.ts`

**Interfaces:**
- Consumes: `cornerSegments`, `RADIUS` (from `shape.ts`).
- Produces:
  - `export const SIDES = ["all","t","b","l","r","tl","tr","bl","br"] as const`
  - `export function shapeOf(w: string, h: string, r: number, side: Side, inset?: number): string` — a CSS `shape()` string using `calc(100% - Npx)`.
  - `export function cornerCss(): string` — emits per token and side: `--corner-<token>[-<side>]`, `--corner-<token>[-<side>]-ring` (`evenodd`, outline plus outline inset by `--ring-w`), and `.rounded-<token>[-<side>]` utilities with `border-radius` + `@supports` clip.

- [ ] **Step 1: Write failing tests:** `corner.css is cornerCss()` (whitespace-flattened, same pattern as the `deal.css` test); every `RADIUS` token has `--corner-<token>`, `-ring`, and a utility; `.rounded-<token>` contains both `border-radius: <r>px` and the `@supports` block; unsmoothed corners in side variants emit plain `line`/no arc.
- [ ] **Step 2: Run** the new tests. Expected: FAIL.
- [ ] **Step 3: Implement** `shapeOf`, `cornerCss`, generate `corner.css`, import it in `tokens/index.css`. Add `--corner` custom property so `.rounded-[inherit]` children can `clip-path: var(--corner)`. Emit `rounded-mark` too.
- [ ] **Step 4: Run** the tests and `npm run lint:css`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(design): generate continuous corner css`.

### Task 3: Nested-radius and small-box audit

**Files:**
- Modify: `src/design/tokens/shape.ts` (`nested`, only if needed), `tests/design.test.ts`
- Create: `scripts/corner-sweep.mjs` (lists boxes below `2p` and elements using both pseudo-elements; output feeds Tasks 4–6)

**Interfaces:**
- Consumes: `cornerPolyline`, `cornerDistance`, `RADIUS`, `nested`.
- Produces: `nestedGap(outer: number, pad: number): number` (max px distance between the true parallel curve of outer minus pad and the smoothed corner of `nested(outer, pad)`), exported from `corner.ts`.

- [ ] **Step 1: Write failing test:** for every nested pair actually in use (derive pairs by grepping `nested(` call sites; list them in the test), `nestedGap(...) < 0.5`.
- [ ] **Step 2: Run.** Expected: FAIL (`nestedGap` missing).
- [ ] **Step 3: Implement** `nestedGap`. If a pair fails, make `nested` return the best-fit inner `r` for that pair and update its tests.
- [ ] **Step 4: Run the sweep script**; commit its output as a checklist in the plan's execution notes: elements whose minimum box side `< 2p` (switch token or `rounded-full`), and elements using both `::before` and `::after`.
- [ ] **Step 5: Commit** `feat(design): nested corner audit`.

### Task 4: Rim, rings and bevels on the curve

**Files:**
- Modify: `src/design/styles/liquid.css:79-110` (`.liquid::after`, `.rim`, `.liquid-control::after`), `src/design/styles/utilities.css` (ring utility), `src/design/styles/interaction.css` (focus), plus the ~31 files using `ring-inset` (`grep -rln ring-inset src`) and `--glass-control-bevel`, `-lit-bevel`, `-focus` definitions
- Test: `tests/design.test.ts`, `scripts/design-audit.mjs`

**Interfaces:**
- Consumes: `--corner-<token>-ring` from Task 2, sweep list from Task 3.
- Produces: a ring utility (same names as today's `ring-1 ring-inset ring-edge*` usage so call sites keep their classes, or a one-pass replace if the class must change) drawn on a clipped pseudo-element; bevels as a gradient on the same band.

- [ ] **Step 1: Write failing test:** the design audit flags `ring-inset` box-shadow rings on `rounded-*` elements and `inset` bevel box-shadows (add the rule to `scripts/design-audit.mjs`; test asserts the script reports zero violations).
- [ ] **Step 2: Run** `node scripts/design-audit.mjs`. Expected: violations listed.
- [ ] **Step 3: Rewrite the rim** as a full-size `::after` with `clip-path: var(--corner-<token>-ring)` and the existing conic gradient as background (drop padding + mask-xor). Replace the ring utility and bevels. Use a child layer for elements the Task 3 sweep lists.
- [ ] **Step 4: Run** `npm run audit:design` and check the dock, a card, a control, and a focused input in Chrome (use the `run` skill) against a fallback render with `@supports` forced off. Expected: audit passes; corners match visually.
- [ ] **Step 5: Commit** `feat(design): rim and rings follow continuous corners`.

### Task 5: Outer shadows as sibling layers

**Files:**
- Modify: `src/design/styles/liquid.css` (`--liquid-shadow`), `src/design/styles/utilities.css` (`lift`), the dock, modal, menus, select, tooltip, toast and glass-control components (`grep -rln "liquid-shadow\|glass-control-lift\|lift" src`)
- Create: `src/design/primitives/shadow-layer.tsx` only if three or more components share the markup; otherwise a CSS class `.shadow-layer`

**Interfaces:**
- Consumes: `--corner-<token>` from Task 2.
- Produces: `.shadow-layer`: absolutely placed sibling under the host, `clip-path: shape()` fill with `filter: drop-shadow(...)` stacked to match today's three shadows, then an `evenodd` clip of frame minus shape. Never a `filter` on an ancestor of glass (it would become the backdrop root).

- [ ] **Step 1: Write failing test:** audit rule that `clip-path` and `box-shadow`/`--liquid-shadow` do not appear on one element (add to `design-audit.mjs`; extends `11-mistakes-checklist.md`).
- [ ] **Step 2: Run** the audit. Expected: offenders listed.
- [ ] **Step 3: Implement** the shadow layer for each floating component; confirm the glass still refracts (backdrop root not changed).
- [ ] **Step 4: Run** `npm run audit:design`, then view dock, modal and a menu over a dark and a light backdrop. Expected: shadows visible outside the shape, none showing through translucent glass.
- [ ] **Step 5: Commit** `feat(design): shadow layers for floating surfaces`.

### Task 6: Hand-drawn clips and the dock morph

**Files:**
- Modify: `src/design/primitives/carousel.tsx:188-221` (`clipPathFor`), the dock surface `inset(0 round …)` (`grep -rn "round" src/design/dock`)
- Test: `tests/design.test.ts`

**Interfaces:**
- Consumes: `cornerPath(w, h, r, xi?)` from Task 1.

- [ ] **Step 1: Write failing test:** `clipPathFor`'s output (export it for the test if private) contains the same corner segments as `cornerPath`, and the dock clip string no longer contains `round`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Replace** both with `path()` from `cornerPath`. Measure the dock morph in Chrome and Safari; if frames drop, keep `border-radius` on the morphing layer and restore the clip at rest.
- [ ] **Step 4: Run** the test; verify the morph by eye. Expected: PASS, no visible jank.
- [ ] **Step 5: Commit** `feat(design): continuous corners in carousel and dock clips`.

### Task 7: Liquid-glass lib smoothing

**Files (lib repo `/Users/omerdlw/Documents/Projects/@omerdlw:liquid-glass`):**
- Create: `src/refraction/corner.ts` (copy of the curve and `cornerDistance` from Guffin's `corner.ts`)
- Modify: `src/refraction/maps.ts:93` (`prober(width, height, radius, smoothing?)`), `src/refraction/maps.worker.ts`, `src/refraction/engine.ts:69` (`shapeKey` includes `ξ`) and `src/options.ts` (new `smoothing?: number` option, default `0` so existing behaviour is unchanged)
- Modify (Guffin): `src/design/liquid-glass.theme.ts` passes `SMOOTHING`; `tests/design.test.ts`

**Interfaces:**
- Produces: `prober` returns the same `Probe` shape; with `smoothing > 0` the distance and normal come from the smoothed outline (dense polyline per shape key, nearest segment per pixel).

- [ ] **Step 1: Write failing Guffin test:** import the built lib's prober (or its `corner` module from `node_modules`) and compare `distance` and `normal` against `cornerDistance` on a grid of sample points for three radii; tolerance 1e-6.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** in the lib; build with Guffin's `node_modules/.bin/tsc -p tsconfig.json` and `esbuild src/refraction/maps.worker.ts --bundle --format=esm --target=es2022 --outfile=dist/refraction/maps.worker.js` (see memory `liquid-glass-lib-source`), then copy changed `dist` files into `web/node_modules/@omerdlw/liquid-glass/dist`.
- [ ] **Step 4: Run** the test; check the dock lens edge in the browser. Expected: PASS; refraction bends with the corner.
- [ ] **Step 5: Commit** in both repos: `feat: smoothed corner probe` (lib), `feat(design): glass follows continuous corners` (Guffin).

### Task 8: Sweep of call sites

**Files:**
- Modify: components flagged by Task 3 (small boxes, both-pseudo elements), all `rounded-[inherit]` users (9 files)

- [ ] **Step 1: Write failing test:** the sweep script exits non-zero while any listed box is `< 2p` or an element lacks a child layer.
- [ ] **Step 2: Run** `node scripts/corner-sweep.mjs`. Expected: non-zero.
- [ ] **Step 3: Fix** each offender (smaller token or `rounded-full`; child layer); confirm `rounded-[inherit]` children inherit radius and clip.
- [ ] **Step 4: Run** the sweep. Expected: exit 0.
- [ ] **Step 5: Commit** `refactor(design): resolve small-box and layered corners`.

### Task 9: Docs and final audit

**Files:**
- Modify: `docs/design/05-shape.md` (§5.1 rewritten: curve, `ξ`, table with `p` column, edge rules), `docs/design/09-glass.md` (lens follows the curve), `docs/design/11-mistakes-checklist.md` (inset box-shadow rings; `clip-path` + outer shadow on one element), `docs/design/manifest.json` if `docs-check` requires it

- [ ] **Step 1: Run** `npm run audit:design`. Expected: `docs-check` failures for the new tokens or stale table.
- [ ] **Step 2: Write the docs** as listed.
- [ ] **Step 3: Run** `npm run audit:design` and `npm test`. Expected: all pass.
- [ ] **Step 4: Commit** `docs(design): continuous corners`.

---

## Self-review notes

- Spec coverage: curve (T1), generation and utilities (T2), scale and nested (T3), edge rules 1–6 (T2, T4, T5, T6), glass (T7), motion (T6), tests and docs (T1–T3, T9), builder choices (ξ, exceptions, `rounded-mark`) in T2/T3/T8.
- The working tree has many uncommitted changes from other work; each commit must `git add` only the files named in its task.

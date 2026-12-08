# Continuous corners (design)

## Intent
Every rounded corner in Guffin becomes a continuous-curvature corner in the
Apple sense (iOS "continuous corners", Figma "corner smoothing"): curvature
ramps up from zero along the straight edge, peaks in a short circular arc, and
ramps back down. No curvature step where edge meets arc, so corners read as
soft and machined rather than drawn with a compass. It must be real geometry,
derived from one formula, and every layer that draws an edge (fill, rim, ring,
shadow, glass refraction) must follow the same curve.

## Goals
- One corner model for the whole product: a radius token plus a smoothing
  amount, written once in TypeScript and generated into CSS.
- Works in Safari 18.4+, Chrome/Edge 135+, Firefox 148+ (CSS `shape()`).
  Older browsers keep today's circular `border-radius` corners.
- Liquid glass refraction and rim light follow the smoothed corner.
- The radius scale stays on its pitches; perceived corner size stays as today.
- Tests hold the TS geometry, the generated CSS and the docs in step, like
  `deal.css` and the radius table today.

## Non-goals
- CSS `corner-shape: superellipse()`: a pure superellipse is not Apple's curve
  and is Chromium only.
- Per-size smoothing (rounder small corners). One smoothing for the system.
- Changing pills: `rounded-full` stays a true semicircle (Apple's capsules are).

## Anti-goals
- A corner whose fill is smoothed but whose rim, ring, focus or shadow still
  follows the old circle. A mismatch at the corner is worse than no change.
- Measuring elements in JS to draw corners. Corners must be pure CSS.

## Approaches
- A) `corner-shape: superellipse(k)` + shared math module. Cheap, rings and
  shadows native, but a superellipse is not Apple's curve and Safari/Firefox
  show circles.
- B) Corner smoothing via generated `clip-path: shape()` (**chosen** by the
  user). The true Apple/Figma curve, cross-browser. Costs: `clip-path` clips
  anything drawn outside or on the edge, so rims, rings, inset bevels and
  outer shadows must be redrawn on the same curve.
- C) Per-element SVG masks or a paint worklet. Same edge problems as B, plus
  JS measuring or Chromium-only. Rejected.

## The curve
Figma's smoothed-corner layout (Figma, "Desperately seeking squircles") for
where the corner starts and where its arc sits, with the Bézier handles solved
for true curvature continuity. Per corner, given radius `r` and smoothing `ξ`:

```
p      = (1 + ξ) · r                 how far the corner reaches along an edge
θ      = 90° · (1 − ξ)               the circular arc's sweep (radius r)
β      = 45° · ξ                     tangent angle where the cubic meets the arc
J      = the arc's end point          arc centred on the diagonal, as in Figma
L      = J.y / sin β                 so the second handle lies on the edge
P2     = J − L · (cos β, sin β)       on the edge line
P1     = P2 − (k, 0),  k = 3L² / (2 r sin β)
P0     = (corner − p) on the edge
```

Why not Figma's handles as published: they keep curvature 0 at `P0` but hit
the arc at κ ≈ 1.47/r against the arc's 1/r (measured for ξ = 0.6), so the
curve is only G1 at that joint: the same kind of curvature step a circle has
at the edge, moved inward. With `P0, P1, P2` collinear (κ = 0 where the edge
ends) and `k` solved from the end-curvature of a cubic,
`κ(1) = (2/3) · k · sin β / L²` = `1/r`, the corner is **G2 at every joint**:
κ ramps 0 → 1/r along the cubic, holds on the arc, ramps back to 0. (G3 would
need quintics; CSS `shape()` draws only up to cubics.) Constraint:
`0 ≤ P2.x − k − P0.x` (the handle stays inside the lead-in); the generator
asserts it for the chosen ξ.

- `ξ = 0.528`, so the corner starts `1.528 · r` back from the vertex: the
  lead-in measured on iOS's `.continuous` corners (Figma's 60% gives 1.6).
  Builder may tune by eye between 0.5 and 0.6; one value system-wide.
- Every offset is a fixed px for a token, so a corner is
  `calc(100% − Npx)` in `shape()` and needs no JS.
- When a box is shorter than `2p`, the corner has no room for its lead-in. CSS
  cannot see the box, so the shape assumes every box is at least `2p` on each
  side. The sweep finds any box smaller than that (e.g. `rounded-card` on a
  32px control) and gives it a smaller token or `rounded-full`.

## Scale
The arc keeps radius `r` and sits where the circle's did, so the corner's depth
on the diagonal is exactly today's (`r · (√2 − 1)` from the vertex; checked
numerically). Smoothing only spends the straight edge. So **token values stay
as they are**, like iOS keeps the `cornerRadius` number. The pitch table in
`05-shape.md` gains a `p` column. `nested(outer, pad)`
stays `outer − pad` on `r`. The true parallel curve of a smoothed corner is
only close to a smoothed corner with `r − pad`, so a test checks the gap stays
under 0.5px for every nested pair in use; if a pair fails, `nested` solves for
the inner `r` that fits best instead.

## Where it lives
- `src/design/tokens/corner.ts`: the curve (segments for a token and `ξ`),
  point/normal sampling, signed distance to the shape, the diagonal-depth
  match, `nested`. Pure, no DOM.
- Generator (beside `dealCss()`): writes `src/design/styles/tokens/corner.css`
  with, per token and per side variant (`t`, `b`, `l`, `r`, single corners as
  used today):
  - `--corner-<token>`: the `shape()` of the outline,
  - `--corner-<token>-ring`: an `evenodd` `shape()` of the band between the
    outline and the outline inset by `--ring-w` (for rims and rings),
  - the `rounded-<token>` utility: keeps `border-radius: <r>` (fallback and
    what liquid-glass reads) and adds
    `@supports (clip-path: shape(from 0 0, line to 0 0)) { clip-path: var(--corner-<token>) }`.
- `rounded-[inherit]` children inherit both radius and clip (a
  `--corner` custom property carries the current shape).

## Edges that follow the curve
`clip-path` clips the element and its pseudo-elements, so:

1. **Fill and backdrop.** Clipped by the shape directly; `backdrop-filter`
   respects `clip-path`.
2. **Rim (`.liquid::after`, `.rim`).** Today a padding + mask-xor band on the
   circle. Becomes a full-size `::after` clipped to `--corner-<token>-ring`
   with the conic gradient as background. Works inside the clip.
3. **Rings (`ring-1 ring-inset ring-edge*`, ~50 uses) and inset bevels
   (`--glass-control-bevel`, `-lit-bevel`, `-focus`).** Inset box-shadows
   follow the circle and would wander at the corner. Replaced by a ring
   utility that draws on a pseudo-element clipped to the ring shape; bevels
   become a gradient on the same band. Elements that already use both
   pseudo-elements are listed by the sweep and get a child layer instead.
4. **Outer shadows (`.liquid` `--liquid-shadow`, `lift`,
   `--glass-control-lift`).** Clipped away by `clip-path` on the host. Floating
   layers get a shadow layer *beside* the glass, not around it (a `filter` on an
   ancestor would become the backdrop root and kill the glass): a sibling
   absolutely placed under the host, filled with the shape,
   `filter: drop-shadow(...)` stacked to match today's three shadows, then
   clipped with `evenodd` (frame minus the shape) so nothing darkens behind
   translucent glass. Cards, tiles, pictures and marks never lift, so this is
   limited to the dock, modal, menus, select, tooltip, toasts and glass controls.
5. **Focus.** Outlines are off already (`base.css`); focus is a ring, so (3).
6. **Hand-drawn clips.** The carousel's `clipPathFor` and the dock surface's
   `inset(0 round …)` use the curve from `corner.ts` (`path()` built from the
   same segments).

## Liquid glass
`@omerdlw/liquid-glass` `prober()` is the signed distance and normal of a
circular rounded rect. It gains a smoothing option: distance and normal to the
smoothed outline, computed in the worker from the same segments (sample the
corner into a dense polyline once per shape key, nearest segment per pixel;
normals from the curve, so refraction and edge light bend along the true
curvature). `shapeKey` includes `ξ`. The geometry is shared with Guffin by
copying `corner.ts`'s curve into the lib (the lib has no dependency on Guffin);
a Guffin test compares both on sample points. Build and copy per the lib's
usual workaround.

## Motion
Animated size changes (the dock morph, modal rise) re-evaluate `shape()` each
frame. Builder measures the dock morph in Chrome and Safari; if it drops
frames, the morphing layer keeps `border-radius` during the morph and the clip
returns at rest.

## Tests and docs
- `tests/design.test.ts`: curve math (position, tangent and curvature
  continuous at every joint: κ = 0 at the edge, κ = 1/r at the arc; handle
  inside the lead-in; diagonal depth equals the circle's; nested error), generated `corner.css` matches the generator (like `deal.css`),
  the lib's probe matches `corner.ts`.
- `docs/design/05-shape.md` §5.1 rewritten: the curve, `ξ`, the table with
  smoothed values, the edge rules above. `09-glass.md`: the lens follows the
  curve. `11-mistakes-checklist.md`: inset box-shadow rings and
  `clip-path` + outer shadow on one element are mistakes.
- `npm run audit:design` passes.

## Left to the builder
- `ξ` within 0.5–0.6 by eye; exact shadow-layer markup per floating component;
  which components need a child layer because both pseudo-elements are taken;
  the small-box exceptions list; whether `rounded-mark` (3px) is worth
  smoothing (likely generate it anyway, it costs nothing).

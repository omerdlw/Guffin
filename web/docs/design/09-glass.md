# 9. Liquid glass

One material for everything that floats: the dock, modals, menus, tooltips,
toasts, carousel arrows and controls laid over a picture. A related, lighter
material covers controls lying on the page.

**Source of truth:**

| File                                | What                                                       |
| ----------------------------------- | ---------------------------------------------------------- |
| `src/design/styles/liquid.css`      | The classes: material, frost, lens, clear, control         |
| `src/design/glass/` (`GlassEngine`) | The engine: materials, maps, per-surface filters           |
| `src/design/styles/themes.css`      | `--liquid-*` and `--glass-control-*` values                |
| `src/design/glass/liquid-touch.ts`  | Swell and press for `.liquid-touch` controls (section 7.1) |
| `src/design/glass/spring.ts`        | Springs for thumbs that turn to glass (switch, segmented)  |

`GlassEngine` and `LiquidTouch` are mounted once in `src/app/providers.tsx`.

## 9.1 The classes

Combine a material class with what it does to the scene behind it.

| Class                  | Effect                                                                                                                                                                  |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `liquid`               | The material: `--liquid-tint` fill, the layer shadow and the lit rim (9.8)                                                                                              |
| `liquid-flat`          | No shadow: a control on a page or picture, or a card inside another layer                                                                                               |
| `liquid-frost`         | Backdrop: `--liquid-frost` (blur, saturate, tone) in every browser                                                                                                      |
| `liquid-lens`          | Backdrop: refraction at the bezel, then frost, then edge light, as one SVG filter (Chromium); elsewhere the frost                                                       |
| `liquid-clear`         | The lens without frost or `--liquid-lens-tone` (the ink under it stays ink); nothing at all outside Chromium (a drop of water: the cursor, a segmented or switch thumb) |
| `liquid-prism`         | On clear glass over a picture: the colour channels split at the rim                                                                                                     |
| `liquid-fluid`         | No per-size maps; keeps the gradient rim (a surface that morphs every frame)                                                                                            |
| `liquid-control`       | The page-control material (section 9.4)                                                                                                                                 |
| `liquid-control-clear` | The page-control material with no tint until touched (`outline` buttons)                                                                                                |

Variables a surface may set: `--liquid-bezel` (rim width, px), `--liquid-bend`
(× the full lens strength), `--liquid-drop` (its own shadow; `liquid-flat` sets
it to none).

A component that takes the material drops its `bg-*`, `ring-*` and `backdrop-*`
classes: a ring utility would replace the material's box-shadow.

## 9.2 The named layers

The layers cut from this material (`SHELL`, `FLOAT`, `TIP`,
`TONE.glass`, `TONE.arrows`) and the fills that stand beside them are listed
once, in section 8.2.

The dock's cards are `liquid liquid-flat liquid-lens`, and a top-placed card
gets its shadow back (`--liquid-drop: var(--liquid-shadow)`).

## 9.3 Tokens

| Token                      | Value                                                                                      |
| -------------------------- | ------------------------------------------------------------------------------------------ |
| `--liquid-stain`           | 0                                                                                          |
| `--liquid-tint` / `-hover` | page (L − 0.03) 44% / page 36% with page-ink 8%                                            |
| `--liquid-tint-dock`       | `--page` 56%, the same open or closed                                                      |
| `--liquid-tint-deep`       | `--page` 80%: clear glass that must stay legible over any poster (the library tile drawer) |
| `--liquid-tint-lit`        | page-vibrant (L 0.24, C × 0.7) 55% over `--liquid-tint`, by presence                       |
| `--liquid-tint-vivid`      | page-vibrant (L 0.42) 85% over `--liquid-tint`, by presence                                |
| `--liquid-shadow`          | black 30% `0 1px 2px`, 50% `0 6px 16px -6px`, 70% `0 24px 56px -20px`                      |
| `--liquid-frost`           | `blur(12px) saturate(1.6) brightness(0.85)`                                                |
| `--liquid-lens-tone`       | `saturate(1.35) contrast(0.96) brightness(0.6)`                                            |
| `--liquid-well` / `-hover` | `--well-lit` 8% / 12% (16% active): white with glow ≤ 38.2% folded in                      |
| `--liquid-well-edge`       | glow 14% / 20% hover / 32% focus over page-ink 8 / 12 / 18%, by presence                   |
| `--liquid-well-shadow`     | `inset 0 1px 0` white 5%                                                                   |

Under `prefers-reduced-transparency: reduce`, `.liquid` is `--plate` (solid).

## 9.4 Controls on the page

Buttons (`neutral`, `outline`), a select's trigger, an `Input` and a segmented
track lying on the page are `liquid-control`: there is nothing behind them to
bend, so no lens and no frost; a light glass, the lit rim (9.8) and a soft lift.

| Token                                        | Value                              |
| -------------------------------------------- | ---------------------------------- |
| `--glass-control` / `-hover` / `-active`     | page-ink 6 / 10 / 14%              |
| `--glass-control-bevel`                      | `inset 0 1px 0` white 5%           |
| `--glass-control-lift`                       | `0 1px 2px` black 20%              |
| `--glass-control-focus`                      | inset 1px `--edge-focus`           |
| `--glass-control-lit` / `-hover` / `-active` | page-ink 10 / 15 / 20%             |
| `--glass-control-lit-bevel`                  | `inset 0 1px 0` white 10%, no lift |

| Tone / part                                                | Material                                                                                  |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `neutral` button, select trigger, `Input`, segmented track | Glass (`liquid-control`)                                                                  |
| `outline` button                                           | Clear (`liquid-control-clear`): bevel and lift, tint on touch                             |
| `lit` button (a film hero's actions, over the picture)     | Lit glass (`liquid-control-lit`): a step brighter, full ink, lit top edge, no drop shadow |
| `ghost`, `primary`, `chosen`, `danger`, `armed`            | Their own fill; touch only                                                                |
| `glass` (over a picture)                                   | The full lens                                                                             |

A component takes the material from its intent; the call site adds nothing
(`src/features/home/components/reel.tsx`, over the hero picture):

```tsx
import { Button, Icon } from "@/ui";

<Button href={diaryHref} intent="glass" shape="pill" size="lg">
  <Icon icon="solar:notebook-bold" size={16} />
  Your diary
</Button>;
// On the page, a neutral button is liquid-control by itself.
<Button intent="neutral">Show all</Button>;
```

The rule is unlayered and scoped
`.liquid-control:not(:where(.dock-root, .liquid, [role="dialog"]) *)`: on the
page it replaces the tone's fill and ring; inside a layer the tone's fill stays.
**Never glass on glass**: inside the dock a control is a `WELL`
(`bg-(--liquid-well)`) with `WELL_HOVER`.

## 9.5 The glass engine (`src/design/glass/`)

| File           | What                                                                                                            |
| -------------- | --------------------------------------------------------------------------------------------------------------- |
| `materials.ts` | The kinds of glass as data: `shell`, `float`, `tip`, `clear`, `prism`                                           |
| `maps.ts`      | The rim's pull (a sphere's cap), Abbe dispersion; draws the bend and the edge light for a corner radius + bezel |
| `png.ts`       | Encodes the maps as PNG without a canvas; deflates them for storage                                             |
| `engine.tsx`   | Fits every `.liquid` with its maps, builds its SVG filter, moves its light                                      |

A surface's glass is its `data-glass`, else read from its classes:
`liquid-prism` → prism, `liquid-clear` → clear, `liquid-lens liquid-tip` → tip,
`liquid-lens liquid-flat` → float, `liquid-lens` → shell. A plain `liquid` gets
no lens.

The numbers follow iOS 26.5's glass (reverse-engineered in
`robinwongm/liquid-glass`, `platform/ios26_5.ts`): the regular recipe for
surfaces, the lens variant for thumbs and drops.

| Material    | ior / Abbe | Rim (share of short side, px)       | Pull (× rim) | Frost σ (48→160px) | For                                     |
| ----------- | ---------- | ----------------------------------- | ------------ | ------------------ | --------------------------------------- |
| `shell`     | 1.52 / 28  | 0.25, 4–20                          | 3            | 1.5 → 3            | Modal, menu, select, toast              |
| `float`     | 1.52 / 28  | 0.25, 4–20; past 80px +0.2/px to 40 | 3            | 1.25 → 2.5         | Dock, controls on a picture             |
| `tip`       | 1.52 / 28  | 0.25, 4–20                          | 3            | 0                  | Tooltips                                |
| `unfrosted` | 1.52 / 28  | 0.25, 4–20                          | 3            | 0                  | A shell that bends without frost (cast) |
| `clear`     | 1.52 / —   | 0.18, 4–20                          | 2.8          | 0                  | Thumbs, the cursor's drop               |
| `prism`     | 1.52 / 14  | 0.18, 4–20                          | 2.8          | 0                  | Clear glass over a picture              |

- **Rim**: narrow and strong, as iOS's. The outline shows the scene a few rims
  further in (`reach`), falling off as a sphere's cap (`1 − √(1 − (1 − t)²)`):
  steep at the outline, flat a rim's width in. The rim moves in 2px steps (a
  resizing card reuses its maps); the pull is the filter's `scale`, so one map
  serves every material.
- **Bend** (`liquid-lens`, Chromium only): each colour channel through its own
  index from the Abbe number (the pull grows with n − 1). Then the frost (σ
  grows with the surface, set in place as it resizes), then the **edge light**:
  the scene caught in the bezel, saturated and brightened.
- **Levels, not blur**: legibility comes from `--liquid-lens-tone` pressing the
  scene's range (iOS's face colour matrix), so the frost stays light.
- **Edge light is directional**: a key light from the top left and a fill from
  the bottom right (iOS's −45° / 135°, ±90° spread), in the scene's own colours.
  Straight sides glow, the top-left and bottom-right corners most, the other two
  go dark.
- **The rim is lit, never a wire.** No even white hairline all round and no
  top-only line: the rim follows the two lights (9.8).
- `--liquid-bend` overrides are × the full pull: the segmented thumb takes 0.08,
  the switch knob 0.18, the cursor's card lens 0.32 (with a 10px rim).

A dock shelf takes a 14px rim and is clipped to its bar
(`--spacing-dock-shelf`, components.css): the rest of it runs on under the
surface's card and showed through it. The engine refits a surface when its
`class`, `data-glass`, `data-shelf` or `data-placement` changes.

The maps depend only on corner radius and bezel, are drawn once for a small
square and laid out as nine slices, so a resizing surface keeps them exact.

The engine's cost rules (measured; keep them when changing it):

- **Read in the ResizeObserver, never mid-task.** Every fit reads in one pass
  (one `getComputedStyle` per surface), then writes. A mutation or a hydration
  retry does not fit on the spot: it observes the surface anew, and the
  ResizeObserver reports it in the same frame, after layout and before paint,
  where the read is free.
- **Wait for hydration, unless the glass is a script's.** Server markup is
  fitted only once React owns it; glass a script builds after hydration (the
  tip, the compact dock's press lens) carries `data-glass-live` and is fitted at once.
- **Maps are pixels, not canvases.** `maps.ts` writes RGBA arrays and `png.ts`
  encodes them (stored deflate): byte-for-byte the pixels the canvas made, ~3.6×
  faster, no GPU readback.
- **Maps outlive the page.** Drawn maps go to `localStorage`
  (`guffin:glass-maps`, deflated in idle time, ≤ 64 keys) under a version hashed
  from the drawing code and one probe map: a reload or a new tab fits every lens
  without drawing. Change the drawing and the version changes by itself.

Measured facts the engine relies on:

- Chromium runs SVG filters in `backdrop-filter` at device resolution;
  `feDisplacementMap` samples nearest-neighbour, so bent content is blurred
  after. Maps are drawn at device density; masks are supersampled.
- A blur after displacement treats the outside of the filter region as
  transparent, so the region is grown by 3σ past the edge.
- Changing an SVG filter's attributes re-renders it: lenses are moved per frame
  (nine-slice), never redrawn.

## 9.6 Thumbs that turn to glass

The segmented control's indicator and the switch's knob are solid at rest.
Pressed, dragged, or crossing to a new choice, they swell into clear liquid
glass that bends what lies under them, and settle solid again (section 7.1).

- **One element** with `liquid liquid-lens` is the glass; the solid fill under
  it may scale, the glass never does.
- **The glass is sized, not scaled** (`swellBox`): its width and height follow
  the swell, so its lens is always laid out for the box it bends.
- **The glass shows** through `showGlass`: hidden at rest, its opacity at
  1.6× the glass amount and its depth (`glassDepth`) growing with it. The
  switch, segmented control, select and the dock's compact lens all use it,
  and all read reduced motion through `reducedMotion()`.
- **Solid → glass** is an inline
  `color-mix(var(--rest) X%, var(--liquid-tint))`.
- **The springs** run on one frame loop in `glass/spring.ts` (`drive`), moved by
  their exact solution (`oscillate`), and the loop stops when everything rests.
  A per-trip latch keeps the spring's overshoot from turning the thumb back to
  glass. Their feels come from `glass/feel.ts` (section 9.9).

## 9.7 Rules

- Reuse the material. Do not build another refraction, mask or lens system for a
  control.
- Never blur, fade or scale an ancestor of glass: the frost is cut off from the
  page behind, then pops back. The dock never fades its stack.
- Spring-driven per-frame styles must not sit under a choreography `follow`
  transition (`[data-pill]`, `.choreo-segmented`): the transition lags the
  spring.
- A surface opening is a new card and the old one becomes a ghost; any delay in
  hiding the ghost shows two panes of glass overlapping.
- Check glass on a quiet page and over a bright picture: a quiet page hides rim
  differences, a bright picture shows them.

## 9.8 Light

One light rig for every glass edge: a **key** up and to the left, a weaker
**fill** back from the lower right (Apple's −45° / 135°). Each stretch of edge
is lit by where it faces; the edges between fall to a shade.

`.liquid`, a `liquid-control` on the page and `.rim` (the `chosen` tone) draw it
in `::after`: a `--rim-width` ring cut from a conic laid round the shape
(`liquid.css`). A field is no exception: `<Input>` and `<Textarea>` draw their
glass on a `<label>` shell round a bare `<input>`, so the rim is the same.

| Token                 | Value                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------- |
| `--rim-width`         | 1px (the reticle 1.5px)                                                                           |
| `--rim-key`           | white φ⁻⁴, 14.6% (the reticle φ⁻¹ 61.8% in the page's vibrant tone; `chosen` tinted by the grade) |
| `--rim-fill`          | white φ⁻⁵, 9% (the reticle φ⁻² 38.2%, page-tinted)                                                |
| `--rim-shade`         | white φ⁻⁷, 3.4% (the reticle φ⁻³ 23.6%, page-tinted)                                              |
| `--reticle-pane`      | white φ⁻⁶, 5.6%: the fill of the cursor's wrapping glass                                          |
| `--reticle-pane-edge` | 0.5px black 30%: its contour on bright pictures                                                   |

The white rim is a series (`RIM`, `src/design/foundations/colour.ts`): the fill
falls a golden section under the key, the shade two more. Where a picture tints
a rim (`--rim-grade-*`, `--rim-chosen-*`) its light is `--glow`, the page's
own hue, folded in at 61.8% of φ × `--ambient-presence` (`--lit-share`). `tests/design.test.ts` holds `themes.css` to both.

In Chromium the lens adds its own edge light in the scene's colours, from the
same two directions. Never light an edge from one side only, and never give
`::after` to an element that takes the rim.

## 9.9 Glass feel (`src/design/glass/feel.ts`)

How every glass control moves: one vocabulary, read by `liquid-touch.ts`,
the segmented control, the switch and the select. No control keeps its own
spring. The numbers start from bilalgursen/liquid-glass and Glass-HQ/liquid-glass
(both MIT); each spring is the nearest `tone(q, n)` point (section 6).

| Feel       | Spring        | Use                                                         |
| ---------- | ------------- | ----------------------------------------------------------- |
| `press`    | `tone(8, 9)`  | A press growing and letting go, a trace of give             |
| `hover`    | `tone(8)`     | Hover swell, both axes together, no wobble                  |
| `slide`    | `tone(7, 7)`  | A thumb travelling to a new choice                          |
| `drag`     | `tone(15)`    | A thumb under the finger                                    |
| `glassOn`  | `tone(11, 8)` | Solid → glass                                               |
| `glassOff` | `tone(7, 13)` | Glass → solid                                               |
| `jelly`    | `tone(7, 4)`  | A thumb's stretch along its speed                           |
| `open`     | `tone(7, 9)`  | A surface growing out of its control, landing a little past |
| `close`    | `tone(9, 13)` | A surface going back into its control, calmer               |

| Size            | Value | Use                                                  |
| --------------- | ----- | ---------------------------------------------------- |
| `HOVER_GROW_PX` | 1     | Hover swell, each side, any size (fine pointer only) |
| `PRESS_GROW_PX` | 2     | Press swell under a cursor, each side, any size      |
| `LENS_SCALE`    | 1.55  | The switch knob's lens while it crosses              |

The swell is a fixed growth, not a ratio, so an icon button and a wide field
answer alike. Nothing follows the pointer: a control does not lean towards it.
A field (`liquid-field`: a text shell, a select's trigger) swells and lights
like any glass but never gives towards a drag, so selecting text does not
stretch it.

**Content hand-off** (`HANDOFF`, in open progress 0..1): when glass changes
shape, the control's own content blurs out over 0.02–0.3 (to 3px), the
surface's content blurs in over 0.4–0.9 (from 6px), row by row
(`ROW_DELAY`, the last of `staggerMost` 8 rows still lands by 1). In a list,
`handoffRow` counts from the first visible row; rows outside those nine wait
hidden, unblurred, and land in one step. Closing plays content first (the
options leave on a quick spring), and the glass starts back once they are
half gone. Blur is always on content, never on the glass or its ancestors.
Under reduced motion: no blur, no stagger.

The hover swell belongs to the glass alone: no stage scales `.choreo-button`
on hover (`tests/motion.test.ts`). The dock and the modal are no
exception: their controls swell, press and glow like the page's.

**Glass stays inside its room.** No container is loosened for the swell.
`liquid-touch` reads a control's clipping ancestors once per touch
(`overflow` other than visible, `contain: paint`, plus an `overflow: clip`
ancestor's `overflow-clip-margin`) and fits the swell and give into the box
they leave: with room on one side only, the control is pushed off the edge
and grows into the free side; with none, the swell on that axis is held back.
A control already cut (half out of a rail) is left alone. Never fix a cut
swell by changing a container's overflow.

**Motion tint**: moving glass thickens, still glass clears. `motionTint`
maps speed to 0–0.3 and `tintFor` writes it as the element's own
`background-color` (`--liquid-tint` mixed toward `--plate`); "" hands the
fill back to the class. The filter is never rebuilt for it.

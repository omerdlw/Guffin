# 9. Liquid glass

One material for everything that floats: the dock, modals, menus, tooltips,
toasts, carousel arrows and controls laid over a picture.

**Source of truth:**

| File                                                 | What                                                                                              |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `src/design/styles/liquid.css`                       | The classes `glass`, `glass-sheer`, `glass-lens`, `glass-control`, and the rim                    |
| `src/design/liquid-glass.theme.ts`, `GlassEngine`    | The engine: materials, maps, per-surface filters                                                  |
| `src/design/styles/themes/`                          | The `--glass-*` values                                                                            |
| `src/design/liquid-glass.theme.ts` (`TOUCH`, `FEEL`) | Swell and press for `.liquid-touch` controls (section 7.1); springs for thumbs that turn to glass |

`GlassEngine` and `LiquidTouch` are mounted once in `src/app/providers.tsx`.

## 9.1 The classes

A surface takes exactly one of the four glass classes (three materials and
`glass-control`, which has none). Each is complete: the
tint, the shadow, the lit rim (9.8) and what it does to the scene behind it.

| Class           | Material  | Backdrop                                                           | For                                                    |
| --------------- | --------- | ------------------------------------------------------------------ | ------------------------------------------------------ |
| `glass`         | `regular` | The lens (Chromium); elsewhere the frost                           | Menus, modals, toasts, controls on a picture           |
| `glass-sheer`   | `sheer`   | The lens without frost (Chromium); elsewhere the frost             | The dock, tooltips                                     |
| `glass-lens`    | `lens`    | Clear refraction (Chromium); nothing elsewhere: a drop of water    | Thumbs, carousel arrows, the cursor, captions on cards |
| `glass-control` | none      | None: `fill` from its tone, and the rim in place of the ring (9.4) | Controls lying on the page                             |

`data-glass="regular"` overrides the material (the account tooltip card, whose
class is the sheer tip). `data-glass-skip` keeps the engine off a surface that
morphs every frame. `data-glass-text` marks a surface that sets its own tint
under text, so that a visitor's setting turns it solid (9.3).

A component that takes the material drops its `bg-*`, `ring-*` and `backdrop-*`
classes: a ring utility would replace the material's box-shadow.

## 9.2 The named layers

The layers cut from this material (`SHELL`, `FLOAT`, `TIP`,
`TONE.glass`, `TONE.arrows`) and the fills that stand beside them are listed
once, in section 8.2.

The dock's cards are `glass-sheer`, flat unless placed at the top, with
`--glass-bend: 1.25`.

## 9.3 Tokens

Twelve variables, and no others. What the engine and the touch system write at
runtime is private and prefixed `--_glass-`.

| Token                | Value                                                                      |
| -------------------- | -------------------------------------------------------------------------- |
| `--glass-tint`       | surface (L − 0.03) 60%                                                     |
| `--glass-tint-hover` | surface 52% with near-white 8%                                             |
| `--glass-light`      | white with the page's glow ≤ 30% folded in: rims, edge light, wells, glow  |
| `--glass-rim`        | 1: the rim's strength (chosen 2.2, the cursor reticle 4.236)               |
| `--glass-rim-width`  | 1px (the reticle 1.5px)                                                    |
| `--glass-shadow`     | black 30% `0 1px 2px`, 50% `0 6px 16px -6px`, 70% `0 24px 56px -20px`      |
| `--glass-frost`      | `blur(18px) saturate(1.9) brightness(0.5)`                                 |
| `--glass-tone`       | `saturate(1.6) contrast(1.02) brightness(0.5)`                             |
| `--glass-bend`       | unset: the material's own pull. A surface may set × the full lens strength |
| `--glass-bezel`      | unset: the material's own rim width in px. A surface may set it            |
| `--glass-glow`       | `--glass-light` 16%: the glow under a finger                               |
| `--glass-glow-wash`  | `--glass-light` 5%                                                         |

A surface with its own tint writes `--glass-tint` where it is used: the chosen
thumb and the hero's social proof (the accent, by the page's presence), the
library drawer (`surface` 80%), the account card (`styles/tip.css`), a review's
poster colour (`POSTER_TINT`). A flat surface writes
`--glass-shadow: 0 0 transparent`.

Under `prefers-reduced-transparency: reduce` and under `prefers-contrast: more`
`--glass-tint` and `-hover` become `--color-surface-overlay` where the page
declares them, so glass that sets its own tint keeps it: clear glass stays clear
over what it covers. A surface that sets its own tint under text carries
`data-glass-text` (the account card is named in the same rule) and turns solid
too. Under more contrast the colour contexts of section 3.1 also take their
more-contrast column.

The tint, the frost and the lens tone are the glass the text contrast was
solved on (`GLASS_TINT` 60%, `GLASS_TONE` 0.5 in `tokens/colour.ts`): every
content rank passes over pure white on the glass, and on a filled row inside it.

## 9.4 Controls on the page

Buttons (`neutral`), a select's trigger, an `Input` and a segmented track are
`glass-control`: there is nothing behind them to bend, so no lens and no frost.
They are their tone's `fill` with the lit rim (9.8) in place of its ring, and
have no values of their own.

| State                               | Draws                                                   |
| ----------------------------------- | ------------------------------------------------------- |
| Resting, hovered                    | the tone's `fill` / `fill-hover`                        |
| Pressed (a button or link)          | `fill-pressed`                                          |
| `aria-expanded`, or a focused field | `fill-hover` with an inset 1px `--color-border-control` |

A component takes the material from its intent; the call site adds nothing
(`src/discover/home/reel.tsx`, over the hero picture):

```tsx
import { Button } from "@/design/primitives/button";
import { Icon } from "@/design/primitives/icon";

<Button href={diaryHref} intent="glass" shape="pill" size="lg">
  <Icon icon="solar:notebook-bold" size={16} />
  Your diary
</Button>;
// On the page, a neutral button is glass-control by itself.
<Button intent="neutral">Show all</Button>;
```

Inside a layer a control keeps the same class: the layer's context values its
fill (6 / 10 / 14% of `--glass-light`). A film hero's actions sit in
`.on-media`. **Never glass on glass**: `glass-control` has no backdrop, and a
control inside the dock is a `WELL` (`bg-fill ring-border`) with `WELL_HOVER`.

## 9.5 The glass engine (`src/design/liquid-glass.theme.ts`)

| Where                                    | What                                                                                                              |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `liquid-glass.theme.ts` `MATERIALS`      | The kinds of glass as data: `regular`, `sheer`, `lens`                                                            |
| `liquid-glass.theme.ts` `GLASS`, `TOUCH` | Guffin's vocabulary for the engine: selectors, variable names, map store key, touch feel                          |
| `liquid-glass.theme.ts` feel, springs    | Hover and press scales, hand-off timing, motion tint, the springs of thumbs that turn to glass                    |
| `provider.tsx`                           | `GlassEngine`, `LiquidTouch`: mount `@omerdlw/liquid-glass` (maps, SVG filter, fitting, touch) with those options |

A surface's glass is its `data-glass`, else read from its class: `glass-lens`
→ `lens`, `glass-sheer` → `sheer`, `glass` → `regular`.

The numbers follow iOS 26.5's glass (reverse-engineered in
`robinwongm/liquid-glass`, `platform/ios26_5.ts`): the regular recipe for
surfaces, the lens variant for thumbs and drops.

| Material  | ior / Abbe | Rim (share of short side, px) | Reach (rims) | Frost σ (48→160px) | Edge gain / blur |
| --------- | ---------- | ----------------------------- | ------------ | ------------------ | ---------------- |
| `regular` | 1.5 / 30   | 0.3, 6–28                     | 1.6          | 2 → 4              | 1.6 / 1.5        |
| `sheer`   | 1.5 / 30   | 0.3, 6–28                     | 1.6          | 0                  | 1.6 / 1.5        |
| `lens`    | 1.5 / —    | 0.22, 5–24                    | 1.5          | 0                  | 1.35 / 0         |

- **Strength is the rim, not the pull.** The pull reaches `2 × reach × bend`
  rims (the filter's `scale` is that × the rim). Keep it at about 3–4: past
  that a 26px rim samples the scene 100px+ away and text in it shreds into
  streaks (tried 2026-12-08: reach 2.4, dock bend 1.8, an 8.6 ratio). To make
  the glass read stronger, widen the rim.

- **Rim**: narrow and strong, as iOS's. The outline shows the scene a few rims
  further in (`reach`). The pull's shape is refraction: a squircle height
  profile (power 4, thickness = rim) gives the surface's tilt, Snell's law at
  the material's ior gives the shift (`h · tan(θi − θt)`), normalised. While a
  surface resizes the pull (`scale`) follows every frame; new maps are drawn
  once it has settled (140ms). Maps are dithered across each edge.
- **Bend** (Chromium only): each colour channel through its own
  index from the Abbe number (the pull grows with n − 1). The frost (σ grows
  with the surface, set in place as it resizes) blurs the scene _before_ the
  bend, so the compressed rim is pre-filtered. **The rim frosts more**: after
  the bend a second blur (σ × 1.5, at most 6px) is laid in where the pull is
  (|shift| from the map), so the middle stays as clear as before and the rim
  turns icy, as iOS's; frosted glass also **absorbs** (`absorb` 0.1): the
  pull's magnitude stands for thickness, so the rim darkens as thicker glass
  does; then the **edge light**: the
  scene caught in the bezel, saturated and brightened.
- **Levels, not blur**: legibility comes from `--glass-tone` pressing the
  scene's range (iOS's face colour matrix), so the frost stays light.
- **Edge light is directional and Fresnel-weighted** (`--glass-light` 20%): a key light from the top
  left (−45°, 1.45) and a fill from the bottom right (0.8), lobe `cos²`, plus
  0.15 ambient, each × Schlick Fresnel at the rim's tilt above its flat-glass
  floor (from the same height profile), in the scene's own colours. The engine
  can add a soft `glare` wash inward from the lit edges; Guffin keeps it off
  (tried 2026-12-05: over a dark page it read as a grey haze, cheap). The top-left corner is brightest, then
  the bottom-right; the other two corners go nearly dark. A material may set its
  own `light` and `profile`.
- **The rim is lit, never a wire.** No even white hairline all round and no
  top-only line: the rim follows the two lights (9.8).
- `--glass-bend` overrides are × the full pull: the segmented thumb takes 0.08,
  the switch knob 0.18, the cursor's card lens 0.32 (with a 10px rim), a media
  card's hover lens (`.cine-lens`) 0.5 (with a 26px rim).

The engine refits a surface when its
`class`, `data-glass`, `data-glint` or `data-placement` changes. `[data-glass-lazy]`
glass (a card's lens) is fitted when its `[data-glass-wake]` host is first
touched; `data-glass-skip` is skipped.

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
- **Reach stays a number** (`reach` 1.6, the `clear` lens 1.5). The package can
  derive it from `ior` and `profile.thickness` (3.2 → 2 rims), but that
  squeezes the pull into a thin band: on a large surface (rim 40px) the top
  edge folds the picture over itself (seen 2026-12-08). Do not drop `reach`.
- **Light turns per surface** (`GLASS.light`): each surface is lit from a point
  above and left of the viewport, clamped to −60…−30° in 15° steps (−45° is the
  old fixed rig). The engine writes `--_glass-light-turn` (the ring's conic
  `from`), `--_glass-light-x` / `-y` (the shadow's direction, used by
  `--glass-shadow` on glass). The angle is read when the surface fits, not
  while it scrolls.
- **Dispersion has a size limit** (`dispersion.area` 200 000 px²): three
  displacement passes over a large surface cost frames while it resizes
  (measured: 33ms average at 900×580), so the colour split switches off above
  ~450×450 (with 10% hysteresis) and the fringe, about 1px, goes with it.
- **Maps are drawn analytically.** One sample per pixel, edge coverage from the
  signed distance; only the 1px ring at the silhouette is supersampled (4×4).
  ~4× faster than sampling every pixel 4×4, within 2/255 of it.
- **Maps are pixels, not canvases.** `@omerdlw/liquid-glass` writes RGBA arrays
  and encodes them (stored deflate): byte-for-byte the pixels the canvas made, ~3.6×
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

- **One element** with `glass-lens glass-thumb` is the glass (`glassThumb` in
  `liquid-glass.theme.ts`). Its box is laid out once at the size the thumb
  rests at, and again only when that changes; the swell, and a width still in
  flight between two segments, are a `scale` about its corner. The engine
  rebuilds a lens whenever its box changes, so the box never changes per frame.
- **Per frame** the thumb writes its `transform` and one number,
  `--_thumb-g` (how much glass it is, 0 to 1). The `glass-thumb` utility
  (`liquid.css`) grows the depth from it; `glass-thumb-fade` fades the
  segmented lens in at 1.6× it, over the solid pill. No shadow or size string
  is built in the loop.
- **The swell stops at the clip.** A thumb swells at most `THUMB_SWELL` px,
  so it reaches `SWELL_REACH` (5px) past its track, which is exactly the room
  every `SWELL_CLIP` leaves. Nothing lets a swell out past a clip.
- **Solid where glass cannot be.** The engine refracts only in Chromium, and
  a reader may ask for less transparency: there `thumbTurnsToGlass()` is false
  and the thumb slides solid, unswollen.
- **Solid → glass** on the switch's knob is
  `color-mix(var(--knob) X%, var(--glass-tint))`, written when X moves a whole
  percent.
- **The springs** run on one frame loop in `liquid-glass.theme.ts` (`drive`), moved by
  their exact solution (`oscillate`), and the loop stops when everything rests.
  A per-trip latch keeps the spring's overshoot from turning the thumb back to
  glass. Their feels come from `liquid-glass.theme.ts` (section 9.9).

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

The four glass classes and `.rim` (the `chosen` tone) draw
it in `::after`: a `--glass-rim-width` ring cut from a conic laid round the shape
(`liquid.css`). A field is no exception: `<Input>` and `<Textarea>` draw their
glass on a `<label>` shell round a bare `<input>`, so the rim is the same.
The ring stays on lensed glass too: the lens's edge light only lifts the
scene's own colours plus the glint, so over a dark scene it cannot draw the
outline by itself (tried 2026-12-05: the dock lost its edge).

The rim is one gradient with fixed proportions, in `--glass-light` times
`--glass-rim`. The proportions are a series (`RIM`,
`src/design/tokens/colour.ts`): the fill falls a golden section under the key,
the shade two more.

| Stop  | Alpha      |
| ----- | ---------- |
| key   | φ⁻⁴, 14.6% |
| fill  | φ⁻⁵, 9%    |
| shade | φ⁻⁷, 3.4%  |

`--glass-light` takes the page's own hue by `--ambient-presence`, so a rim is
always mostly white. `tests/design.test.ts` holds the stylesheet to these.

In Chromium the lens adds its own edge light in the scene's colours, from the
same two directions. Never light an edge from one side only, and never give
`::after` to an element that takes the rim.

## 9.9 Glass feel (`src/design/liquid-glass.theme.ts`)

How every glass control moves: one vocabulary, read by `liquid-glass.theme.ts`,
the segmented control, the switch and the select. No control keeps its own
spring. The numbers start from bilalgursen/liquid-glass and Glass-HQ/liquid-glass
(both MIT); each is a `feel({ duration, bounce })` pair, the one spring
parameterisation (section 6).

| Feel       | Spring (duration s, bounce) | Use                                             |
| ---------- | --------------------------- | ----------------------------------------------- |
| `press`    | 0.382, 0.191                | A press growing and letting go, a trace of give |
| `hover`    | 0.382, 0                    | Hover swell, both axes together, no wobble      |
| `slide`    | 0.431, 0.269                | A thumb travelling to a new choice              |
| `drag`     | 0.165, 0                    | A thumb under the finger                        |
| `glassOn`  | 0.266, 0.225                | Solid → glass                                   |
| `glassOff` | 0.431, 0.106                | Glass → solid                                   |
| `jelly`    | 0.431, 0.478                | A thumb's stretch along its speed               |

| Size            | Value | Use                                                                             |
| --------------- | ----- | ------------------------------------------------------------------------------- |
| `HOVER_GROW_PX` | 1     | Hover swell, each side, any size (fine pointer only)                            |
| `PRESS_GROW_PX` | 2     | Press swell under a cursor, each side, any size                                 |
| `LENS_SCALE`    | 1.55  | A thumb's lens at full swell: the switch knob, and the segmented thumb's height |

The swell is a fixed growth, not a ratio, so an icon button and a wide field
answer alike. A control does not lean towards the pointer; only a press glow
sits under the finger (section 7.1).
A field (`liquid-field`: a text shell, a select's trigger) swells and lights
like any glass but never gives towards a drag, so selecting text does not
stretch it.

A surface opening out of its control, and going back, moves on the dock's
own transitions (`src/design/dock/motion.ts`, on the named springs); the
content inside it comes in with the surface stage (section 6.1). Nothing blurs
content in or out.

The hover swell belongs to the glass alone: no stage scales `.choreo-button`
on hover (`tests/motion.test.ts`). The dock and the modal are no
exception: their controls swell, press and glow like the page's.

**Glass stays inside its room.** No container is loosened for the swell
beyond `SWELL_CLIP` (9.6): a thumb's track clips with a `SWELL_REACH` margin,
and the thumb's swell is capped to reach exactly that far.
`liquid-touch` reads a control's clipping ancestors once per touch
(`overflow` other than visible, `contain: paint`, plus an `overflow: clip`
ancestor's `overflow-clip-margin`) and fits the swell and give into the box
they leave: with room on one side only, the control is pushed off the edge
and grows into the free side; with none, the swell on that axis is held back.
A control already cut (half out of a rail) is left alone. Never fix a cut
swell by changing a container's overflow.

**Motion tint**: moving glass thickens, still glass clears. `motionTint`
maps speed to 0–0.3 and `tintFor` writes it as the element's own
`background-color` (`--glass-tint` mixed toward `--color-surface-raised`); "" hands the
fill back to the class. The filter is never rebuilt for it.

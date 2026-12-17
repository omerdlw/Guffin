# 9. Liquid glass

One material for everything that floats: the dock, modals, menus, tooltips,
toasts, carousel arrows and controls over a picture.

**Source of truth:**

| File                               | What                                                                                      |
| ---------------------------------- | ----------------------------------------------------------------------------------------- |
| `src/design/styles/liquid.css`     | The classes `glass`, `glass-sheer`, `glass-lens`, `glass-control`, and the rim            |
| `src/design/styles/themes/`        | The `--glass-*` values (`glass.css`, `contexts.css`)                                      |
| `src/design/liquid-glass.theme.ts` | Guffin's options for the engine: `MATERIALS`, `GLASS`, `TOUCH`, `FEEL`, the thumb helpers |
| `@omerdlw/liquid-glass`            | The engine itself: maps, SVG filters, fitting, touch, springs                             |

`GlassEngine` and `LiquidTouch` (`src/design/provider.tsx`) are mounted once in
`src/app/providers.tsx`.

## 9.1 The classes

A surface takes exactly one of the four classes: three materials, and
`glass-control`, which has none. Each is complete: tint, shadow, lit rim (9.8)
and what it does to the scene behind it.

| Class           | Material  | Backdrop                                                           | For                                                    |
| --------------- | --------- | ------------------------------------------------------------------ | ------------------------------------------------------ |
| `glass`         | `regular` | The lens (Chromium); elsewhere the frost                           | Menus, modals, toasts, controls on a picture           |
| `glass-sheer`   | `sheer`   | The lens without frost (Chromium); elsewhere the frost             | The dock, tooltips, surface header panes               |
| `glass-lens`    | `lens`    | Clear refraction (Chromium); nothing elsewhere: a drop of water    | Thumbs, carousel arrows, the cursor, captions on cards |
| `glass-control` | none      | None: `fill` from its tone, and the rim in place of the ring (9.4) | Controls lying on the page                             |

- `data-glass="regular"` overrides the material (the account tooltip card,
  whose class is the sheer tip).
- `data-glass-skip` keeps the engine off a surface that morphs every frame
  (the cursor's sheet).
- `data-glass-text` marks a surface that sets its own tint under text, so a
  visitor's setting turns it solid (9.3).

A component that takes the material drops its `bg-*`, `ring-*` and `backdrop-*`
classes: a ring utility would replace the material's box-shadow.

## 9.2 The named layers

The layers cut from this material (`SHELL`, `FLOAT`, `TIP`, `TONE.glass`,
`TONE.arrows`) and the fills beside them are listed once, in section 8.2. The
dock's cards are `glass-sheer`, flat unless placed at the top; they and the
surface header panes set `--glass-bend: 1.25`.

## 9.3 Tokens

Twelve variables, and no others. What the engine and the touch system write at
runtime is private and prefixed `--_glass-`.

| Token                | Value                                                                      |
| -------------------- | -------------------------------------------------------------------------- |
| `--glass-tint`       | surface (L − 0.03) 60%                                                     |
| `--glass-tint-hover` | surface 52% with near-white 8%                                             |
| `--glass-light`      | white with the page's glow ≤ 30% folded in: rims, edge light, wells, glow  |
| `--glass-rim`        | 1: the rim's strength (`rim-chosen` 2.2, `rim-lit` 4.236 on the reticle)   |
| `--glass-rim-width`  | 1px (the reticle 1.5px)                                                    |
| `--glass-shadow`     | black 30% `0 1px 2px`, 50% `0 6px 16px -6px`, 70% `0 24px 56px -20px`      |
| `--glass-frost`      | `blur(18px) saturate(1.9) brightness(0.5)`                                 |
| `--glass-tone`       | `saturate(1.6) contrast(1.02) brightness(0.5)`                             |
| `--glass-bend`       | unset: the material's own pull. A surface may set × the full lens strength |
| `--glass-bezel`      | unset: the material's own rim width in px. A surface may set it            |
| `--glass-glow`       | `--glass-light` 16%: the glow under a finger                               |
| `--glass-glow-wash`  | `--glass-light` 5%                                                         |

A surface with its own tint writes `--glass-tint` where it is used: the chosen
thumb (`tint-chosen`, the accent by the page's presence), the hero's social
proof, the library drawer (`surface` 80%), the account card (`styles/tip.css`),
a review's poster colour (`POSTER_TINT`). A flat surface writes
`--glass-shadow: 0 0 transparent`.

Under `prefers-reduced-transparency: reduce` and `prefers-contrast: more`, the
page's `--glass-tint` and `-hover` become `--color-surface-overlay`; glass that
sets its own tint keeps it, so clear glass stays clear, unless it carries
`data-glass-text`, which turns solid too.

The tint, the frost and the lens tone are the glass the text contrast was
solved on (`GLASS_TINT` 60%, `GLASS_TONE` 0.5 in `tokens/colour.ts`): every
content rank passes over pure white on the glass, and on a filled row inside it.

## 9.4 Controls on the page

Buttons (`neutral`), a select's trigger, an `Input` and a segmented track are
`glass-control`: nothing behind them to bend, so no lens and no frost. They are
their tone's `fill` with the lit rim (9.8) in place of its ring, and have no
values of their own.

| State                               | Draws                                                   |
| ----------------------------------- | ------------------------------------------------------- |
| Resting, hovered                    | the tone's `fill` / `fill-hover`                        |
| Pressed (a button or link)          | `fill-pressed`                                          |
| `aria-expanded`, or a focused field | `fill-hover` with an inset 1px `--color-border-control` |

A component takes the material from its intent; the call site adds nothing
(`src/discover/home/reel.tsx`):

```tsx
import { Button } from "@/design/primitives/button";
import { Icon } from "@/design/primitives/icon";

<Button href={accountHref(username)} intent="glass" shape="pill" size="lg">
  <Icon icon="solar:notebook-bold" size={16} />
  Your library
</Button>;
<Button intent="neutral">Show all</Button>;
```

`intent="glass"` is regular glass; `neutral` is `glass-control` by itself.
Inside a layer the layer's context values the fill; a film hero's actions sit
in `.on-media`. A control inside the dock is a `WELL` with `WELL_HOVER`, never
glass on glass.

## 9.5 The glass engine (`src/design/liquid-glass.theme.ts`)

`@omerdlw/liquid-glass` is the engine; this file hands it `MATERIALS` (the
kinds of glass as data), `GLASS` (selectors, variable names, the light rig, the
map store key `guffin:glass-maps`) and `TOUCH` (`.liquid-touch`,
`.liquid-field`, swell sizes, feels, press glow).

A surface's material is its `data-glass`, else its class: `glass-lens` → `lens`,
`glass-sheer` → `sheer`, `glass` → `regular`. The engine refits a surface when
its `class`, `data-glass` or `data-placement` changes. `[data-glass-lazy]` glass
(a card's lens) is fitted when its `[data-glass-wake]` host is first touched.

The numbers follow iOS 26.5's glass (reverse-engineered in
`robinwongm/liquid-glass`, `platform/ios26_5.ts`): the regular recipe for
surfaces, the lens variant for thumbs and drops.

| Material  | ior / Abbe | Rim (share of short side, px) | Reach (rims) | Frost σ (48→160px) | Edge gain / blur |
| --------- | ---------- | ----------------------------- | ------------ | ------------------ | ---------------- |
| `regular` | 1.5 / 30   | 0.3, 6–28                     | 1.6          | 2 → 4              | 1.6 / 1.5        |
| `sheer`   | 1.5 / 30   | 0.3, 6–28                     | 1.6          | 0                  | 1.6 / 1.5        |
| `lens`    | 1.5 / —    | 0.22, 5–24                    | 1.5          | 0                  | 1.35 / 0         |

- **Strength is the rim, not the pull.** The pull reaches `2 × reach × bend`
  rims. Keep it at about 3–4: past that a 26px rim samples the scene 100px+
  away and text in it shreds (tried 2026-12-08: reach 2.4, dock bend 1.8). To
  make the glass read stronger, widen the rim.
- **Reach stays a number.** The package can derive it from `ior` and
  thickness, but that squeezes the pull into a thin band and folds the picture
  at a large surface's top edge (seen 2026-12-08). Do not drop `reach`.
- **The pull is refraction.** A squircle height profile (power 4, thickness =
  rim) gives the tilt, Snell's law at the material's ior the shift. While a
  surface resizes the pull follows every frame; new maps are drawn once it
  settles (140ms).
- **Bend** (Chromium only): each colour channel bends by its own index from the
  Abbe number. The frost blurs the scene _before_ the bend, and a second blur
  (σ × 1.5, at most 6px) is laid where the pull is, so the rim turns icy and the
  middle stays clear. Frosted glass absorbs (`absorb` 0.1): the rim darkens.
- **Levels, not blur.** Legibility comes from `--glass-tone` pressing the
  scene's range, so the frost stays light.
- **Edge light** (`--glass-light` 20%) is directional and Fresnel-weighted: a
  key from the top left (1.45), a fill from the bottom right (0.8) and 0.15
  ambient, in the scene's own colours. The top-left corner is brightest, then
  the bottom-right; the other two go nearly dark. `glare` stays 0 (tried
  2026-12-05: a grey haze over a dark page).
- **Light turns per surface** (`GLASS.light`): each surface is lit from a point
  above and left of the viewport, clamped to −60…−30° in 15° steps. The engine
  writes `--_glass-light-turn` (the rim's conic start) and `--_glass-light-x` /
  `-y` (the shadow's direction) when the surface fits, not while it scrolls.
- **`--glass-bend` overrides** are × the full pull: the switch knob 0.18, the
  cursor's lens 0.32 (10px rim), a media card's hover lens (`.cine-lens`) 0.5
  (26px rim).

What the package does for speed, so nothing in Guffin works against it:

- Every fit reads once (one `getComputedStyle`) in the ResizeObserver
  callback, then writes. Server markup is fitted once React owns it; glass a
  script builds after hydration (the tip) carries `data-glass-live` and is
  fitted at once.
- Dispersion switches off above 200 000 px² (10% hysteresis): three
  displacement passes cost frames while a large surface resizes.
- Maps depend only on corner radius and bezel: drawn analytically in a worker
  for a small square, encoded straight to PNG, laid out as nine slices, and
  kept in `localStorage` (at most 64) under a version hashed from the drawing
  code. Lenses move per frame without a redraw, and a reload draws nothing.

## 9.6 Thumbs that turn to glass

The segmented control's indicator and the switch's knob are solid at rest.
Pressed, dragged or crossing to a new choice, they swell into clear glass that
bends what lies under them, and settle solid again (section 7.1).

- **One element** with `glass-lens glass-thumb` is the glass (`glassThumb`).
  Its box is laid out at the thumb's resting size, and again only when that
  changes: the engine rebuilds a lens when its box changes. The swell, and a
  width in flight between segments, are a `scale` about its corner.
- **Per frame** the thumb writes only its `transform` and `--_thumb-g` (how
  much glass it is, 0 to 1). The `glass-thumb` utility (`liquid.css`) grows the
  depth from it; `glass-thumb-fade` fades the segmented lens in at 1.6× it.
- **The swell stops at the clip.** A thumb swells at most `THUMB_SWELL` px, so
  it reaches `SWELL_REACH` (5px) past its track: exactly the room every
  `SWELL_CLIP` leaves.
- **Solid where glass cannot be.** Outside Chromium, or when a reader asks for
  less transparency, `thumbTurnsToGlass()` is false and the thumb slides solid,
  unswollen.
- **Solid → glass** on the switch's knob is a `color-mix` of `--knob` and the
  glass tint, written when the mix moves a whole percent.
- **The springs** run on one frame loop (`drive`, from the package) that stops
  when everything rests. A per-trip latch keeps the overshoot from turning the
  thumb back to glass. Feels: section 9.9.

## 9.7 Rules

- Reuse the material. Never build another refraction, mask or lens system.
- Never blur, fade or scale an ancestor of glass: the frost is cut off from the
  page behind, then pops back. The dock never fades its stack.
- Spring-driven per-frame styles must not sit under a choreography `follow`
  transition (`.choreo-segmented`): the transition lags the spring.
- A surface opening is a new card and the old one becomes a ghost; any delay in
  hiding the ghost shows two panes of glass overlapping.
- Check glass on a quiet page and over a bright picture: a quiet page hides rim
  differences, a bright picture shows them.

## 9.8 Light

One rig for every glass edge: a **key** up and to the left, a weaker **fill**
from the lower right (Apple's −45° / 135°). Each stretch of edge is lit by
where it faces; the edges between fall to a shade.

The four glass classes and `.rim` (on `TONES.accent`) draw it in `::after`: a
`--glass-rim-width` ring cut from a conic laid round the shape (`liquid.css`).
`<Input>` and `<Textarea>` draw their glass on a `<label>` shell round a bare
control, so a field's rim is the same. The ring stays on lensed glass too: over
a dark scene the lens's edge light cannot draw the outline by itself (tried
2026-12-05: the dock lost its edge).

The rim is one gradient in `--glass-light` times `--glass-rim`, with fixed
proportions (`RIM`, `src/design/tokens/colour.ts`): the fill falls a golden
section under the key, the shade two more.

| Stop  | Alpha      |
| ----- | ---------- |
| key   | φ⁻⁴, 14.6% |
| fill  | φ⁻⁵, 9%    |
| shade | φ⁻⁷, 3.4%  |

`--glass-light` takes the page's own hue by `--ambient-presence`, so a rim is
always mostly white. `tests/design.test.ts` holds the stylesheet to these.

- No even white hairline all round and no top-only line: the rim follows the
  two lights.
- Never give `::after` to an element that takes the rim.

## 9.9 Glass feel (`src/design/liquid-glass.theme.ts`)

How every glass control moves: one vocabulary (`FEEL`), read by the touch
system, the segmented control and the switch. No control keeps its own spring.
The numbers start from bilalgursen/liquid-glass and Glass-HQ/liquid-glass (both
MIT); each is a `feel({ duration, bounce })` pair (section 6.6).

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

- **The swell is a fixed growth**, not a ratio, so an icon button and a wide
  field answer alike. A control does not lean towards the pointer; only a press
  glow sits under the finger (section 7.1).
- **A field** (`liquid-field`: a text shell, a select's trigger) swells and
  lights like any glass but never gives towards a drag, so selecting text does
  not stretch it.
- **The hover swell belongs to the glass alone.** No stage scales
  `.choreo-button` on hover (`tests/motion.test.ts`); controls in the dock and
  the modal swell, press and glow like the page's.
- **A surface opening out of its control** moves on the dock's own transitions
  (`src/design/dock/motion.ts`); its content is shown by the dock's height spring,
  and the `surface` stage only fans rows and lights tiles (section 6.1).
  Nothing blurs content in or out.
- **Glass stays inside its room.** No container is loosened beyond
  `SWELL_CLIP` (9.6). `liquid-touch` reads a control's clipping ancestors once
  per touch and fits the swell into the box they leave: room on one side only,
  it grows into that side; none, that axis holds still. A control already cut
  (half out of a rail) is left alone. Never fix a cut swell by changing a
  container's overflow.
- **Motion tint**: moving glass thickens, still glass clears. `motionTint` maps
  speed to 0–0.3 and `tintFor` writes it as the element's own
  `background-color` (`--glass-tint` mixed toward `--color-surface-raised`);
  `""` hands the fill back to the class. The filter is never rebuilt for it.

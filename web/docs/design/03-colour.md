# 3. Colour and opacity

Every colour is a role, valued once, and every role is derived from one colour:
the page, which follows the picture. Opacity moves in 5% steps.

**Source of truth:** `src/design/styles/themes.css` (the values),
`src/design/styles/tokens.css` (the Tailwind tokens),
`src/design/foundations/colour.ts` (the solved ink ladder).

## 3.1 Colour

Tailwind's palette is switched off (`--color-*: initial`): every colour is a
role. A role is a CSS variable valued once in `src/design/styles/themes.css`,
exposed to Tailwind as a `--color-*` token in `src/design/styles/tokens.css`.

### Where the colours come from

There is one theme, **dark**, built from one colour: **the page**, which follows
the picture on screen. There is no light mode, no `data-theme` and no second
value for text over a picture; a role has one value (`color-scheme: dark` on
`:root`).

```
picture ──► framework ambient, ground "dark" (shared/ambient.ts, server and client)
              ├─► --ambient-page      ──► --page          the mood's hue, chroma ×1.85 (PAGE_GAIN), ≤ 0.065 (PAGE_CHROMA)
              │                                            (no picture: #0b0c0e)
              │                            └─► --page-ink      L 0.97, a near-white of the hue
              │                            ├─► --page-vibrant  the page's hue at L 0.8 (GRADE_L),
              │                            │                    chroma ×φ³, ≤ 0.17 (VIVID): the grade
              │                            └─► --light ──► --page-light  the page's hue at L 0.42,
              │                                                 chroma ×φ², ≤ 0.12: its light
              └─► --ambient-presence  0…1, how much colour the picture has
                                       └─► --presence-lit  min(1, φ × presence); --lit-share = 61.8% of it
--page ──► --glow   the page's own hue at L 0.8, chroma ×φ², ≤ 0.08: rims, edges, wells, --lit
```

The framework writes eleven variables a picture (`AMBIENT_CSS_VARS`: the page,
presence, the four roles and the five regions; no tone ramps, no on-colours).
Everything else is derived from them in `themes.css` with relative colour
syntax, so a picture change is one write.

One picture gives the page **one colour**. The page is the picture's shadow
(its most coloured dark hue, with half that shadow's own chroma, so a muted
film lights a muted room), and every other colour is that hue at another
lightness: the grade is it made bright, the page's light (`--light`, the top
and side glows) is it made deeper, the glass's rims are it at a whisper. The
picture's other swatches and its region colours are not read: a blue night
with an orange lamp gives a blue page, a blue grade and a blue light, never an
orange accent against a blue room.

The light the glass catches is not the grade. Rims, well edges, wells and
`--lit` take `--glow`, the page's hue with a whisper of chroma, and fold it in
at most 61.8% (`--lit-share`), so a rim is always mostly white. The grade
stays for what it means (chosen, heat, the accent).

There is one colour pipeline. Nothing else samples a picture: a stage hands its
picture to the framework (`light` on a stage root, `useStageLight` in
`design/ambient.ts`), a page chrome hands it the server's palette.

Ink is **the page's hue made light**. Every ink step is a solid colour drawn
from `--ink-ground` (the page with its yellows damped, so a warm picture never
turns text cream) at its own lightness, with a whisper of the page's chroma:
`oklch(from var(--ink-ground) L calc(min(c × gain, cap)) h)`. There is no
opacity in the ladder. `--ink-rgb` (`252 252 251`, near white) remains for
glints and stars drawn at an opacity. Fills, edges, rules and lines are
`--page-ink` at an opacity, so they carry the page's hue.

### Ink: text and glyphs

| Token            | Lightness |   Lc | Role                                                      |
| ---------------- | --------: | ---: | --------------------------------------------------------- |
| `text-ink`       |      0.98 |    — | Titles, names, fact values, the hovered state of anything |
| `text-ink-lead`  |     0.927 | 91.9 | A tagline; tooltip text                                   |
| `text-ink-body`  |     0.853 | 76.9 | Prose, secondary text, section titles, idle controls      |
| `text-ink-muted` |     0.682 | 46.8 | Labels, dates, counts, meta, label-sized text actions     |
| `text-ink-faint` |      0.52 |   24 | Placeholder glyphs in empty frames, separators, numerals  |

The lightnesses and chroma caps live in `INK_TONES`
(`src/design/foundations/colour.ts`); the Lc column is each step measured on the
neutral page (`#0b0c0e`). Each step aims at a perceived contrast, APCA Lc on the
page (`INK_STEPS`): a chord under fluent reading, lead at Lc 90, and each step
below it lead divided by a just interval (`INTERVAL`, the same ratios the type
scale's line heights use): body a minor third under (75), muted an octave under
(45), faint two octaves under (22.5). Those land on APCA's own levels: fluent
text, body text, large text and labels, and a mark that carries no words. On
the neutral page each step is within 2 Lc of its aim; across every page a
picture can give (L 0.14–0.18, chroma to 0.17, far past the page's 0.065) each
stays within 3.5 Lc and the order never breaks; `npm test`
(`tests/design.test.ts`) sweeps that domain.

`ink-lead` is never a hover state. `ink-faint` is never a date or a count: near
Lc 22.5 it sits under APCA's Lc 30 floor for any text, so it never carries words
someone has to read. `ink-muted` at Lc 45 holds labels and short meta.

Text and surfaces name their role and nothing else (the legal page's eyebrow,
`src/features/legal/components/legal-view.tsx`, and a surface at rest):

```tsx
import { TONE } from "@/ui/tokens";

<p className={`${TONE.label} text-ink-muted`}>Legal · Updated {updated}</p>;
<div className="rounded-card bg-fill ring-1 ring-edge ring-inset">
  {children}
</div>;
```

### Surfaces

| Token                    | Value               | Role                                         |
| ------------------------ | ------------------- | -------------------------------------------- |
| `bg-fill`                | page-ink 5%         | A surface at rest                            |
| `bg-fill-hover`          | page-ink 10%        | Hovered                                      |
| `bg-fill-active`         | page-ink 15%        | Pressed / active                             |
| `bg-fill-lift`           | `fill-hover`        | A highlight on glass (menu options)          |
| `ring-edge`              | page-ink 6%         | Its inset ring at rest                       |
| `ring-edge-hover`        | page-ink 11%        | Hovered                                      |
| `ring-edge-focus`        | page-ink 18%        | Focused                                      |
| `bg-rule`, `divide-rule` | page-ink 6%         | Dividers between rows                        |
| `bg-line`                | page-ink 10%        | Tracks, axes, a timeline spine               |
| `bg-plate`               | page-ink 5% in page | `fill` made opaque, for a frame over another |

Surfaces are light breathed onto the dark page, in the page's own hue. Inside
the dock, fills and edges become the liquid wells (`.dock-root`, section 8.2).

### Page, layers and the primary action

| Token              | Value                      | Role                                      |
| ------------------ | -------------------------- | ----------------------------------------- |
| `bg-page`          | `--page`                   | The page; a curtain over it               |
| `bg-glass`         | page-ink 4% in page (srgb) | A solid stand-in for glass                |
| `bg-veil`          | page 46%                   | A control or backdrop laid over a picture |
| `bg-dim`           | page 30%                   | What sits behind a modal                  |
| `bg-primary`       | grade 14% mixed into ink   | The one action a surface exists for       |
| `bg-primary-hover` | primary 90%                |                                           |
| `text-on-primary`  | `--page`                   | Ink on the primary action                 |
| `text-on-accent`   | `--page`                   | Ink on a solid grade or danger fill       |

Floating chrome is not `bg-glass`; it is the liquid material (chapter 9), valued
by the `--liquid-*` tokens.

- **`primary`** is the submit action, a checked switch track and the text caret.
  A chosen control is never primary.
- **Data marks** use the ink steps: `bg-line` for the track or axis,
  `bg-ink-faint` / `-muted` / `-body` for marks, `bg-ink` for the current one. A
  progress fill is `bg-ink-body`.
- **`white` and `black`** are Tailwind's own: real white and black. Product code
  still names roles, not them.
- **Colours in TypeScript** come from `foundations/paint.ts`, for the places a
  class cannot reach: masks, canvas gradients, SVG data URIs and the web
  manifest. `PAGE_GROUND` (#0a0a0a) is the page before a picture lights it;
  `AVATAR_PLATE` / `AVATAR_INK` the initial avatar; `MASK_KEEP` (black) a mask's
  opaque stop; `shade(a)` black at an alpha (a mask's fade, a vignette);
  `glare(a)` the ink at an alpha; `channels(rgb, a)` a colour sampled at
  runtime; `FOIL_BAND` a card's gold foil. ESLint rejects a hex, `rgb(`, `hsl(`
  or `oklch(` in `src/features`, `src/motion` and `src/app`.

### Grade: the colour taken from the picture

On film, person, profile and home pages the accent is the **grade**, the
page's own colour made bright (`--page-vibrant`).

1. The grade is the **page's hue** at lightness 0.8, its chroma pushed by φ³
   (4.236) and held to 0.17, so every picture's accent reads at the same
   strength (Lc ≈ 60–73 on the page, `npm test`) and is never a second hue.
2. Page chromes (`MoviePageChrome`, `PersonPageChrome`, the account hero) call
   `useAmbientTheme` with the page picture and the palette the server made
   (`getAmbientPalette`, cached per analysis version and ground).
3. A stage root takes `light`: a picture URL lays that picture's light over the
   page (home's lead, a gallery picture on a film with `lightLinger={0}`),
   `null` hands the page back neutral at once (spotlights, legal).
4. `--grade` is `--page-vibrant` mixed into ink by `--ambient-presence` (a grey
   picture gives ink, a faint one nearly ink). Measured, it holds 8–15:1 on the
   page.
5. Without a picture every grade role is ink.

| Use                        | Token / value                                                                   |
| -------------------------- | ------------------------------------------------------------------------------- |
| Chosen control             | `TONE.chosen`: `rim bg-chosen ring-chosen-edge text-chosen-ink`                 |
|                            | grade 15% fill (20% hover), a grade-tinted ring (ink 10% on a grey page),       |
|                            | text grade 35% into ink, and the chosen rim lights                              |
| `text-grade`, `bg-grade/N` | `--color-grade`: `var(--grade)`                                                 |
| A mark lit in the grade    | `TONE.grade`: `bg-grade/15 text-grade ring-grade/25` (a won award), no hover    |
| Text selection             | `--selection`: grade 30%                                                        |
| A chosen row in a surface  | `rowVariants({ intent: "chosen" })`: `bg-grade/15 ring-grade/25`, hover ring 30 |
| Heat (diary, charts)       | `--heat-1…4`: grade 23.6 / 38.2 / 61.8 / 100%, the falling powers 1/φ³ … 1      |

The framework writes the palette on `<html>`, which restyles every element
(~12ms per write on a detail page). It is written when the picture changes,
never per frame.

### Semantic colours: the signals

| Token       | Value                  | Role                           |
| ----------- | ---------------------- | ------------------------------ |
| `watched`   | oklch(0.741 0.17 147)  | Watched                        |
| `listed`    | oklch(0.749 0.152 232) | In a list / watchlist          |
| `liked`     | oklch(0.77 0.163 59)   | Liked                          |
| `rated`     | oklch(0.763 0.156 84)  | A lit star                     |
| `rated-off` | ink 15% (32% on glass) | An unlit star                  |
| `danger`    | oklch(0.775 0.132 22)  | An error, a destructive action |

The signals are one chord in five hues, solved like the ink
(`signal()` in `src/design/foundations/colour.ts`): each takes its hue, the
system's vivid chroma (`VIVID`, 0.17, or the sRGB gamut's edge where a hue
holds less) and the lightness at which it reaches **Lc 60** on the page, a
fifth under fluent reading (`FLUENT / INTERVAL.fifth`). So a lit heart, a lit
eye and a lit star weigh the same, and none outshouts the grade, which sits at
the same chroma. Across every page a picture can give each stays within 6 Lc of
60; an unlit star is about 1.5:1 on purpose, and sits beside a lit one or a
number. A state that is
on lights its icon in its colour: `COLLECTION_MARKS` (`features/movie/model.ts`)
maps like, watched and watchlist to `text-liked`, `text-watched`, `text-listed`;
the friends surface takes it as its signals.

Danger takes the grade's steps: text `text-danger`; a soft button `TONES.danger`
(`bg-danger/15 ring-danger/25`, hover `20 / 30`); a destructive action armed for
a second press `TONES.armed` (`bg-danger text-on-accent`). Confirmations go
through `useConfirm` (a dock HUD), so `armed` is rarely needed.

### The room's atmosphere

The page is lit by the picture before anything sits on it: `--page-light`, the
body's background, lays the ambient's top, left and right region glows onto the
ground as radial light. The top glow is at the rim key (φ^−4, 14.6%), the sides
a golden section under it (φ^−5, 9%), each times `--presence-lit`. It is drawn
in screen heights at the top of the document, painted when the picture changes
and never per frame or per scroll; a grey picture, or none, leaves the plain
page. The body's background box is 115vh, as far as the lowest glow reaches
(the sides: 80vh from 35vh), and every glow falls off as `1 − smoothstep`
(1, .9, .65, .35, .1, 0 in fifths of its radius), flat where it ends: a glow
still lit where the box stops, or one that reaches zero at full slope, draws a
line across the page.

A tall hero (the film's) and the page under it are one composition: a single
fall of light from the whole picture to the bare page,
`(1 − t)^4 (1 + 4t)`, flat at both ends, from 46% of the hero's height to 70%
of it below the hero. Two layers draw it (`components/backdrop.tsx`): the
picture dissolves into its own foot, the colours of its lower quarter read in
twelve columns (`Spill`, `src/motion/webgl/spill.tsx`), and the foot carries
on below the hero into the ground. Each layer's alpha is solved so that
together they follow the fall exactly, so no layer hands over with a bend the
eye reads as a line. The tall hero has no side fades, which would bend the
fall at the corners. The lens loses the foot too: the projector is sharp down
to 40% of the frame and out of focus to 0.6 of its defocus by the bottom
edge (`BACKDROP_TALL_FOOT`, `features/detail-page/components/stage.tsx`), so
the picture's detail has dissolved into its own colour before the mask lets
it go, instead of sharp detail being cut by a fade. As the page scrolls the
foot drains with the picture: it keeps its brightness and takes the page's
hue.

The projector prints every picture at one exposure
(`src/motion/webgl/exposure.ts`): a picture whose mean light is over the key
(0.3) is printed down toward it by a square root, never more than to 0.8, and
a darker one is left as it is; its highlights then roll off on a shoulder
from 0.72 instead of clipping to white. The spill takes the same gain, so the
foot is as bright as the picture where it lets go. The bloom's warm share
falls as the picture's own warmth rises, and the bloom itself falls with the
exposure. Behind the words of a tall hero the projector lays a scrim, a soft
shade centred 70% down the frame that takes up to 24% of the light and
nothing at its edge (`BACKDROP_TALL_SCRIM`).

`Room` (`components/room.tsx`) lays a vignette and grain over the picture and
holds the house lights (`useShowing`). Its strengths are tokens:

| Token                   | Value         |
| ----------------------- | ------------- |
| `--vignette-rgb` / `-a` | `0 0 0` / .16 |

## 3.2 Opacity

Opacity moves in steps of 5%, for colour (`bg-grade/15`) and for elements.

| Case                      | Value                           |
| ------------------------- | ------------------------------- |
| Disabled                  | `opacity-50` (`STATE.disabled`) |
| A picture link, hovered   | `opacity-80`                    |
| An idle picture in a list | Rests at 70, comes up to 100    |

Theme variables may sit off the 5% grid (edges 6/11/18%) because they
are solved or tuned in `themes.css`; call sites never do.

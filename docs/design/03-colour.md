# 3. Colour and opacity

Every colour is a role, valued once, and every role is derived from one colour:
the page, which follows the picture. Opacity moves in 5% steps.

**Source of truth:** `src/design/styles/themes/` (the values),
`src/design/styles/tokens/colour.css` (the Tailwind tokens),
`src/design/tokens/colour.ts` (the solved signals and the checks on the content
ranks).

## 3.1 Colour

Tailwind's palette is off (`--color-*: initial`), `white` and `black`
included. A role is `--color-<name>`, valued once in `styles/themes/` and
registered in `styles/tokens/colour.css`, so `text-content`, `bg-surface/70`
and `var(--color-content)` are one colour. Names that start with an underscore
(`--_light-*`, `--_content-ground`) are private to `styles/`.

### Where the colours come from

The default theme is **dark** (`color-scheme: dark`), built from one colour:
**the page**, which follows the picture on screen. A light theme re-declares
the same roles (section "The light theme" below); text over a picture keeps
one value in both.

```
picture ──► framework ambient, ground "dark" (configureAmbient in src/app/providers.tsx)
              ├─► --ambient-page      ──► --color-surface   the mood's hue, chroma ×1.85 (PAGE_GAIN), ≤ 0.065 (PAGE_CHROMA)
              │                                              (no picture: #000000)
              │                            ├─► --_light-white   L 1, a near-white of the hue
              │                            ├─► --_light-vivid   the page's hue at L 0.8 (GRADE_L),
              │                            │                     chroma ×φ³, ≤ 0.17 (VIVID): the accent
              │                            ├─► --_light-glow    L 0.8, chroma ×φ², ≤ 0.08: rims, edges, wells, --glass-light
              │                            └─► --_light-key     L 0.42, chroma ×φ², ≤ 0.12: the page's light
              └─► --ambient-presence  0…1, how much colour the picture has
                                       └─► --_light-presence  min(1, φ × presence); --_light-share = 61.8% of it
```

Guffin reads only `--ambient-page` and `--ambient-presence`
(`AMBIENT_CSS_VARS` turns off the framework's tone ramps and on-colours).
Everything else is derived in `styles/themes/` with relative colour syntax, so
a picture change is one write. Nothing else samples a picture: a stage hands
its picture to the framework (`light` on a stage root, `useStageLight` in
`motion/choreography/stage.tsx`), a page chrome hands it the server's palette.

- **One picture, one colour.** The page is the picture's shadow (its most
  coloured dark hue, at half that shadow's chroma, so a muted film lights a
  muted room). Every other colour is that hue at another lightness: the accent
  made bright, the page's light (`--_light-key`) made deeper, the rims at a
  whisper. A blue night with an orange lamp gives a blue page and a blue
  accent, never an orange accent in a blue room.
- **The glass's light is not the accent.** Rims, well edges, wells and
  `--glass-light` take `--_light-glow`, folded in by `--_light-presence`;
  `--glass-light` is at most 30% glow, so a rim stays mostly white. The accent
  is kept for what it means (chosen, the accent ramp).
- **A layer with a picture of its own** (the account tooltip card) carries
  `data-page-scope` and writes that picture's `--ambient-page` and
  `--ambient-presence` on itself. The themes declare the whole chain on
  `[data-page-scope]` as well as `:root`, so its text and rims are the same
  roles, solved from its own page.
- **Content is the page's hue made light.** Each rank is a solid colour,
  `oklch(from var(--_content-ground) L calc(min(c × gain, cap)) h)`, with no
  opacity. `--_content-ground` is `--_light-ground`: the page with its yellows
  turned to amber, since a yellow under full light reads olive (`AMBER`, up to
  24° at hue 102). Fills, borders and the surfaces' lift are `--_light-white`
  at an opacity, so they carry the page's hue.

### Content: text and glyphs

Text has four ranks and one inverse. A component picks the rank for what the
line is; every page gets the same four colours.

| Token                     | Is                                                                         |
| ------------------------- | -------------------------------------------------------------------------- |
| `text-content`            | Titles, names, quotes, fact values, the hovered state of anything          |
| `text-content-secondary`  | Prose, secondary text, section titles, idle controls and text links        |
| `text-content-tertiary`   | Labels, dates, counts, meta, handles, captions, label-sized actions        |
| `text-content-quaternary` | Placeholder glyphs in empty frames, separators, rank numerals; never words |

`text-content-inverse` is text on a solid action or danger fill: the page
itself.

- Words are dimmed by moving down a rank, never with opacity: opacity escapes
  the contrast proof. Opacity is for pictures.
- `content-quaternary` is for marks, never words: a separator, an icon, a
  placeholder glyph, a link's underline, a disabled or outside-month day, a
  display numeral of 24px or more. A date, count, year or label is
  `content-tertiary` at the least.
- Over a picture a solid dim step reads as a dirty line (a mid-light olive on a
  golden frame), so the film hero's separators and rating plate are the content
  colour at an opacity (`bg-content/35`, `ring-content/30`, `MOVIE_HERO`): they
  take the picture's colour through them.

Each rank is solved, as a WCAG 2 ratio, against the worst ground it can sit on
over every hue the page can take (APCA is a second check on order and spacing).
`tests/contrast.test.ts` proves the numbers, and a test holds this table to the
same constants (`CONTENT`, `CONTENT_ON_GLASS`).

<!-- tokens:ranks -->

| Rank                 | Needs on the page | Needs on glass | Page L | Glass L |
| -------------------- | ----------------- | -------------- | -----: | ------: |
| `content`            | 7:1               | 7:1            |      1 |       1 |
| `content-secondary`  | 7:1               | 4.5:1          |  0.842 |    0.88 |
| `content-tertiary`   | 4.5:1             | 4.5:1          |   0.72 |    0.80 |
| `content-quaternary` | 3:1               | 3:1            |   0.58 |    0.68 |

<!-- /tokens:ranks -->

"On the page" is the surface and a resting `fill`; "on glass" is the glass over
a white picture, and a filled row inside it. On a hovered fill (10%) tertiary
falls under 4.5:1 on some pages, so wherever a row lights up tertiary takes
secondary's value (`content.css`): inside a hovered `.group`, an open one
(`aria-expanded`), or the row a `HighlightGroup` lights (`data-highlighted`).
Nothing writes `group-hover:text-content-secondary` by hand. A test holds both
halves: tertiary misses 4.5:1 there, secondary reaches it.

Text and surfaces name their role and nothing else:

```tsx
import { TONE } from "@/design/tokens";

<p className={`${TONE.label} text-content-tertiary`}>Legal · Updated</p>;
<div className="rounded-card bg-fill ring-1 ring-border ring-inset">
  {children}
</div>;
```

### Surfaces

"White-ish" is `--_light-white`, the page's hue at L 1: surfaces are light
breathed onto the dark page, in its own hue.

| Token                 | Value                   | Role                                          |
| --------------------- | ----------------------- | --------------------------------------------- |
| `bg-fill`             | white-ish 5%            | A surface at rest                             |
| `bg-fill-hover`       | white-ish 10%           | Hovered; a loading block (`ui-skeleton`)      |
| `bg-fill-pressed`     | white-ish 15%           | Pressed / active; an unlit star               |
| `ring-border`         | white-ish 6%            | Its inset ring at rest; dividers between rows |
| `ring-border-strong`  | white-ish 11%           | Hovered; tracks, axes, a timeline spine       |
| `ring-border-control` | white-ish 35%           | The edge of a control that must be found      |
| `bg-surface-raised`   | white-ish 5% in surface | `fill` made opaque, for a frame over another  |
| `bg-surface-overlay`  | white-ish 8% in surface | An opaque loading block; a stand-in for glass |

### Elevation

| Level | What                       | Surface                                        | Edge     | Shadow           |
| ----- | -------------------------- | ---------------------------------------------- | -------- | ---------------- |
| 0     | Page                       | `surface`                                      | none     | none             |
| 1     | Card, row, control         | `fill`, or `surface-raised` over another frame | `border` | none             |
| 2     | Dock, menu, tooltip, toast | glass                                          | lit rim  | `--glass-shadow` |
| 3     | Modal                      | glass over `scrim`                             | lit rim  | `--glass-shadow` |

Depth reads from light. `shadow-raised` is for pictures only.

### Contexts

A custom property resolves where it is declared, so each context declares
everything it changes, in `contexts.css` and `content.css`. Precedence runs
page, glass, `on-media`, more contrast; a context on an inner element wins by
being declared on that element.

- **Glass** is `:is(.dock-root, .glass, .glass-sheer, .glass-lens)`, and a
  `[data-page-scope]` inside it. It needs no further class.
- **`on-media`** is text and controls laid straight on a picture (today only
  the specimen uses it): the page's values with tertiary raised and fills a
  step up.
- **`prefers-contrast: more`** wins over all of them: every rank rises one in
  its own context (on glass secondary keeps 0.88, so text on a tinted thumb or
  chosen pill never reads darker), edges go to 35 / 35 / 50%, a
  `glass-control` adds the `border-control` edge to its rim, and the
  text-bearing glass tints turn solid (`surface-overlay`), as under reduced
  transparency (section 9.3).

The ranks are one formula, written on every scope by `npm run tokens`
(`content.css`); a context only turns its lightness knobs (`--_l2`, `--_l3`,
`--_l4`), from `CONTENT` and `CONTENT_ON_GLASS`.

| Role                              | Page         | Glass                           | `on-media`            | `prefers-contrast: more` |
| --------------------------------- | ------------ | ------------------------------- | --------------------- | ------------------------ |
| `content-secondary` L             | 0.842        | 0.88                            | page's                | its context's            |
| `content-tertiary` L              | 0.72         | 0.80                            | = `content-secondary` | = `content-secondary`    |
| `content-quaternary` L            | 0.58         | 0.68                            | = page's tertiary     | = its context's tertiary |
| `fill` / `-hover` / `-pressed`    | 5 / 10 / 15% | 6 / 10 / 14% of `--glass-light` | 10 / 15 / 20%         | page's                   |
| `border` / `-strong` / `-control` | 6 / 11 / 35% | 8 / 12 / 35%                    | page's                | 35 / 35 / 50%            |
| `--_content-ground` chroma        | × 1          | × 0.382                         | × 1                   | its context's            |

On glass, content carries less of the picture's colour (φ^−2 of the page's
chroma) and edges are plain white-ish. A `glass-control` on the page (section
9.4) has no values of its own: it takes the context's fills.

### Page, layers and the primary action

| Token                  | Value                         | Role                                                                |
| ---------------------- | ----------------------------- | ------------------------------------------------------------------- |
| `bg-surface`           | `--color-surface`             | The page; a curtain over it                                         |
| `bg-scrim`             | surface 45%                   | A control or backdrop laid over a picture; what sits behind a modal |
| `bg-action`            | accent 14% mixed into content | The one action a surface exists for                                 |
| `bg-action-hover`      | action 90%                    | The action under the pointer                                        |
| `text-content-inverse` | `--color-surface`             | Text on the action, or on a solid accent or danger fill             |
| `--color-focus`        | accent 35% in white           | Keyboard focus: the 2px outline in `base.css` (chapter 7)           |

Floating chrome is not `bg-surface-overlay`; it is the glass material (chapter
9), valued by the `--glass-*` tokens.

- **`action`** is the submit action (`intent="primary"`), a checked switch
  track and the text caret. A chosen control is never an action.
- **Data marks** use the content ranks: `bg-border-strong` for the track or
  axis, `bg-content-quaternary` / `-tertiary` / `-secondary` for marks,
  `bg-content` for the current one. A progress fill is `bg-content-secondary`.
- **Colours in TypeScript** come from `tokens/colour.ts`, for masks, canvas
  gradients, SVG data URIs and the web manifest: `PAGE_NEUTRAL` (#000000, the
  page before a picture lights it), `ICON_PLATE` (the app icon's tile),
  `AVATAR_PLATE` / `AVATAR_INK` (the initial avatar), `MASK_KEEP` (a mask's
  opaque stop), `shade(a)` and `glare(a)` (black and white at an alpha),
  `channels(rgb, a)` (a colour sampled at runtime). Lint rejects a hex, `rgb(`,
  `hsl(`, `oklch(` or `oklab(` in `src/discover`, `src/screen`, `src/social`,
  `src/motion` and `src/app`.

### Accent: the colour taken from the picture

On film, series, person, profile and home pages the accent is the page's own
hue made vivid (`--_light-vivid`, in the diagram above), so every picture's
accent reads at one strength (at least Lc 57 on the page at every hue,
`npm test`) and is never a second hue.

1. `--color-accent` is `--_light-vivid` mixed into content by
   `--ambient-presence`: a grey picture, or none, gives content.
2. Page chromes (`MoviePageChrome`, `SeriesPageChrome`, `PersonPageChrome`, the
   account hero) call `useAmbientTheme` with the page picture and the palette
   the server made (`getAmbientPalette`, cached per `PALETTE_VERSION`).
3. A stage root takes `light`: a picture URL lays that picture's light over the
   page (home's lead, a gallery picture on a film with `lightLinger={0}`);
   `null` hands the page back neutral at once (legal).

| Use                             | Token / value                                                                                                                                                              |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chosen control                  | `TONE.accent` / `intent="accent"`: accent 15% fill (20% hover), a glow-tinted ring (white 10% on a grey page), text accent 35% into content, the chosen rim (`rim-chosen`) |
| `text-accent`, `bg-accent/N`    | `--color-accent`                                                                                                                                                           |
| A mark lit in the accent        | `TONE.grade`: `bg-accent/15 text-accent ring-accent/25` (a won award), no hover                                                                                            |
| Text selection                  | accent 30% inside `[data-cinematic]` (`cinema.css`)                                                                                                                        |
| A chosen row in a surface       | `rowVariants({ intent: "chosen" })`: `bg-accent/15 ring-accent/25`, hover ring 30                                                                                          |
| The accent ramp (diary, charts) | `bg-accent/25`, `/40`, `/60` and `bg-accent`: the falling powers 1/φ³ … 1, rounded to 5%                                                                                   |

The palette is written on `<html>`, restyling every element (~12ms on a detail
page): once per picture, never per frame.

### Semantic colours: the signals

<!-- tokens:signals -->

| Token     | Value                  | Role                                                                                                         |
| --------- | ---------------------- | ------------------------------------------------------------------------------------------------------------ |
| `watched` | oklch(0.74 0.17 147)   | Watched                                                                                                      |
| `listed`  | oklch(0.748 0.152 232) | In a list / watchlist                                                                                        |
| `liked`   | oklch(0.769 0.164 59)  | Liked                                                                                                        |
| `rated`   | oklch(0.761 0.156 84)  | A lit star (`fill-pressed` for an unlit one; `RatingStars` takes an `offClassName` for stars over a picture) |
| `danger`  | oklch(0.773 0.133 22)  | An error, a destructive action                                                                               |

<!-- /tokens:signals -->

The signals are one chord in five hues, solved to one contrast (`signal()` in
`src/design/tokens/colour.ts`): each hue at the vivid chroma (`VIVID`, 0.17, or
the gamut's edge) and the lightness that reaches **Lc 60** on the page
(`SIGNAL_LC`), within 6 Lc on every page a picture can give. So a lit heart,
eye and star weigh the same, and none outshouts the accent. A state that is on
lights its icon in its colour (`text-liked`, `text-watched`, `text-listed`); an
unlit star is about 1.5:1 on purpose and always sits beside a lit one or a
number.

Danger takes the accent's steps: text `text-danger`; a soft button
`TONES.danger` (`bg-danger/15 ring-danger/25`, hover `20 / 30`).
Confirmations go through `useConfirm` (a dock HUD).

### The room's atmosphere

The room falls from light to dark. `--_light-fall` (`html::before` in
`base.css`, fixed to the screen) stays put while the page scrolls, so the
picture's colour is on every screen. Its stops come from `--_light-tint`,
folded in by `--_light-presence`, so a grey picture, or none, leaves the plain
page.

| Token                  | Value                                                      |
| ---------------------- | ---------------------------------------------------------- |
| `--_light-tint`        | `--_light-ground`, L 0.58, C = clamp(0.06, c × 1.85, 0.12) |
| `--_light-fall-top`    | tint 50% in black, by presence into the page               |
| `--_light-fall-middle` | tint 38% in black, by presence into the page               |
| `--_light-fall-foot`   | tint 26% in black, by presence into the page × 0.8         |
| `--_light-fall`        | top 0% → middle 40% → foot 100%                            |

On the fall, `--_light-pool` (the body's only background) lays three radial
glows of `--_light-key`, never a region colour: the top at the rim key (φ^−4,
14.6%), the sides at φ^−5 (9%), each times `--_light-presence`, painted only
when the picture changes. The box is 115vh, as far as the lowest glow reaches
(the sides: 80vh from 35vh), and each glow falls off as `1 − smoothstep` (1,
.9, .65, .35, .1, 0 in fifths of its radius): a glow cut by the box, or one
that ends at full slope, draws a line across the page.

A tall hero (the film's) and the page under it are one fall of light,
`(1 − t)^4 (1 + 4t)`, flat at both ends, from 46% of the hero's height to 70%
of it below the hero (`backdrop.tsx`). The picture dissolves into its foot
(`Spill`: the lower quarter's colours in twelve columns), which carries on into
the ground; each layer's alpha is solved so together they follow the fall with
no visible bend, and the tall hero has no side fades. The projector defocuses
the foot from 40% of the frame to 0.6 of its defocus at the edge
(`TALL_FOOT`), so detail is colour before the mask lets it go, and as the page
scrolls the foot drains with the picture into the page's hue.

The projector prints every picture at one exposure (`src/motion/webgl/gl.ts`):
a picture whose mean light is over the key (0.3) is printed down toward it by a
square root, never below 0.8 gain; highlights roll off on a shoulder from 0.72
instead of clipping. The spill takes the same gain. Behind a tall hero's words
a scrim centred 70% down the frame takes up to 24% of the light (`TALL_SCRIM`).

### The light theme

`styles/themes/light.css` is hand-written (not `npm run tokens`) and applies
when `<html>` carries `data-theme="light"`. `THEME_SCRIPT`
(`src/lib/appearance.ts`) sets it before paint from the visitor's choice in
Account settings > Appearance (System, Light, Dark; stored in `localStorage`),
and System follows `prefers-color-scheme`. With no script the page is dark.

- **The page** keeps the picture's hue: L 0.975, chroma ×0.5 of
  `--ambient-page`, at most 0.018. `--_light-white` turns into ink (L 0.2), so
  fills and borders darken the ground instead of lightening it; raised and
  overlay surfaces sit a step lighter.
- **Content** is ink: L 0.2 / 0.36 / 0.45 / 0.54 on the page, 0.2 / 0.34 /
  0.40 / 0.48 on glass. `tests/contrast.test.ts` holds both to the same
  ratios as the dark theme.
- **Accent and signals** go darker (accent L 0.5; signals at APCA Lc 70 on
  the page) so they read on a light ground.
- **Glass** is a light tint (84%) with a brighter frost and softer shadows.
- **`.on-media`** stays light: text laid on a picture keeps its dark-theme
  values.

## 3.2 Opacity

Opacity moves in steps of 5%, for colour (`bg-accent/15`) and for elements.

| Case                      | Value                           |
| ------------------------- | ------------------------------- |
| Disabled                  | `opacity-50` (`STATE.disabled`) |
| A picture link, hovered   | `opacity-80`                    |
| An idle picture in a list | Rests at 70, comes up to 100    |

Theme variables may sit off the 5% grid (borders 6 / 11 / 35%) because they are
solved or tuned in `styles/themes/`; call sites never do.

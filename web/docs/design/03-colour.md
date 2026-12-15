# 3. Colour and opacity

Every colour is a role, valued once, and every role is derived from one colour:
the page, which follows the picture. Opacity moves in 5% steps.

**Source of truth:** `src/design/styles/themes/` (the values),
`src/design/styles/tokens/` (the Tailwind tokens),
`src/design/tokens/colour.ts` (the solved signals and the checks on the content ranks).

## 3.1 Colour

Tailwind's palette is switched off (`--color-*: initial`): every colour is a
role. A role has one name, `--color-<name>`, valued once in
`src/design/styles/themes/` and registered with Tailwind in
`src/design/styles/tokens/colour.css`, so `text-content`, `bg-surface/70` and
`var(--color-content)` are the same colour. Names that start with an underscore
(`--_light-*`, `--_content-ground`) are private: they are the page's light and
the colours the roles are drawn from, and nothing outside `styles/` reads them.

### Where the colours come from

There is one theme, **dark**, built from one colour: **the page**, which follows
the picture on screen. There is no light mode, no `data-theme` and no second
value for text over a picture; a role has one value (`color-scheme: dark` on
`:root`).

```
picture ──► framework ambient, ground "dark" (shared/ambient.ts, server and client)
              ├─► --ambient-page      ──► --color-surface   the mood's hue, chroma ×1.85 (PAGE_GAIN), ≤ 0.065 (PAGE_CHROMA)
              │                                              (no picture: #000000)
              │                            └─► --_light-white   L 1, a near-white of the hue
              │                            ├─► --_light-vivid   the page's hue at L 0.8 (GRADE_L),
              │                            │                     chroma ×φ³, ≤ 0.17 (VIVID): the accent
              │                            └─► --_light-key ──► --_light-pool  the page's hue at L 0.42,
              │                                                  chroma ×φ², ≤ 0.12: its light
              └─► --ambient-presence  0…1, how much colour the picture has
                                       └─► --_light-presence  min(1, φ × presence); --_light-share = 61.8% of it
--color-surface ──► --_light-glow   the page's own hue at L 0.8, chroma ×φ², ≤ 0.08: rims, edges, wells, --glass-light
```

The framework writes eleven variables a picture (`AMBIENT_CSS_VARS`: the page,
presence, the four roles and the five regions; no tone ramps, no on-colours).
Everything else is derived from them in `styles/themes/` with relative colour
syntax, so a picture change is one write.

One picture gives the page **one colour**. The page is the picture's shadow
(its most coloured dark hue, with half that shadow's own chroma, so a muted
film lights a muted room), and every other colour is that hue at another
lightness: the accent is it made bright, the page's light (`--_light-key`, the top
and side glows) is it made deeper, the glass's rims are it at a whisper. The
picture's other swatches and its region colours are not read: a blue night
with an orange lamp gives a blue page, a blue accent and a blue light, never an
orange accent against a blue room.

The light the glass catches is not the accent. Rims, well edges, wells and
`--glass-light` take `--_light-glow`, the page's hue with a whisper of chroma,
folded in by
`--_light-presence`: `--glass-light` at most 30%, so a rim is always mostly white. The accent
stays for what it means (chosen, the accent ramp).

A layer that shows a picture of its own (the account tooltip card) carries
`data-page-scope` and writes that picture's `--ambient-page` and
`--ambient-presence` on itself: `styles/themes/` re-declares the chain (surface, content
ranks, glow, rims, roles) on `[data-page-scope]`, so the card's text and rims
are the same roles, solved from its own page, with no second copy of a formula.

There is one colour pipeline. Nothing else samples a picture: a stage hands its
picture to the framework (`light` on a stage root, `useStageLight` in
`motion/choreography/stage.tsx`), a page chrome hands it the server's palette.

Content is **the page's hue made light**. Every rank is a solid colour drawn
from `--_content-ground` (`--_light-ground`: the page with its yellows turned to amber,
since a yellow held under full light reads olive; `AMBER`, up to 24° at hue
102, gone by 75° and 130°) at its own lightness, with a whisper of the page's chroma:
`oklch(from var(--_content-ground) L calc(min(c × gain, cap)) h)`. There is no
opacity in the ranks. Fills, borders and the surfaces' lift are `--_light-white`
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

`text-content-inverse` is the colour of text on a solid action or danger fill:
the page itself.

Over a picture a solid dim step reads as a dirty line (a mid-light olive
on a golden frame), so the film hero's separators and its rating plate are
the content colour at an opacity instead (`bg-content/35`, `ring-content/30`, `MOVIE_HERO`):
they take the picture's own colour through them.

Words are dimmed by moving down a content rank, never with opacity, because opacity escapes the contrast proof; opacity is for pictures.

`content-quaternary` is for marks, never words: a separator, an icon, a
placeholder glyph, the underline of a link, a disabled or outside-month day,
and a display numeral of 24px or more. A date, a count, a year or a label is
`content-tertiary` at the least.

Each rank is solved against the worst ground it can sit on, over every hue the
page can take, as a WCAG 2 ratio (APCA stays as a second check on order and
spacing). `tests/contrast.test.ts` proves the numbers; the table below is read
from the same constants (`CONTENT`, `CONTENT_ON_GLASS`) by a test.

<!-- tokens:ranks -->

| Rank                 | Needs on the page | Needs on glass | Page L | Glass L |
| -------------------- | ----------------- | -------------- | -----: | ------: |
| `content`            | 7:1               | 7:1            |      1 |       1 |
| `content-secondary`  | 7:1               | 4.5:1          |  0.842 |    0.88 |
| `content-tertiary`   | 4.5:1             | 4.5:1          |   0.72 |    0.80 |
| `content-quaternary` | 3:1               | 3:1            |   0.58 |    0.68 |

<!-- /tokens:ranks -->

"On the page" is the surface and a resting `fill`. "On glass" is the glass over
a white picture, and a filled row inside it. On a hovered fill (10%) tertiary
falls under 4.5:1 on some pages, so tertiary rises one rank wherever a row
lights up: inside a hovered `.group`, an open one (`aria-expanded`), or the row
a `HighlightGroup` lights (`data-highlighted`), `--color-content-tertiary`
takes secondary's value (content.css). Nothing writes
`group-hover:text-content-secondary` by hand. A test holds both halves:
tertiary misses 4.5:1 there, secondary reaches it.

Text and surfaces name their role and nothing else (the legal page's eyebrow,
`src/app/(legal)/_content/view.tsx`, and a surface at rest):

```tsx
import { TONE } from "@/design/tokens";

<p className={`${TONE.label} text-content-tertiary`}>
  Legal · Updated {updated}
</p>;
<div className="rounded-card bg-fill ring-1 ring-border ring-inset">
  {children}
</div>;
```

### Surfaces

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

"White-ish" is `--_light-white`: the page's hue at L 1, near white. Surfaces
are light breathed onto the dark page, in the page's own hue.

### Elevation

| Level | What                       | Surface                                        | Edge     | Shadow            |
| ----- | -------------------------- | ---------------------------------------------- | -------- | ----------------- |
| 0     | Page                       | `surface`                                      | none     | none              |
| 1     | Card, row, control         | `fill`, or `surface-raised` over another frame | `border` | none              |
| 2     | Dock, menu, tooltip, toast | glass                                          | lit rim  | `shadow-floating` |
| 3     | Modal                      | glass over `scrim`                             | lit rim  | `shadow-floating` |

Depth reads from light. `shadow-raised` is for pictures only.

### Contexts

A custom property resolves where it is declared, so each context declares, in
`src/design/styles/themes/contexts.css`, everything it changes. The order of the file is the
order of precedence: the page's values, then glass, then media, then more
contrast. A context on an inner element wins by being declared on that element;
on one element the later rule wins.

- **Glass** is `:is(.dock-root, .glass, .glass-sheer, .glass-lens)`, and a
  `[data-page-scope]` inside it. It needs no further class.
- **`on-media`** is text and controls on a picture: home's reel and its
  covers. It takes the page's values with tertiary raised and fills a step up.
- **`prefers-contrast: more`** wins over all of them: every rank rises one,
  each in its own context (on glass, secondary keeps glass's 0.88, so text on
  glass that keeps its own tint, such as a thumb or a chosen pill, never reads
  darker than it does without the setting), and the edges of rows, tiles and
  cards (`border`, `border-strong`, `border-control`) go to 35 / 35 / 50%. A
  page control (`glass-control`) adds the `border-control` edge to its rim. The
  text-bearing glass tints turn solid (`surface-overlay`); see section 9.3.

The ranks are one formula, written once on every scope by `npm run tokens`
(`styles/themes/content.css`); a context only turns its lightness knobs
(`--_l2`, `--_l3`, `--_l4`), from `CONTENT` and `CONTENT_ON_GLASS`.

| Role                              | Page         | Glass                           | `on-media`            | `prefers-contrast: more` |
| --------------------------------- | ------------ | ------------------------------- | --------------------- | ------------------------ |
| `content-secondary` L             | 0.842        | 0.88                            | page's                | its context's            |
| `content-tertiary` L              | 0.72         | 0.80                            | = `content-secondary` | = `content-secondary`    |
| `content-quaternary` L            | 0.58         | 0.68                            | = page's tertiary     | = its context's tertiary |
| `fill` / `-hover` / `-pressed`    | 5 / 10 / 15% | 6 / 10 / 14% of `--glass-light` | 10 / 15 / 20%         | page's                   |
| `border` / `-strong` / `-control` | 6 / 11 / 35% | 8 / 12 / 35%                    | page's                | 35 / 35 / 50%            |
| `--_content-ground` chroma        | × 1          | × 0.382                         | × 1                   | its context's            |

Glass is glass over the picture, so its content carries less of the picture's
colour (`--_content-ground` at φ^−2 of the page's chroma) and its edges are the
plain white-ish, without the picture's glow. A control lying on the page (`glass-control`, section 9.4) has no values of its
own: it takes the context's fills.

### Page, layers and the primary action

| Token                  | Value                         | Role                                                                |
| ---------------------- | ----------------------------- | ------------------------------------------------------------------- |
| `bg-surface`           | `--color-surface`             | The page; a curtain over it                                         |
| `bg-scrim`             | surface 45%                   | A control or backdrop laid over a picture; what sits behind a modal |
| `bg-action`            | accent 14% mixed into content | The one action a surface exists for                                 |
| `bg-action-hover`      | action 90%                    |                                                                     |
| `text-content-inverse` | `--color-surface`             | Text on the action, or on a solid accent or danger fill             |
| `--color-focus`        | accent 35% in white           | Keyboard focus: the 2px outline in `base.css` (chapter 7)           |

Floating chrome is not `bg-surface-overlay`; it is the glass material (chapter 9), valued
by the `--glass-*` tokens.

- **`action`** is the submit action (`intent="primary"`), a checked switch track and the
  text caret. A chosen control is never an action.
- **Data marks** use the content ranks: `bg-border-strong` for the track or axis,
  `bg-content-quaternary` / `-tertiary` / `-secondary` for marks, `bg-content` for the current one. A
  progress fill is `bg-content-secondary`.
- **`white` and `black`** are Tailwind's own: real white and black. Product code
  still names roles, not them.
- **Colours in TypeScript** come from `tokens/colour.ts`, for the places a
  class cannot reach: masks, canvas gradients, SVG data URIs and the web
  manifest. `PAGE_NEUTRAL` (#000000) is the page before a picture lights it (the
  web manifest's colours too); `ICON_PLATE` (#0a0a0a) the app icon's tile;
  `AVATAR_PLATE` / `AVATAR_INK` the initial avatar; `MASK_KEEP` (black) a mask's
  opaque stop; `shade(a)` black at an alpha (a mask's fade, a vignette);
  `glare(a)` white at an alpha; `channels(rgb, a)` a colour sampled at
  runtime. ESLint rejects a hex, `rgb(`, `hsl(`
  or `oklch(` in `src/discover`, `src/screen`, `src/social`, `src/motion` and `src/app`.

### Accent: the colour taken from the picture

On film, person, profile and home pages the accent is the page's own colour
made bright (`--_light-vivid`).

1. The accent is the **page's hue** at lightness 0.8, its chroma pushed by φ³
   (4.236) and held to 0.17, so every picture's accent reads at the same
   strength (Lc ≈ 60–73 on the page, `npm test`) and is never a second hue.
2. Page chromes (`MoviePageChrome`, `PersonPageChrome`, the account hero) call
   `useAmbientTheme` with the page picture and the palette the server made
   (`getAmbientPalette`, cached per analysis version and ground).
3. A stage root takes `light`: a picture URL lays that picture's light over the
   page (home's lead, a gallery picture on a film with `lightLinger={0}`),
   `null` hands the page back neutral at once (spotlights, legal).
4. `--color-accent` is `--_light-vivid` mixed into content by `--ambient-presence` (a grey
   picture gives content, a faint one nearly content). Measured, it holds 8–15:1 on the
   page.
5. Without a picture every accent role is the content colour.

| Use                             | Token / value                                                                            |
| ------------------------------- | ---------------------------------------------------------------------------------------- |
| Chosen control                  | `TONE.chosen`: `rim bg-accent-fill ring-accent-border text-accent-content`               |
|                                 | accent 15% fill (20% hover), an accent-tinted ring (white 10% on a grey page),           |
|                                 | text accent 35% into content, and the chosen rim lights                                  |
| `text-accent`, `bg-accent/N`    | `--color-accent`                                                                         |
| A mark lit in the accent        | `TONE.grade`: `bg-accent/15 text-accent ring-accent/25` (a won award), no hover          |
| Text selection                  | accent 30% (`cinema.css`)                                                                |
| A chosen row in a surface       | `rowVariants({ intent: "chosen" })`: `bg-accent/15 ring-accent/25`, hover ring 30        |
| The accent ramp (diary, charts) | `bg-accent/25`, `/40`, `/60` and `bg-accent`: the falling powers 1/φ³ … 1, rounded to 5% |

The framework writes the palette on `<html>`, which restyles every element
(~12ms per write on a detail page). It is written when the picture changes,
never per frame.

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

The signals are one chord in five hues, solved to one contrast
(`signal()` in `src/design/tokens/colour.ts`): each takes its hue, the
system's vivid chroma (`VIVID`, 0.17, or the sRGB gamut's edge where a hue
holds less) and the lightness at which it reaches **Lc 60** on the page
(`SIGNAL_LC`), comfortably under fluent reading (90). So a lit heart, a lit
eye and a lit star weigh the same, and none outshouts the accent, which sits at
the same chroma. Across every page a picture can give each stays within 6 Lc of
60; an unlit star is about 1.5:1 on purpose, and sits beside a lit one or a
number. A state that is
on lights its icon in its colour: `text-liked`, `text-watched` and
`text-listed` are those colours.

Danger takes the accent's steps: text `text-danger`; a soft button `TONES.danger`
(`bg-danger/15 ring-danger/25`, hover `20 / 30`); a destructive action armed for
a second press `TONES.armed` (`bg-danger text-content-inverse`). Confirmations go
through `useConfirm` (a dock HUD), so `armed` is rarely needed.

### The room's atmosphere

The room itself falls from light to dark, the way the iOS app's room does:
`--_light-fall` (`html::before`, fixed to the screen,
`src/design/styles/base.css`)
runs from `--_light-fall-top` through `--_light-fall-middle` at 40% of the screen to
`--_light-fall-foot`, and stays put while the page scrolls, so the picture's colour
is there on every screen, not only the first. All three come from one colour,
`--_light-tint`: the warmed page's hue (`--_light-ground`) at L 0.58, its chroma ×1.85 held to 0.06–0.12.
The fall is that tint in black at 50%, 38% and 26%, folded into the page by
`--_light-presence`, so a grey picture, or none, leaves the plain page (its foot
at 0.8× the page's lightness and chroma). The body draws no colour of its own,
only the glows below, so nothing covers the fall.

| Token                  | Value                                              |
| ---------------------- | -------------------------------------------------- |
| `--_light-tint`        | page hue, L 0.58, C = clamp(0.06, c × 1.85, 0.12)  |
| `--_light-fall-top`    | tint 50% in black, by presence into the page       |
| `--_light-fall-middle` | tint 38% in black, by presence into the page       |
| `--_light-fall-foot`   | tint 26% in black, by presence into the page × 0.8 |
| `--_light-fall`        | top 0% → middle 40% → foot 100%                    |

On top of the fall, `--_light-pool`, the
body's background, lays the ambient's top, left and right region glows onto the
ground as radial light. The top glow is at the rim key (φ^−4, 14.6%), the sides
a golden section under it (φ^−5, 9%), each times `--_light-presence`. It is drawn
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
of it below the hero. Two layers draw it (`backdrop.tsx`): the
picture dissolves into its own foot, the colours of its lower quarter read in
twelve columns (`Spill`, same file), and the foot carries
on below the hero into the ground. Each layer's alpha is solved so that
together they follow the fall exactly, so no layer hands over with a bend the
eye reads as a line. The tall hero has no side fades, which would bend the
fall at the corners. The lens loses the foot too: the projector is sharp down
to 40% of the frame and out of focus to 0.6 of its defocus by the bottom
edge (`TALL_FOOT`, `design/primitives/backdrop.tsx`), so
the picture's detail has dissolved into its own colour before the mask lets
it go, instead of sharp detail being cut by a fade. As the page scrolls the
foot drains with the picture: it keeps its brightness and takes the page's
hue.

The projector prints every picture at one exposure
(`src/motion/webgl/gl.ts`): a picture whose mean light is over the key
(0.3) is printed down toward it by a square root, never more than to 0.8, and
a darker one is left as it is; its highlights then roll off on a shoulder
from 0.72 instead of clipping to white. The spill takes the same gain, so the
foot is as bright as the picture where it lets go. The bloom's warm share
falls as the picture's own warmth rises, and the bloom itself falls with the
exposure. Behind the words of a tall hero the projector lays a scrim, a soft
shade centred 70% down the frame that takes up to 24% of the light and
nothing at its edge (`TALL_SCRIM`, same file).

## 3.2 Opacity

Opacity moves in steps of 5%, for colour (`bg-accent/15`) and for elements.

| Case                      | Value                           |
| ------------------------- | ------------------------------- |
| Disabled                  | `opacity-50` (`STATE.disabled`) |
| A picture link, hovered   | `opacity-80`                    |
| An idle picture in a list | Rests at 70, comes up to 100    |

Theme variables may sit off the 5% grid (borders 6/11/35%) because they
are solved or tuned in `styles/themes/`; call sites never do.

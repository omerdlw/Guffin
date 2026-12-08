# 5. Shape, space and depth

Corners, control heights, spacing, the page frame, depth and stacking. Most
lengths are pitches on the type scale's root; the few set by hand are listed as
fixed constants (section 5.4).

**Source of truth:** `src/design/styles/tokens/`,
`src/design/tokens/shape.ts`, `src/design/tokens/layout.ts`,
`src/design/tokens/deal.ts`, `src/design/tokens/pages.ts`.

## 5.1 Radius

Corners are named by what they round. CSS `--radius-*` in `styles/tokens/`;
the TypeScript mirror is `RADIUS` in `tokens/shape.ts` (for props that
take a number and inline styles). `npm test` fails when the two, or this table,
drift apart.

| Token           | px  | Pitch | p    | For                                                  |
| --------------- | --- | ----- | ---- | ---------------------------------------------------- |
| `rounded-mark`  | 3   | −29   | 4.6  | A data mark: chart bar, calendar cell                |
| `rounded-thumb` | 10  | −8    | 15.3 | Thumbnails, logos, small posters; a row's end button |
| `rounded-inset` | 12  | −5    | 18.3 | A card (18) less a tile's 6px padding                |
| `rounded-tile`  | 14  | −2    | 21.4 | List rows; a select's small option                   |
| `rounded-card`  | 18  | +2    | 27.5 | Cards, carousels, menu options, tooltips, buttons    |
| `rounded-panel` | 24  | +7    | 36.7 | Cast cards, review cards                             |
| `rounded-sheet` | 29  | +10   | 44.3 | The poster, the context menu, a pill select's menu   |
| `rounded-shell` | 32  | +12   | 48.9 | The dock and the modal                               |
| `rounded-full`  | —   | —     | —    | Pills, tabs, avatars, round buttons                  |

`p` is how far a corner reaches along an edge (see the curve below). A box needs
at least `2p` on each side; `scripts/corner-sweep.mjs` finds the ones that do not.

**Corners are pitches.** A radius is the type scale's 16px root moved n
semitones, `16 · 2^(n/12)`, to the pixel (`RADIUS_PITCH` in `shape.ts`), the
same equal temperament the type steps use. So a card (+2) rounds at a whole tone
over the root, a panel (+7) a fifth, the shell (+12) an octave, and a corner
sits in tune with the text and controls it holds. `inset` (−5) still is
`nested(card, 6)`: the pitch and the parallel curve agree to the pixel.

Tailwind's radii and arbitrary ones are off; `rounded-none` and
`rounded-[inherit]` remain.

**Corners are continuous.** Every `rounded-*` corner is a continuous-curvature
corner (iOS `.continuous`, Figma corner smoothing): curvature ramps from zero
along the edge, holds `1/r` on a short circular arc, and ramps back. One
formula, in `tokens/corner.ts`, per corner of radius `r` and smoothing
ξ = 0.528:

```
p = (1 + ξ) · r        the corner reaches p back along each edge
θ = 90° · (1 − ξ)      the circular arc's sweep (radius r, centred as the circle's was)
β = 45° · ξ            the tangent angle where the cubic meets the arc
```

Each side is a cubic whose first three points are collinear (κ = 0 where the
edge ends) and whose last handle is solved so κ = `1/r` where it meets the arc:
G2 at every joint. The arc keeps the circle's diagonal depth, so token values
do not change, and the smoothed corner lies inside the circle everywhere.
`nested` stays `outer − padding` (`nestedGap` in `corner.ts`: under 0.05px for
every pair in use).

`npx tsx scripts/gen-corner-css.ts` writes `styles/tokens/corner.css` from
`cornerCss()` (a test holds the two together). Per token and side it defines
`--corner-<token>`, an open `clip-path: shape()` that cuts only the four
corner wedges, and `--corner-<token>-ring-<w>`, the band between the outline
and the outline inset by `w` (1 and 1.5px, the rim widths). `rounded-<token>`
keeps its `border-radius` (the fallback, and what shadows and the glass read)
and adds the clip under `@supports (clip-path: shape(...))`. Browsers without
`shape()` (before Safari 18.4, Chrome 135, Firefox 148) keep circular corners.
A radius that is not a token (nested, computed) uses `cornerStyle(r)`; a
hand-drawn clip uses `cornerPath` or `cornerSvg`. `rounded-full` stays a true
semicircle.

**Edges follow the same curve.** Because the clip trims the element and its
pseudo-elements: the rim (`.liquid::after`, `.rim`) is a full-size `::after`
clipped to the ring band; `ring-1 ring-inset` on a `rounded-*` host is painted
by an `::after` on the same band (its colour is still `ring-<colour>`); the
control bevel is a 1px top gradient the clip trims, and focus tints the rim.
Outer shadows are still `box-shadow`: the clip is open outside the box, so they
paint, round, under the glass.

**Nested frames keep their curves parallel.** The inner radius is the outer one
minus the padding between them: `nested(outer, padding)`. A card of 18 with
`p-1.5` holds 12 (`rounded-inset`).

```ts
import { nested, RADIUS } from "@/design/tokens";

// src/screen/detail/people.tsx: a card 6px inside the shell.
const CARD_RADIUS = nested(RADIUS.shell, 6); // 26
```

**A carousel's ends wear its cards' corners.** The track clips its picture band
to the radius of the first card's frame, so a card scrolled half out is cut
along a curve equal to its own. Captions under the frames stay square.

## 5.2 Control geometry

Every interactive block sits on one height ladder, so controls side by side
share a baseline and a centre line. A rung fixes the whole box: height, inline
padding, gap, glyph and type step travel together (`BUTTON.root` in
`button.tsx`).

| Size     | Height class       | px  | Pitch | Padding | Gap | Type      | For                                       |
| -------- | ------------------ | --- | ----- | ------- | --- | --------- | ----------------------------------------- |
| `xs`     | `h-control-xs`     | 24  | +7    | 10      | 4   | `label`   | Badges, inline chips                      |
| `sm`     | `h-control-sm`     | 32  | +12   | 14      | 6   | `meta`    | Compact toolbars, media controls          |
| `chrome` | `h-control-chrome` | 36  | +14   | 16      | 8   | `control` | Dock and modal chrome; a row's end action |
| `md`     | `h-control-md`     | 40  | +16   | 16      | 8   | `control` | The default; menu items; toasts           |
| `lg`     | `h-control-lg`     | 48  | +19   | 20      | 10  | `body`    | Hero actions, touch-first rows            |

The heights are pitches too (`CONTROL_PITCH`): xs a fifth over the root, sm the
octave, then a whole tone, a whole tone and a minor third.

A square control is `size-control-*` (`<Button icon>` adds it and drops the
padding). Fields (`Input`) take `sm md lg`; selects and segmented controls
`sm md`. A height off the ladder (`h-7`, `h-9`, `h-11`) on a control is a bug;
on an avatar, a picture or a mark it is not a control and is free.

Fields step off the type column: `Input` is sm `type-meta` 12px in, md
`type-body` 16px in, lg `type-body` 20px in; a select's trigger sm `type-meta`
12px in, md `type-body` 14px in. Typed text reads at body size, a label at
control size. The segmented control has one size: `h-control-sm`, a pill,
`width` `fit` or `fill`.

Glyphs: 16px in a control (`glyph16`), 20px by default (`Icon`), 18px on
carousel arrows, 12px in a segmented control.

## 5.3 Spacing

Tailwind's 4px spacing scale is in use for padding and gaps. Two named sets sit
beside it (`styles/tokens/`, `@theme static`):

| Token                     | px                                                                      | For                                                                                                                                                   |
| ------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fib-1` … `fib-7`         | 5, 8, 13, 21, 34, 55, 89                                                | Fibonacci rhythm, `fib-k` = F(k + 4) (`gap-fib-5`, `p-fib-3`): pages written on the golden ratio                                                      |
| `dock-shelf`              | 96                                                                      | The dock's shelf card (`min-h-dock-shelf`)                                                                                                            |
| `swell`                   | 5                                                                       | A field's swell as it takes focus                                                                                                                     |
| `hair`                    | 3                                                                       | The finest gap: calendar cells and strip bars (`gap-hair`)                                                                                            |
| `scroll-xs` … `scroll-xl` | min(44dvh, 20rem), min(52dvh, 24rem), min(56dvh, 26rem / 28rem / 34rem) | How tall a scrolling block in a dock surface grows (`max-h-scroll-md` on `SURFACE_SCROLL`): review text, prose, lists, the order list, search results |
| `menu`, `menu-tall`       | min(16rem / 20rem, `--select-room`)                                     | A select menu's height (`@theme inline`, so the room is read on the menu)                                                                             |

**Measures and ratios** (`@theme`):

| Token            | Value  | For                                                      |
| ---------------- | ------ | -------------------------------------------------------- |
| `max-w-copy`     | 40ch   | A paragraph of page copy                                 |
| `max-w-quote`    | 44ch   | A quote set at heading size                              |
| `max-w-synopsis` | 46ch   | A film's synopsis beside its picture                     |
| `max-w-legal`    | 52ch   | Legal prose                                              |
| `max-w-article`  | 62ch   | Long prose (`PROSE_BOX`)                                 |
| `max-w-prose`    | 65ch   | A review or list description                             |
| `aspect-poster`  | 2 / 3  | A poster: a fifth, stood up                              |
| `aspect-video`   | 16 / 9 | A still or backdrop (Tailwind's): the just minor seventh |
| `aspect-banner`  | 2 / 1  | A wide banner (the list picker's cover): the octave      |

Shared sizes that CSS reads go in `@theme static`: Tailwind v4 drops a custom
property declared on a class inside `@layer components` while keeping its
`var()` uses.

## 5.4 Page layout

`src/design/tokens/layout.ts` (frame and text) and `pages.ts` (per page):

| Export                                            | What                                                                                                                                                                                         |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PAGE_CLASS`                                      | Full height, bottom padding = dock height + 2rem                                                                                                                                             |
| `CONTAINER_CLASS`                                 | `max-w-6xl`, gutters 16 / 24 / 32px, no scroll anchoring                                                                                                                                     |
| `FILM_CONTAINER_CLASS`                            | The film page (detail and reviews): the same frame at `max-w-5xl`, 1024px                                                                                                                    |
| `pageBodyClass(true)` overlap                     | Pulls the body up over the hero: −128 / −192 / −256 / −288px; `tall`: up to the full hero, `max(30–40rem, 100svh − 4rem)`; `"short"`: −192 / −256                                            |
| `COLUMNS_CLASS`                                   | The detail page: one column, the header over the main views                                                                                                                                  |
| `pageBodyClass(hasBackdrop, tall)`                | A single stacked column with the page rhythm                                                                                                                                                 |
| `HEADER_CLASS`, `MAIN_COLUMN_CLASS`, `VIEW_CLASS` | The header and the main column                                                                                                                                                               |
| `HERO_HEADER_CLASS`                               | A hero page (the film's): the header centred                                                                                                                                                 |
| `MOVIE_HERO`                                      | The film's hero: facts, plate, scores, pills, friends, tagline, synopsis, credits block                                                                                                      |
| `PERSON_HERO`                                     | The person's hero, the film's sibling: round portrait (144 / 232px, `w-36 lg:w-58`), name, life line, career figures, profiles; the strip under it, the full-width biography, the four roles |
| `PROFILE_HERO`                                    | The profile's hero: one short head on every tab (avatar, name, figures, bio); `bare` clears the fixed tabs when there is no picture; the favourites row                                      |
| `PROFILE_SHELF` / `PROFILE_SHELF_SIZES`           | Every profile tab's poster wall: 3 across a phone, 4 on a tablet, 6 across the page; its image sizes                                                                                         |
| `COMPANY_HERO`                                    | The company's hero, the film's sibling: logo in its own colours (name in display type without one), place and parent, figures (Films, Since, Seen), the intro, the catalogue grid            |
| `STUDIO`                                          | Company tiles on a film: logo box in its own colours, plate-logo screen; the catalogue's column width                                                                                        |
| `DEAL`, `DEAL_ITEM`, `<Carousel deal>`            | A row dealt by its own width (below)                                                                                                                                                         |
| `TILE_GRID`, `tileGridItem(i, n)`                 | Tiles 2 / 3 / 4 across; a short last row shares its whole width, no hole                                                                                                                     |

The vertical rhythm between blocks is `gap-10 sm:gap-12 lg:gap-16`: sections
are parted by room, not by boxes or lines.

**The frame is on the pitch.** The page's own lengths are the 16px root moved n
semitones, on the 4px grid Tailwind writes them in (`PAGE_PITCH`;
`tests/design.test.ts` reads the classes back and holds them):

| Length                | px                             | Pitch                    |
| --------------------- | ------------------------------ | ------------------------ |
| Gutters               | 16 / 24 / 32                   | 0, +7, +12               |
| Rhythm between blocks | 40 / 48 / 64                   | +16, +19, +24            |
| `OVERLAP`             | 128 / 192 / 256 / 288          | +36, +43, +48, +50       |
| Short hero / overlap  | 256 / 288 / 384 over 192 / 256 | +48, +50, +55 / +43, +48 |
| Dock clearance        | 128                            | +36                      |

The rhythm starts on the control ladder's md and lg and opens to two octaves
on a wide screen, so the sections breathe.

**Fixed constants.** These stay as chosen, on purpose: they are set by the eye
and the hand, not by the series, and are not to be pulled onto a pitch.

| Constant                                        | Value                        | Why fixed                                                            |
| ----------------------------------------------- | ---------------------------- | -------------------------------------------------------------------- |
| Container (`max-w-6xl`)                         | 1152px                       | Ergonomic: the widest a page reads comfortably at; +74 would be 1149 |
| Tall hero (`max(30rem…40rem, 100svh − 4rem)`)   | 480–640px or the screen      | Ergonomic: the film's hero fills the first screen                    |
| Reading measures (`max-w-copy` … `max-w-prose`) | 40, 44, 46, 52, 62, 65ch     | Typographic: a measure is counted in characters, not pixels          |
| Control padding and gap                         | 10/14/16/16/20, 4/6/8/8/10px | Ergonomic: set per rung for the glyph and label inside               |

**Golden grids.** A two-column grid splits `1fr : 1.618fr`, so its minor column
is `(W − gap) / φ²` and its major `(W − gap) / φ`, whatever the width: the
home reel (copy major, from lg) and the guest panel (copy minor, from lg). The reel's logo fills its column
(`max-w-full`) and its skeleton is the column over φ.

**Dealing.** A row of cards takes as many as its own width holds, by one formula
(`DEAL`, `deal.ts`):

```text
gap(W)  = snap(W / φ⁸, 4)
n(W)    = max(least, ⌊(W + gap) / (min + gap)⌋)
card(W) = (W − (n − 1) · gap) / n
```

A poster's `min` is F(12) = 144px with at least three in a row; a still's is
F(13) = 233px, one golden step up. `dealCss()` writes the steps as container
queries into `deal.css` (CSS cannot yet divide a length by a length
everywhere); `<Carousel deal="poster">` with `DEAL_ITEM` slides, or a
`deal-poster` > `deal-row` > `deal-item` row in a skeleton. On a movie page:

| Row width          | Gap | Posters | Stills  |
| ------------------ | --- | ------- | ------- |
| 343 (phone)        | 8   | 3 × 109 | 1 × 343 |
| 592 (sm)           | 12  | 3 × 189 | 2 × 290 |
| 720 (md)           | 16  | 4 × 168 | 2 × 352 |
| 640 (lg, main col) | 12  | 4 × 151 | 2 × 314 |
| 672 (xl, main col) | 16  | 4 × 156 | 2 × 328 |

The home rows keep their own `ROW_ITEM_CLASS`.

## 5.5 Depth and stacking

Tailwind's shadows are switched off. Depth has these cues and nothing else:

| Cue               | What it draws                                                 | On                                |
| ----------------- | ------------------------------------------------------------- | --------------------------------- |
| Glass             | The liquid material: tint, rim, bend, frost (chapter 9)       | Everything that floats            |
| Ring              | `ring-1 ring-inset ring-edge*`                                | Fills, fields, buttons            |
| `lift`            | A layer's fall onto the page: a tight and a long black shadow | Floating layers                   |
| `--liquid-shadow` | Three black shadows: tight, middle and long                   | Layers that are not `liquid-flat` |

Cards, tiles, pictures and marks never lift.

Tailwind's blur scale is switched off too. The one static blur is `blur-wash`
(24px): a picture washed into a soft field behind something (the list picker's
cover). An animated blur comes only through `rise`.

**Stacking** uses `Z_INDEX` (`tokens/shape.ts`) only. An ESLint rule
rejects `z-30` and above and `z-[…]` in class strings; `z-0/10/20` are free for
local stacking.

| Layer                        | z         |
| ---------------------------- | --------- |
| Dock backdrop / dock         | 100 / 110 |
| Toasts                       | 120       |
| Modal backdrop / modal       | 130 / 140 |
| Select menu                  | 150       |
| Loading / error overlay      | 160 / 170 |
| Context menu backdrop / menu | 180 / 190 |
| Tooltip                      | 200       |

On the page: a UI element 10, a page's fixed section nav (the profile's
tabs, `PAGE_NAV`) 90, over the hero and under the dock; the page-controls
rail sits at the dock's 110. Inside the dock and the modal: card background 0,
content, stack, breadcrumbs and surface controls 10, badge 20, media 30,
surface popover 30; modal frame 1, sticky header 10. Two recipes
write a literal z (`z-150` on the select menu, `z-200` on the tooltip) under an
ESLint exemption that names the `Z_INDEX` entry it mirrors
(`-- Z_INDEX.SELECT`); `npm test` checks the two still agree.

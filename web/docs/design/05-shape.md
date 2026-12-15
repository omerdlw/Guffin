# 5. Shape, space and depth

Corners, control heights, spacing, the page frame, depth and stacking. Every
length here is chosen by eye and written down once, as a plain number in
TypeScript; `npm run tokens` writes the stylesheets and the tables below from
those numbers, and `npm test` fails when either drifts.

**Source of truth:** `src/design/styles/tokens/`,
`src/design/tokens/shape.ts`, `src/design/tokens/layout.ts`,
`src/design/tokens/deal.ts`, `src/design/tokens/pages.ts`.

## 5.1 Radius

Corners are named by what they round. `RADIUS` in `tokens/shape.ts` holds
them in px (for props that take a number and inline styles); `npm run tokens`
writes `--radius-*` into `styles/tokens/shape.css` and the px column below.

<!-- tokens:radius -->

| Token           | px  | For                                                             |
| --------------- | --- | --------------------------------------------------------------- |
| `rounded-mark`  | 3   | A data mark: chart bar, calendar cell                           |
| `rounded-thumb` | 10  | Thumbnails, logos, small posters; a field's or confirm's button |
| `rounded-inset` | 12  | A card (18) less a tile's 6px padding                           |
| `rounded-tile`  | 14  | List rows; a select's small option                              |
| `rounded-card`  | 18  | Cards, carousels, menu options, tooltips, buttons               |
| `rounded-panel` | 24  | Cast cards, review cards, a pill select's menu                  |
| `rounded-sheet` | 29  | The poster, the context menu                                    |
| `rounded-shell` | 32  | The dock and the modal                                          |
| `rounded-full`  | —   | Pills, tabs, avatars, round buttons                             |

<!-- /tokens:radius -->

The values climb by eye, not by a series. One relation is held by a test:
`inset` is `nested(card, 6)`, a card less a tile's padding.

Tailwind's radii and arbitrary ones are off; `rounded-none` and
`rounded-[inherit]` remain.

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
padding, gap, glyph, type step and corner travel together (`CONTROL_BOX` in
`tokens/shape.ts`, read by `BUTTON.root`, `INPUT.field`, `SELECT.trigger`, the
switch and the segmented control). The table is written from `CONTROL_BOX`.

<!-- tokens:control -->

| Size | Height class   | px  | Padding | Gap | Type       | Icon | Radius  | For                                              |
| ---- | -------------- | --- | ------- | --- | ---------- | ---- | ------- | ------------------------------------------------ |
| `xs` | `h-control-xs` | 24  | 10      | 4   | `caption`  | 12   | `thumb` | Badges, inline chips                             |
| `sm` | `h-control-sm` | 32  | 12      | 6   | `footnote` | 14   | `inset` | Compact toolbars, media controls                 |
| `md` | `h-control-md` | 40  | 16      | 8   | `body`     | 16   | `card`  | The default; menu items; carousel arrows; toasts |
| `lg` | `h-control-lg` | 48  | 20      | 10  | `callout`  | 20   | `card`  | Hero actions, touch-first rows                   |

<!-- /tokens:control -->

A square control is `size-control-*` (`<Button icon>` adds it and drops the
padding). Fields (`Input`) take `sm md lg`, selects `sm md`. A height off the ladder (`h-7`, `h-9`, `h-11`) on a control is a bug, with one exception: the dock's
and the modal's own 36px buttons (`CHROME` in `dock/theme.ts`). On an avatar, a picture or a mark it is not a control and is free.

Fields step off the type column: `Input` is sm `text-footnote` 12px in, md
`text-body` 16px in, lg `text-body` 20px in; a select's trigger sm `text-footnote`
12px in, md `text-body` 14px in. Typed text and a label read at body size. The segmented control is a pill on a
`CONTROL_BOX` rung (every page uses `sm`), `width` `fit` or `fill`; its
skeleton reads the same rung, so its tabs take the live control's padding and
type. The switch is a 72×32 track (`sm`) with a 44×28 knob.

Glyphs: a control's icon takes its rung's size (the Icon column above), 16px in
a select (`glyph16`), 18px on carousel arrows, 12px in a segmented control and
20px by default (`Icon`).

## 5.3 Spacing

Tailwind's 4px spacing scale is used for padding and gaps; there is no second
scale beside it. A few named heights sit with it (`styles/tokens/`,
`@theme static`):

| Token                    | Value                                | For                                                                                                                                                   |
| ------------------------ | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scroll-sm`, `scroll-lg` | min(52dvh, 24rem), min(56dvh, 34rem) | How tall a scrolling block in a dock surface grows (`max-h-scroll-sm` on `SURFACE_SCROLL`): review text, prose, lists, the order list, search results |
| `menu`                   | min(20rem, `--select-room`)          | A select menu's height (`@theme inline`, so the room is read on the menu)                                                                             |

A glass swell grows 5px past its box, so a container that clips overflow keeps
5px of room: `SWELL_CLIP` (`overflow-clip [overflow-clip-margin:5px]`).

**Measures and ratios** (`@theme`):

| Token                  | Value  | For                                                           |
| ---------------------- | ------ | ------------------------------------------------------------- |
| `max-w-measure`        | 62ch   | Long reading: prose, a review, a list description, legal      |
| `max-w-measure-narrow` | 44ch   | A short block: page copy, a quote, a synopsis beside a poster |
| `aspect-poster`        | 2 / 3  | A poster                                                      |
| `aspect-video`         | 16 / 9 | A still or backdrop (Tailwind's)                              |
| `aspect-banner`        | 2 / 1  | A wide banner (the list picker's cover)                       |

Shared sizes that CSS reads go in `@theme static`: Tailwind v4 drops a custom
property declared on a class inside `@layer components` while keeping its
`var()` uses.

## 5.4 Page layout

`src/design/tokens/layout.ts` (frame and text) and `pages.ts` (class sets
more than one feature shares). A set only one feature reads lives in that
feature's `classes.ts`: `HOME` (`discover/home`), `SPOTLIGHT`
(`discover/top-100`), `COMPANY_HERO` (`screen/company`), `ACCOUNT_HERO` and
`BACK_ICON_GHOST` (`social/account`), `FOLLOW_BUTTON(_GHOST)`
(`social/follows`). A test fails when a `pages.ts` export has one feature
reading it.

| Export                                            | What                                                                                                                                                                                         |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PAGE_CLASS`                                      | Full height, bottom padding 128px (`pb-32`); `<DockClear extra="2rem" />` raises it to the dock's height + 2rem                                                                              |
| `CONTAINER_CLASS`                                 | `max-w-6xl`, gutters 16 / 24 / 32px, no scroll anchoring                                                                                                                                     |
| `FILM_CONTAINER_CLASS`                            | The film page (detail and reviews): the same frame at `max-w-5xl`, 1024px                                                                                                                    |
| `pageBodyClass(true)` overlap                     | Pulls the body up over the hero: −128 / −192 / −256 / −288px; `tall`: up to the full hero, `max(30–40rem, 100svh − 4rem)`; `"short"`: −192 / −256                                            |
| `COLUMNS_CLASS`                                   | The detail page: one column, the header over the main views                                                                                                                                  |
| `pageBodyClass(hasBackdrop, tall)`                | A single stacked column with the page rhythm, pulled up as above when there is a backdrop                                                                                                    |
| `HEADER_CLASS`, `MAIN_COLUMN_CLASS`, `VIEW_CLASS` | The header and the main column                                                                                                                                                               |
| `HERO_HEADER_CLASS`                               | A hero page (the film's): the header centred                                                                                                                                                 |
| `MOVIE_HERO`                                      | The film's hero: facts, plate, scores, pills, friends, tagline, synopsis, credits block                                                                                                      |
| `PERSON_HERO`                                     | The person's hero, the film's sibling: round portrait (144 / 232px, `w-36 lg:w-58`), name, life line, career figures, profiles; the strip under it, the full-width biography, the four roles |
| `ACCOUNT_SHELF` / `ACCOUNT_SHELF_SIZES`           | Every profile tab's poster wall: 3 across a phone, 4 on a tablet, 6 across the page; its image sizes                                                                                         |
| `DETAIL`, `REVIEW_POSTER`, `POSTER_FRAME`         | The detail page's class set (also read by the company, person and home pages); a review's poster width; the 2:3 frame sized from its width                                                   |
| `STUDIO`                                          | Company tiles on a film: logo box in its own colours, plate-logo screen; the catalogue's column width                                                                                        |
| `DEAL`, `DEAL_ITEM`, `<Carousel deal>`            | A row dealt by its own width (below)                                                                                                                                                         |
| `TILE_GRID`, `tileGridItem(i, n)`                 | Tiles 2 / 3 / 4 across; a short last row shares its whole width, no hole                                                                                                                     |

The vertical rhythm between blocks is `gap-10 sm:gap-12 lg:gap-16`: sections
are parted by room, not by boxes or lines.

**The page frame** is written in Tailwind's 4px steps in `tokens/layout.ts`:

| Length                | px                             |
| --------------------- | ------------------------------ |
| Gutters               | 16 / 24 / 32                   |
| Rhythm between blocks | 40 / 48 / 64                   |
| `OVERLAP`             | 128 / 192 / 256 / 288          |
| Short hero / overlap  | 256 / 288 / 384 over 192 / 256 |
| Dock clearance        | 128                            |

The rhythm starts on the control ladder's md and lg and opens on a wide
screen, so the sections breathe.

**Fixed constants.** Every length is chosen; these are the ones most worth
naming, because a series would pull them somewhere worse.

| Constant                                        | Value                    | Why fixed                                                   |
| ----------------------------------------------- | ------------------------ | ----------------------------------------------------------- |
| Container (`max-w-6xl`)                         | 1152px                   | Ergonomic: the widest a page reads comfortably at           |
| Tall hero (`max(30rem…40rem, 100svh − 4rem)`)   | 480–640px or the screen  | Ergonomic: the film's hero fills the first screen           |
| Reading measures (`max-w-copy` … `max-w-prose`) | 40, 44, 46, 52, 62, 65ch | Typographic: a measure is counted in characters, not pixels |
| Control padding and gap                         | 10/12/16/20, 4/6/8/10px  | Ergonomic: set per rung for the glyph and label inside      |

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

| Cue              | What it draws                                                   | On                     |
| ---------------- | --------------------------------------------------------------- | ---------------------- |
| Glass            | The liquid material: tint, rim, bend, frost (chapter 9)         | Everything that floats |
| Ring             | `ring-1 ring-inset ring-border*`                                | Fills, fields, buttons |
| `shadow-raised`  | A picture's fall onto the page: a tight and a long black shadow | Pictures only          |
| `--glass-shadow` | Three black shadows: tight, middle and long                     | Glass that is not flat |

Cards, tiles, pictures and marks never lift.

Tailwind's blur scale is switched off too (`--blur-*`), so there is no
`blur-*` or `backdrop-blur-*` class. The glass material carries its own frost
(`--glass-frost`, chapter 9), and the one animated blur is the entrance's
(`--enter-blur`, chapter 6).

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

On the page: a UI element 10, the film grain over a page (`GRAIN`) 80, a page's fixed
section nav (the profile's tabs, `PAGE_NAV`) 90, over the hero and under the dock; the page-controls
rail sits at the dock's 110. Inside the dock and the modal: card background 0,
content, stack, breadcrumbs and surface controls 10, badge 20, media 30,
surface popover 30; modal frame 1, sticky header 10. Two recipes
write a literal z (`z-150` on the select menu, `z-200` on the tooltip) under an
ESLint exemption that names the `Z_INDEX` entry it mirrors
(`-- Z_INDEX.SELECT`); `npm test` checks the two still agree.

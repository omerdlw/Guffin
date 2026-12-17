# 5. Shape, space and depth

Every length is chosen by eye and written once, as a number in TypeScript.
`npm run tokens` writes the stylesheets and the generated tables below;
`npm test` fails when either drifts.

**Source of truth:** `src/design/styles/tokens/`,
`src/design/tokens/shape.ts`, `src/design/tokens/layout.ts`,
`src/design/tokens/deal.ts`, `src/design/tokens/pages.ts`.

## 5.1 Radius

Corners are named by what they round. `RADIUS` (`tokens/shape.ts`, px) feeds
numeric props, inline styles and `--radius-*` in `styles/tokens/shape.css`.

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

The values climb by eye, not by a series. Tailwind's and arbitrary radii are
off; `rounded-none` and `rounded-[inherit]` remain.

**Nested frames keep their curves parallel.** The inner radius is the outer
one less the padding between them: `nested(outer, padding)`. A test holds
`inset` at `nested(card, 6)`.

```ts
import { nested, RADIUS } from "@/design/tokens";

const CARD_RADIUS = nested(RADIUS.shell, 6);
```

(`src/screen/detail/people.tsx`: a card 6px inside the shell, 26px.)

**A carousel's ends wear its cards' corners.** The track clips its picture
band to the first card frame's radius, so a card scrolled half out is cut
along its own curve; captions stay square.

## 5.2 Control geometry

Every interactive block sits on one height ladder, so controls side by side
share a baseline. A rung fixes the whole box: height, padding, gap, glyph,
type and corner (`CONTROL_BOX`, read by `BUTTON.root`, `INPUT.field`,
`SELECT.trigger`, the switch and the segmented control).

<!-- tokens:control -->

| Size | Height class   | px  | Padding | Gap | Type       | Icon | Radius  | For                                              |
| ---- | -------------- | --- | ------- | --- | ---------- | ---- | ------- | ------------------------------------------------ |
| `xs` | `h-control-xs` | 24  | 10      | 4   | `caption`  | 12   | `thumb` | Badges, inline chips                             |
| `sm` | `h-control-sm` | 32  | 12      | 6   | `footnote` | 14   | `inset` | Compact toolbars, media controls                 |
| `md` | `h-control-md` | 40  | 16      | 8   | `body`     | 16   | `card`  | The default; menu items; carousel arrows; toasts |
| `lg` | `h-control-lg` | 48  | 20      | 10  | `callout`  | 20   | `card`  | Hero actions, touch-first rows                   |

<!-- /tokens:control -->

- A square control is `size-control-*` (`<Button icon>` adds it and drops the
  padding).
- `Input` and a select's trigger take every rung, its padding and type
  included.
- The segmented control is a pill on a rung (default and every page: `sm`),
  `width` `fit` or `fill`; its skeleton reads the same rung.
- The switch is a 72×32 track (`sm`) with a 44×28 knob.
- A height off the ladder (`h-7`, `h-9`, `h-11`) on a control is a bug,
  except the dock's and modal's own 36px buttons (`CHROME` in
  `dock/theme.ts`). Avatars, pictures and marks are not controls.

Glyphs take their rung's Icon size. Elsewhere: 16px in a select (`glyph16`),
18px on carousel arrows, 12px in a segmented control, 20px by default
(`Icon`).

## 5.3 Spacing

Padding and gaps use Tailwind's 4px scale, and no other. A few named heights
sit beside it (`styles/tokens/shape.css`):

| Token                    | Value                                     | For                                                                                                                         |
| ------------------------ | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `scroll-sm`, `scroll-lg` | min(52dvh, 24rem), min(56dvh, 34rem)      | How tall a scrolling block in a dock surface grows (`max-h-scroll-sm` beside `SURFACE_SCROLL`): review text, lists, results |
| `menu`                   | min(20rem, the select's available height) | A select menu's height (`@theme inline`, so the room is read on the menu)                                                   |

Shared sizes that CSS reads go in `@theme static`: Tailwind v4 drops a custom
property declared on a class in `@layer components` but keeps its `var()`
uses. A glass swell grows 5px past its box, so a clipping container keeps 5px
of room: `SWELL_CLIP`.

**Measures and ratios** (`@theme`):

| Token                  | Value  | For                                                           |
| ---------------------- | ------ | ------------------------------------------------------------- |
| `max-w-measure`        | 62ch   | Long reading: prose, a review, a list description, legal      |
| `max-w-measure-narrow` | 44ch   | A short block: page copy, a quote, a synopsis beside a poster |
| `aspect-poster`        | 2 / 3  | A poster                                                      |
| `aspect-video`         | 16 / 9 | A still or backdrop (Tailwind's)                              |
| `aspect-banner`        | 2 / 1  | A wide banner (the list picker's cover)                       |

## 5.4 Page layout

`tokens/layout.ts` holds the frame and text; `pages.ts` holds class sets two
or more features read (a test enforces it). A set one feature reads lives in
its `classes.ts`: `HOME` (`discover/home`), `SPOTLIGHT` (`discover/top-100`),
`COMPANY_HERO` (`screen/company`), `ACCOUNT_HERO`, `BACK_ICON_GHOST`
(`social/account`), `FOLLOW_BUTTON(_GHOST)` (`social/follows`).

| Export                                            | What                                                                                                                               |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `PAGE_CLASS`                                      | Full height, `pb-32`; `<DockClear extra="2rem" />` raises it to the dock's height + 2rem                                           |
| `CONTAINER_CLASS`                                 | `max-w-6xl`, gutters 16 / 24 / 32px, no scroll anchoring                                                                           |
| `FILM_CONTAINER_CLASS`                            | The same frame at `max-w-5xl` (1024px): the film page, its reviews, the profile                                                    |
| `pageBodyClass(hasBackdrop, tall)`                | One column on the page rhythm, pulled up over a backdrop: −128 / −192 / −256 / −288px; `"short"` −192 / −256; `tall` the full hero |
| `COLUMNS_CLASS`                                   | The detail page: one column, the header over the main views                                                                        |
| `HEADER_CLASS`, `MAIN_COLUMN_CLASS`, `VIEW_CLASS` | The header and the main column                                                                                                     |
| `HERO_HEADER_CLASS`                               | A hero page (the film's): the header centred                                                                                       |
| `MOVIE_HERO`                                      | The film's hero, from facts to credits                                                                                             |
| `PERSON_HERO`                                     | The person's hero: round portrait (144 / 232px), name, facts, figures, links; strip, biography, four roles                         |
| `ACCOUNT_SHELF` / `ACCOUNT_SHELF_SIZES`           | Every profile tab's poster wall, 3 / 4 / 6 across, and its image sizes                                                             |
| `DETAIL`, `REVIEW_POSTER`, `POSTER_FRAME`         | The detail page's set (also company, person, home); a review's poster width; a 2:3 frame sized from its width                      |
| `STUDIO`                                          | Company tiles on a film; the catalogue's column width                                                                              |
| `DEAL`, `DEAL_ITEM`, `<Carousel deal>`            | A row dealt by its own width (below)                                                                                               |
| `TILE_GRID`, `tileGridItem(i, n)`                 | Tiles 2 / 3 / 4 across; a short last row shares its whole width, no hole                                                           |

Sections are parted by room, not by boxes or lines: `gap-10 sm:gap-12
lg:gap-16` between blocks.

**The page frame** (`tokens/layout.ts`, Tailwind's 4px steps):

| Length                | px                             |
| --------------------- | ------------------------------ |
| Gutters               | 16 / 24 / 32                   |
| Rhythm between blocks | 40 / 48 / 64                   |
| Overlap               | 128 / 192 / 256 / 288          |
| Short hero / overlap  | 256 / 288 / 384 over 192 / 256 |
| Dock clearance        | 128                            |

**Fixed constants** a series would pull somewhere worse:

| Constant                                           | Value                   | Why fixed                                                   |
| -------------------------------------------------- | ----------------------- | ----------------------------------------------------------- |
| Container (`max-w-6xl`)                            | 1152px                  | Ergonomic: the widest a page reads comfortably at           |
| Tall hero (`max(30rem…40rem, 100svh − 4rem)`)      | 480–640px or the screen | Ergonomic: the film's hero fills the first screen           |
| Measures (`max-w-measure`, `max-w-measure-narrow`) | 62, 44ch                | Typographic: a measure is counted in characters, not pixels |
| Control padding and gap                            | 10/12/16/20, 4/6/8/10px | Ergonomic: set per rung for the glyph and label inside      |

**Golden grids.** A two-column grid splits `1.618fr : 1fr`, columns
`(W − gap) / φ` and `(W − gap) / φ²`: the home trailers (`HOME.trailers`) and
the guest manifesto (`HOME.manifesto`), from lg.

**Dealing.** A row of cards takes as many as its width holds (`DEAL`,
`deal.ts`):

```text
gap(W)  = snap(W / φ⁸, 4)
n(W)    = max(least, ⌊(W + gap) / (min + gap)⌋)
card(W) = (W − (n − 1) · gap) / n
```

| Kind     | `min`         | `least` |
| -------- | ------------- | ------- |
| `poster` | F(12) = 144px | 3       |
| `still`  | F(13) = 233px | 1       |
| `season` | 280px         | 1       |

`dealCss()` writes the steps as container queries into `deal.css` (CSS cannot
yet divide a length by a length everywhere). Use `<Carousel deal="poster">`
with `DEAL_ITEM` slides, or `deal-poster` > `deal-row` > `deal-item` in a
skeleton. The home rows keep their own `ROW_ITEM_CLASS`. On a film page:

| Row width   | Gap | Posters | Stills    |
| ----------- | --- | ------- | --------- |
| 343 (phone) | 8   | 3 × 109 | 1 × 343   |
| 592 (sm)    | 12  | 3 × 189 | 2 × 290   |
| 720 (md)    | 16  | 4 × 168 | 2 × 352   |
| 960 (lg)    | 20  | 5 × 176 | 3 × 306.7 |

## 5.5 Depth and stacking

Tailwind's shadows are off. Depth has these cues and nothing else:

| Cue              | What it draws                                                   | On                     |
| ---------------- | --------------------------------------------------------------- | ---------------------- |
| Glass            | The liquid material: tint, rim, bend, frost (chapter 9)         | Everything that floats |
| Ring             | `ring-1 ring-inset ring-border*`                                | Fills, fields, buttons |
| `shadow-raised`  | A picture's fall onto the page: a tight and a long black shadow | Pictures only          |
| `--glass-shadow` | Three black shadows: tight, middle and long                     | Glass that is not flat |

Cards, tiles, pictures and marks never lift.

Tailwind's blur scale is off too (`--blur-*`): no `blur-*` or
`backdrop-blur-*`. Glass carries its own frost (`--glass-frost`); the one
animated blur is the content's entrance (`--enter-blur`, section 6.5).

**Stacking** uses `Z_INDEX` (`tokens/shape.ts`) only. ESLint rejects `z-30`
and above, `z-[…]` and a literal `zIndex`; `z-0/10/20` are free for local
stacking.

| Layer                        | z         |
| ---------------------------- | --------- |
| Dock backdrop / dock         | 100 / 110 |
| Toasts                       | 120       |
| Modal backdrop / modal       | 130 / 140 |
| Select menu                  | 150       |
| Loading / error overlay      | 160 / 170 |
| Context menu backdrop / menu | 180 / 190 |
| Tooltip                      | 200       |

- On the page: a UI element 10, film grain (`GRAIN`) 80, a page's fixed
  section nav (the profile's tabs, `PAGE_NAV`) 90, over the hero and under the
  dock. The page-controls rail sits at the dock's 110.
- Inside the dock: card background 0; content, stack, breadcrumbs and surface
  controls 10; badge 20; media and surface popover 30. Inside the modal: frame
  1, sticky header 10.
- Two recipes write a literal z under an ESLint exemption: `z-150` on the
  select menu, `z-200` on the tooltip. Keep them equal to `Z_INDEX.SELECT` and
  `Z_INDEX.TOOLTIP`.

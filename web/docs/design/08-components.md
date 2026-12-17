# 8. Components

Which component to reach for, the named layers, how a dock surface is built, the
variant API every component shares, and the module themes.

**Source of truth:** each component's recipe group in `src/design/primitives/`,
`src/design/tokens/tones.ts`,
`src/design/dock/`, `src/design/framework.theme.ts`.

## 8.1 Pick the component

| You need                                  | Use                                                                                              |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Any button                                | `<Button intent size shape icon width>`                                                          |
| A button that stays down                  | `<Toggle pressed onPressedChange>`                                                               |
| A link drawn as a button                  | `<Link className={BUTTON.root({ intent, size, shape })}>`                                        |
| A link: a card, a row, running text       | `<Link variant>`, `<DockLink variant>`, `<ExternalLink variant>`                                 |
| A text action (Read more, Show it anyway) | `<TextButton variant>` (`inline`, `reveal`, `label`, `quiet`)                                    |
| A picture                                 | `<Image layout fit>`; never a bare `<img>`                                                       |
| What a dock action shows                  | `<ActionIcon>`, `<ActionLabel>` (never a bare `Icon` and span)                                   |
| The button that shows the rest of a list  | `<Button intent="neutral" shape="pill" width="full">`                                            |
| A text field                              | `<Input size shape icon start end>`, `<Textarea>` (a glass `<label>` shell round a bare control) |
| A field with a name, hint or error        | `<Field label hint error hideLabel>` round the control                                           |
| A one-time code                           | `<OtpField length value onValueChange>`                                                          |
| A search box over results                 | `<Combobox items>` with `ComboboxInput`, `ComboboxList`, `ComboboxItem`                          |
| A choice that applies at once             | `<Switch>`                                                                                       |
| A select                                  | `<Select size shape>` (type to find)                                                             |
| Tabs that switch a view                   | `<Segmented items value onChange size width>`                                                    |
| A choice between a few values             | `<Segmented kind="value">` (radios)                                                              |
| A score                                   | `<Rating value onChange>` (radios, half a star apart)                                            |
| A picture that is a target                | `<MediaCard aspect framed>` in a `<Carousel>`                                                    |
| A label on hover or focus                 | `<Tooltip>`, or `tipProps()`                                                                     |
| A row or tile inside a surface            | `rowVariants({ intent })`, `tileVariants()` and the anatomy                                      |
| Floating chrome over a picture            | `TONE.glass`; carousel arrows `TONE.arrows` (clear)                                              |
| A small caps label                        | `TONE.label`                                                                                     |
| Dividers between rows                     | `TONE.rule`, `TONE.rules`                                                                        |
| Long-form reading                         | `PROSE_CLASS` (`PROSE_TYPE`)                                                                     |
| A page headline                           | `headlineClass()`, `HEADLINE_*`                                                                  |

**One control table.** `CONTROL_BOX` (`tokens/shape.ts`) gives Button, Input,
Select and Segmented their `xs` 24, `sm` 32, `md` 40 and `lg` 48 boxes: height,
text step, side padding, icon size, gap and corner. A side that starts with an
icon pads 2px less (4px at `lg`).

Controls stand on Base UI (`@base-ui/react`), which owns state, focus and ARIA.
The glass thumb of Switch and Segmented moves with `useGlassThumb`.

## 8.2 Layers

The dock, modals, the context menu, toasts and tooltips are cut from one
material, liquid glass (chapter 9). The named layers live once, in
`tokens/tones.ts`; tones, recipes and module themes build on those names
and never spell the glass classes again:

| Name                        | Classes                                        | For                                       |
| --------------------------- | ---------------------------------------------- | ----------------------------------------- |
| `SHELL`                     | `glass`                                        | Modal, context menu, select menu, toasts  |
| `FLOAT`                     | `glass`, flat                                  | Dock controls, the dock's status card     |
| `TIP`                       | `glass-sheer text-content`                     | Tooltips (`TOOLTIP.content`), dock tips   |
| `TONES.glass`, `TONE.glass` | `FLOAT` + `text-content` (+ `rounded-full`)    | A control over a picture                  |
| `TONE.arrows`               | `glass-lens`, flat + `text-content`            | Carousel arrows: clear glass              |
| `TONE.bar`                  | `TONE.glass` with a lighter tint and lens tone | A page's fixed section nav                |
| `CHOSEN`                    | the chosen tint and rims on a glass element    | A glass thumb or pill that is chosen      |
| `BACKDROP`                  | `bg-scrim`                                     | What veils the page behind a layer        |
| `DIM`                       | `bg-scrim`                                     | A layer left under the top one            |
| `FILL`                      | `fill` / `border`, one step up on hover        | A control inside a layer outside the dock |
| `WELL` + `WELL_HOVER`       | `fill` / `border` of the glass                 | A control or tile inside the dock         |
| `PRIMARY`                   | `TONES.primary`                                | The one action a layer exists for         |

Shells hold content on the card scale: the dock card is `rounded-shell` (32,
12px padding), the context menu `rounded-sheet` (29), and what sits inside is
`rounded-card`. A select's menu is `SHELL` at `rounded-card` (a pill `md`
select's menu: `rounded-panel`).

Controls lying on the page are glass too (`glass-control`, section 9.4); inside
a layer they keep their fill. Never glass on glass.

**Inside the dock there is one control tone.** The glass context (section 3.1,
`src/design/styles/themes/contexts.css`) declares `--color-fill`, `--color-fill-hover`,
`--color-border`, `--color-border-strong` and `--color-border-control` for
the dock and every glass layer (6 / 10 / 14% of `--glass-light`, and white-ish
8 / 12 / 35%), so a field, a segmented track, a select, a sheet of rows and a
tile are the same lit white behind the same hairline. The card has one tint
and the accent rim (`.dock-card`), so opening a surface never changes the
dock's colour. Don't give a dock control its own tone.

**Layer motion**: the dock, its surfaces, modal, menu and toast are all
choreographed (section 6.8).

## 8.3 Inside a surface

`@/design/dock/surface` holds the stage a dock surface plays in
(`SurfaceStage`, `SurfacePart`, `DockAction`), the row and tile recipes
(`rowVariants`, `tileVariants`) and the tile's anatomy (`SURFACE_TEXT`,
`SURFACE_TITLE`, `SURFACE_META`, `SURFACE_TILE_INNER` …).

- **A surface is staged.** Its root is `<SurfaceStage>` (it holds the autofocus
  anchor); blocks, rows and notes are `SurfacePart`s and swapped views
  `SurfaceSwap`s (section 7.1). `DockAction` is a stage without a part: its
  buttons rise on their own.
- **Tiles and rows carry only the well's hairline.** A tile or row is a `WELL`
  (`tileVariants`, `rowVariants`); only a chosen row takes the accent ring
  (`rowVariants({ intent: "chosen" })`).
- **Surfaces don't share one look.** Pick the shape that fits the content rather
  than stacking a card per row:
  - _A list of people or things_ (follows, notifications, the settings overview)
    is **one sheet**: `SURFACE_GROUP` holds `groupRowVariants()` rows that share
    one hover (`useHighlight(key, GROUP_HIGHLIGHT)`); people sit in round
    avatars. A long overview splits into sheets under `TONE.label` names.
  - _Settings of one thing_ (a film's log: its day, like, spoiler) are **one
    list of rows**: `SURFACE_ROWS` splits `SURFACE_ROW`s by hairlines, each a
    `SURFACE_ROW_LABEL` (glyph and name) with its control at the end (a
    `Switch`, a small pill `Select`). Every row is `control-lg` tall and its
    end control sits concentric: as far in from the end as from the top.
  - _One choice among a few that switches a view_ is a
    `<Segmented>` in the surface's header (below). A value a form asks for
    (what a list holds) is a `<SurfaceSegmented>` in the card. A surface
    draws no close button: a click outside, a swipe or Escape closes it.
  - _Things with pictures_ (lists) are **cards with covers** in a two-column
    grid; chosen wears the accent ring and a check on the cover.
  - _Empty or failed_ is a centred note (`SurfaceNote`: a glyph in a ring,
    a title, a line), staged as a `note` part, never a row or a bare line.
- **A surface is symmetric about its middle.** It reads top to bottom as
  header, lead, body, action bar, and every one of them is centred or runs
  edge to edge:
  - _The header_ (`<SurfaceHeader>`, `@/design/dock/header`) stands 12px
    above the card, as far as the card's padding, and is centred on it. It
    holds what acts on the whole surface, never on one row: the view switch
    in the middle, a tool on each side of it when there are two (mark all
    read, clear all), a link out (`All reviews`, `Open list`) or a step to a
    sibling surface (`Film order`), each a `<SurfaceHeaderAction>` in a pane
    of its own. A search field is a `<SurfaceHeaderPane wide>`: a row of its
    own, as wide as the card, after the controls. Every control in a pane is
    `sm`, so the pane (36px, 2px in) stays concentric; the pane is the edge,
    so a button inside is `ghost`.
  - _The lead_ (a rating, a progress ring, the logo) is centred.
  - _The body_ fills the card. A grid of tiles balances its rows: three
    across, or two where three would leave one alone, and a short last row
    centred (`flex-wrap justify-center` with a basis), never left-hanging.
  - _The action bar_ (`<SurfaceActions>`) is one primary across the card, or
    two or three equal parts with the primary last (Remove, Watch again,
    Save). A destructive action is a word with its glyph at the same width,
    never an icon beside a wide button.
- **A surface that asks more than one thing goes in steps.** Each step is a
  surface opened from the one before (`surface.open(openSurface, …)`): the
  dock stacks it, and its stage (`SurfaceHeaderFrame`) puts the way back
  first in the header's centred group, a pane like the others, never off at
  the card's edge. The header row stays up from step to step, so a step swaps
  what it holds in place. A step shows one thing (the seasons, one
  season's episodes); a pick moves on. Only the last step writes, and its
  Save closes every step (`closeAllSurfaces`). The series log is the model:
  seasons, then episodes, then the day, the ratings and the review.
- **Text in a tile** is a title over a meta line with no gap (`SURFACE_TEXT`).
- **Radius inside a tile:** buttons and icon tiles are `rounded-inset`.
- **A list of rows shares one hover.** `HighlightGroup` and `useHighlight` slide
  a single `bg-fill` after the pointer, so a row sets no hover background of its
  own.
- **The action a surface exists for** (Save, Update review, Create, Add passkey)
  is always `<Button intent="primary">`. The accent marks a chosen state, never a
  submit.
- **A text action at the end of a row** is a small pill
  (`<Button size="sm" shape="pill">`): `neutral` for the quiet one (Reject,
  Following), `neutral` for one revealed on hover (Unfollow, Remove),
  `primary` for the one beside it (Follow, Accept), `ghost` once sent
  (Requested). An action that is hard to undo asks first with `useConfirm()`.
- **A long list is searchable.** From 30 rows (`SURFACE_SEARCH_MIN`) a list in a
  surface opens with `<SurfaceSearch>` above it, driven by `useSurfaceSearch`
  (case, accent and dotless-i insensitive; every word must match). A shorter
  list shows no field.
- **An icon button inside a tile** is bare (36px, no fill, no ring) and takes
  `bg-fill-hover` on hover.
- **A chosen button or row** uses the same accent steps as `TONE.chosen`.

## 8.4 The variant API

Every component is driven by props. Its look lives in its own file, written
with `recipe()` (`src/design/tokens/recipe.ts`): the `defineRecipe` shape (`base`,
`variants`, `compoundVariants`, `defaultVariants`), compiled with Guffin's
`cn`, so a caller's class replaces the recipe's class of the same family
instead of both landing in the DOM. A recipe can be called directly:
`BUTTON.root({ intent: "primary" })`.

```tsx
<Button intent="primary">Save</Button>
<Button intent="ghost" icon shape="pill" size="sm" aria-label="Close">…</Button>
<Select options={…} value={v} onChange={setV} size="sm" shape="pill" />
<Segmented items={…} value={tab} onChange={setTab} width="fill" />
<Link className={BUTTON.root({ width: "full" })} href="/">Home</Link>
```

The props mean the same thing on every component:

| Prop     | Values                                                                                       |
| -------- | -------------------------------------------------------------------------------------------- |
| `intent` | `neutral`, `chosen`, `primary`, `danger`, `armed`, `glass`, `ghost`                          |
| `size`   | a rung of the ladder: `xs`, `sm`, `md`, `lg`                                                 |
| `shape`  | `card`, `pill` (and `thumb` for a button)                                                    |
| `width`  | `auto`, `full`, `fill` (shares a row with its siblings); the segmented control `fit`, `fill` |

A `<Button>` with no `intent` takes no recipe at all: it is a bare button
(`BUTTON.bare`: only the disabled and busy states) for a call site that draws
its own content.

- Write every class literally inside a recipe: Tailwind reads the source, so a
  class assembled at runtime is never generated.
- A new visual state is a new variant, never a ternary of class strings at the
  call site.
- `className` is for placement (margins, widths, grid positions), not for
  restyling a component. If a call site needs a different look, the component
  needs a variant.
- Features and the app import a component from its own file
  (`@/design/primitives/<name>`, `@/design/dock/<name>`) and tokens from
  `@/design/tokens`, never another file inside `@/design` or the framework's
  `/ui` (ESLint blocks both).

## 8.5 Where a style lives

- **Global** (`src/app/globals.css`): the Tailwind import and
  `styles/index.css`, the design system's one door. Nothing else.
- **System** (`src/design/styles`): tokens, themes, the glass material, the
  interaction contract, and what Tailwind cannot write for a component:
  keyframes, masks, pseudo-elements and cross-element selectors. A utility goes
  in `utilities.css` (`stars`), a component rule in that component's
  file (`cinema.css`: `ui-slide`, `cine-*`), named `ui-*` or after its component. A few lines never
  get a file of their own.
- **No component stylesheets.** A component's CSS is Tailwind on the element
  or a `cast-*` / `ui-*` rule in its component's file (`cast.css`, `cinema.css`); a property a state rule
  changes keeps its resting value beside that rule, in the same layer, or the
  state cannot win. The motion engine's own effects keep their CSS beside them
  (`src/motion/cursor/cursor.css`): their timing is their own.
- **Inline** (Tailwind in the recipe or the element): everything else.

## 8.6 Module themes

The framework's modules (dock, modal, context menu, toast, controls rail, error
screen, ambient) render unstyled slots; `src/design/framework.theme.ts` fills
them with `defineTheme(moduleTheme, { slots, styles, motion })`, and `src/design/provider.tsx` hands the list to `ThemeProvider`.

- **`slots`** are class strings built from foundations (`SHELL`, `FLOAT`, `TIP`,
  `WELL`, `TONES`, `TOOLTIP`, `SKELETON`), never raw values.
- **`styles`** carry what classes cannot: `zIndex` from `Z_INDEX`, padding the
  framework measures.
- **`motion`** is the module's choreography (`dock/motion.ts` for the dock,
  `framework.theme.ts` for modal, context menu and notification), on the shared
  vocabulary of `tokens/motion.ts`.
- State reaches the slots as data attributes (`data-placement`, `data-shelf`,
  `data-anchored`, `data-ghost`, `data-active`), styled with `data-[…]:`
  variants in the slot string.

| Module       | File                                                                   | Notes                                                                                                                                                                                                                                                        |
| ------------ | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Dock         | `dock/theme.ts`, `dock/motion.ts`, `styles/dock.css`, `styles/tip.css` | Width 520px, card padding 12px, cards `rounded-shell` `glass-sheer` (`--glass-bend: 1.25`); an anchored ghost card holds 96px (`6rem` in `dock.css`); header icon 48px; commands 36px clear, `fill-pressed` on press (the sliding hover mark is their hover) |
| Modal        | `framework.theme.ts`                                                   | `SHELL` frame, `BACKDROP` veil, `DIM` under the top one; positions center/top/right/bottom/left                                                                                                                                                              |
| Context menu | `framework.theme.ts`                                                   | `SHELL` at `rounded-sheet`, 8px padding, items 40px `rounded-card`, `TONE.label` eyebrow                                                                                                                                                                     |
| Toast        | `framework.theme.ts`                                                   | A 40px `SHELL` pill, `text-footnote`, max 380px, docked 6px under the dock                                                                                                                                                                                   |
| Controls     | `framework.theme.ts`                                                   | The side rail for page controls (lg and up)                                                                                                                                                                                                                  |
| Error        | `framework.theme.ts`                                                   | The crash screen; retry is `BUTTON.root({ intent: "primary" })`                                                                                                                                                                                              |

A page puts its own actions in the dock with `useDockCommands`
(`src/design/dock/control.tsx`); `DockHover` slides one fill between the
commands.

## 8.7 Making a dock surface

A surface is a sheet the dock opens. It is defined once, loaded lazily, and
opened from a component with the dock's `openSurface`. The bio sheet on a
member's profile is the whole pattern:

```tsx
// src/social/account/bio.surface.tsx
"use client";

import { defineSurface } from "@/design/dock/define";
import { SurfacePart, SurfaceProse, SurfaceStage } from "@/design/dock/surface";

interface AccountBioData {
  bio?: string | null;
  displayName?: string;
  username?: string;
}

function AccountBioSurface({ bio }: { bio?: string | null }) {
  return (
    <SurfaceStage>
      <SurfacePart name="item">
        <SurfaceProse text={bio || "No bio provided"} />
      </SurfacePart>
    </SurfaceStage>
  );
}

export const accountBioSurface = defineSurface<AccountBioData>({
  component: AccountBioSurface,
  title: ({ displayName, username }) =>
    `${displayName?.trim() || username || "Account"} Bio`,
});
```

```tsx
// src/social/surfaces.ts: the only import the page makes
import { lazySurface } from "@/design/dock/define";

export const accountBioSurface = lazySurface(() =>
  import("./account/bio.surface").then((m) => m.accountBioSurface),
);
```

```tsx
// src/social/account/bio.tsx: opening it
import { useDockActions } from "@omerdlw/base-framework/dock";
import { useSurfacePreload } from "@/design/dock/define";
import { accountBioSurface } from "@/social/surfaces";

const { openSurface } = useDockActions();
useSurfacePreload(accountBioSurface);
const openFull = () =>
  void accountBioSurface.open(openSurface, { bio, displayName, username });
```

- **`defineSurface<Props>`** (`@/design/dock/define`) takes the `component`,
  its `title`, `description` and `icon` (each a value or a function of the
  props) and a `width` in px. The props type is what `open` asks for.
- **The component's root is `<SurfaceStage>`**, its blocks `SurfacePart`s
  (`item`, `row`, `tile`, `note` …; section 8.3), so it moves on the surface
  stage (section 6.1) and inherits nothing from the page.
- **A feature exports only lazy handles.**
  the area's `surfaces.ts` (`src/screen`, `src/social`) wraps each surface in
  `lazySurface`, so its code loads on first use, not with the page.
  `handle.open(openSurface, props)` loads it if needed and opens it;
  `handle.preload()` loads it; `handle.shows(component)` says whether the dock's
  open surface is this one (`state.activeSurfaceEntry?.component`).
- **Warm it before the tap.** `useSurfacePreload(...handles)` loads the surfaces
  on the first pointer, key or touch on the page;
  `preloadOnIntent(handles, target)` does the same for one element.

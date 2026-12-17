# 8. Components

Which component to use, the named layers, dock surfaces, the variant API and
the module themes.

**Source of truth:** each component's file in `src/design/primitives/` and
`src/design/dock/`, `src/design/tokens/tones.ts`, `src/design/framework.theme.ts`.

## 8.1 Pick the component

| You need                                  | Use                                                                                                              |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Any button; a link drawn as a button      | `<Button intent size shape icon width>`; with `href` it is a link                                                |
| A button that stays down                  | `<Toggle pressed onPressedChange>` (pressed turns its intent to `accent`)                                        |
| The button that shows the rest of a list  | `<Button intent="neutral" shape="pill" width="full">`                                                            |
| A link: a card, a row, running text       | `<Link variant>`, `<DockLink>`, `<ExternalLink variant>`                                                         |
| A text action (Read more, Show it anyway) | `<TextButton variant>` (`inline`, `reveal`, `hairline`, `label`, `quiet`)                                        |
| A picture; a picture that is a target     | `<Image layout fit>`, never a bare `<img>`; `<MediaCard aspect framed>` in a `<Carousel>`                        |
| What a dock action shows                  | `<ActionIcon>`, `<ActionLabel>` (never a bare `Icon` and span)                                                   |
| A text field                              | `<Input size shape icon start end>`, `<Textarea>`; `<Field label hint error hideLabel>` round either             |
| A one-time code; a search over results    | `<OtpField length value onValueChange>`; `<Combobox items>` with `ComboboxInput`, `ComboboxList`, `ComboboxItem` |
| A choice that applies at once; a select   | `<Switch>`; `<Select size shape>` (type to find)                                                                 |
| Tabs, or one value of a few               | `<Segmented items value onChange size width>`; `kind="value"` for radios                                         |
| A score                                   | `<Rating value onChange>` (radios, half a star apart)                                                            |
| A label on hover or focus                 | `<Tooltip>`, or `tipProps()`                                                                                     |
| A row or tile inside a surface            | `rowVariants({ intent })`, `tileVariants()` and the anatomy (8.3)                                                |
| Floating chrome over a picture            | `TONE.glass`; carousel arrows `TONE.arrows` (clear)                                                              |

Labels, prose and headlines are in chapter 4 (`TONE.label`, `PROSE_CLASS`,
`headlineClass()`); dividers are `TONE.rule` and `TONE.rules`.

`CONTROL_BOX` (`tokens/shape.ts`) gives Button, Input, Select and Segmented one
box per size (`xs` 24, `sm` 32, `md` 40, `lg` 48): height, text step, padding,
icon size, gap and corner. A side that starts with an icon pads 2px less (4px
at `lg`). Controls stand on Base UI (`@base-ui/react`) for state, focus and
ARIA; the glass thumb of Switch and Segmented moves with `useGlassThumb`.

## 8.2 Layers

Everything that floats is liquid glass (chapter 9). The layers are named once,
in `tokens/tones.ts`, and nothing spells the glass classes again.
`@/design/tokens` re-exports only `TONE`, `TONES`, `FILL`, `WELL` and
`WELL_HOVER`; the rest are for `src/design` itself.

| Name                     | Classes                                 | For                                       |
| ------------------------ | --------------------------------------- | ----------------------------------------- |
| `SHELL`                  | `glass`                                 | Modal, context menu, select menu, toasts  |
| `FLOAT`                  | `glass`, flat                           | Dock controls, the dock's status card     |
| `TIP`                    | `glass-sheer text-content`              | Tooltips (`TOOLTIP.content`), dock tips   |
| `TONES.glass`            | `FLOAT` + `text-content`                | `<Button intent="glass">` over a picture  |
| `TONE.glass`, `TONE.bar` | `FLOAT` + `text-content rounded-full`   | A control over a picture, a section nav   |
| `TONE.arrows`            | `glass-lens`, flat + `text-content`     | Carousel arrows: clear glass              |
| `BACKDROP`               | `bg-scrim`                              | What veils the page behind a layer        |
| `DIM`                    | `bg-scrim`                              | A layer left under the top one            |
| `FILL`                   | `fill` / `border`, one step up on hover | A control inside a layer outside the dock |
| `WELL` + `WELL_HOVER`    | `fill` / `border` of the glass          | A control or tile inside the dock         |
| `PRIMARY`                | `TONES.primary`                         | The one action a layer exists for         |

A chosen glass thumb takes `tint-chosen` and `rim-chosen` (section 9.3).

- **Shells hold content on the card scale:** the dock card is `rounded-shell`
  (32, 12px padding), the context menu `rounded-sheet` (29), what sits inside
  `rounded-card`. A select's menu is `SHELL` at `rounded-card` (`rounded-panel`
  for a pill `md` or `lg` select).
- **Never glass on glass.** Controls on the page are `glass-control` (section
  9.4); inside a layer they keep their fill.
- **Inside the dock there is one control tone.** The glass context (section
  3.1, `src/design/styles/themes/contexts.css`) sets the fills (6 / 10 / 14% of
  `--glass-light`) and borders (white-ish 8 / 12 / 35%) for every glass layer,
  so fields, tracks, selects, rows and tiles are one lit white behind one
  hairline. Don't give a dock control its own tone.
- Layer motion is in section 6.8.

## 8.3 Inside a surface

`@/design/dock/surface` holds the stage (`SurfaceStage`, `SurfacePart`,
`DockAction`), the recipes (`rowVariants`, `tileVariants`, `groupRowVariants`)
and the anatomy (`SURFACE_TEXT`, `SURFACE_TITLE`, `SURFACE_META`,
`SURFACE_TILE_INNER` …).

- **A surface is staged.** Its root is `<SurfaceStage>` (autofocus anchor and
  header frame); blocks, rows and notes are `SurfacePart`s, swapped views
  `SurfaceSwap`s (section 7.1). `DockAction` is a stage without a part.
- **Tiles and rows are `WELL`s**, carrying only its hairline; only a chosen row
  takes the accent (`rowVariants({ intent: "chosen" })`).
- **Pick the shape that fits the content**, never a card per row:
  - _People or things_ (follows, notifications, the settings overview): **one
    sheet**, `SURFACE_GROUP` of `groupRowVariants()` rows sharing one hover
    (`useHighlight(key, GROUP_HIGHLIGHT)`); people in round avatars; a long
    overview splits into sheets under `TONE.label` names.
  - _Settings of one thing_ (a film's log): **one list of rows**,
    `SURFACE_ROWS` of `SURFACE_ROW`s split by hairlines, each a
    `SURFACE_ROW_LABEL` (glyph and name) with its control at the end (a
    `Switch`, a small pill `Select`), `control-lg` tall, the control concentric.
  - _A view switch_: `<Segmented>` in the header. _A value a form asks for_:
    `<SurfaceSegmented>` in the card.
  - _Things with pictures_ (lists): **cards with covers** in two columns;
    chosen wears the accent ring and a check.
  - _Empty or failed_: a centred `SurfaceNote` staged as a `note` part, never a
    row or a bare line.
- **No close button.** A click outside or Escape closes a surface.
- **Symmetric about its middle**, top to bottom:
  - _Header_ (`<SurfaceHeader>`, `@/design/dock/header`): 12px above the card,
    centred, holding only what acts on the whole surface. The view switch sits
    in the middle with a tool on each side (mark all read, clear all), a link
    out (`All reviews`) or a step to a sibling surface (`Film order`), each a
    `<SurfaceHeaderAction>` in its own pane. A search field is a
    `<SurfaceHeaderPane wide>` on a row of its own. Controls in a pane are `sm`
    and `ghost`, so the pane (36px, 2px in) stays concentric.
  - _Lead_ (a rating, a progress ring, the logo): centred.
  - _Body_: fills the card. Tiles go three across, or two where three would
    leave one alone; a short last row is centred (`flex-wrap justify-center`).
  - _Action bar_ (`<SurfaceActions>`): one primary across the card, or two or
    three equal parts with the primary last. A destructive action is a word
    with its glyph, never an icon beside a wide button.
- **More than one question goes in steps.** Each step is a surface opened from
  the one before (`surface.open(openSurface, …)`); `SurfaceHeaderFrame` puts the
  way back first in the header, and the header stays up between steps. A step
  shows one thing; a pick moves on. Only the last step writes, and its Save
  closes them all (`closeAllSurfaces` from `useDockActions`). The series log is
  the model: seasons, episodes, then the day, ratings and review.
- **In a tile**, a title sits over a meta line with no gap (`SURFACE_TEXT`);
  buttons and icon tiles are `rounded-inset` (`SURFACE_TILE_INNER`); an icon
  button is bare and takes `bg-fill-hover` on hover.
- **Rows share one hover.** `HighlightGroup` slides a single `bg-fill` after
  the pointer; a row sets no hover background of its own.
- **The action a surface exists for** (Save, Create) is
  `<Button intent="primary">`. The accent marks a chosen state, never a submit.
- **A text action at the end of a row** is `<Button size="sm" shape="pill">`:
  `neutral` when quiet or revealed on hover (Reject, Unfollow), `primary` beside
  it (Follow, Accept), `ghost` once sent (Requested). A hard-to-undo action asks
  first with `useConfirm()`.
- **From 30 rows a list is searchable**: `<SurfaceSearch>` above it, driven by
  `useSurfaceSearch` (case, accent and dotless-i insensitive; every word must
  match).

## 8.4 The variant API

Every component is driven by props. Its look lives in its own file as a
`recipe()` (`src/design/tokens/recipe.ts`: `base`, `variants`,
`compoundVariants`, `defaultVariants`), merged with Guffin's `cn`, so a
caller's class replaces the recipe's class of the same family. A recipe can be
called directly: `BUTTON.root({ intent: "primary" })`.

```tsx
<Button intent="primary">Save</Button>
<Button intent="ghost" icon shape="pill" size="sm" aria-label="Close">…</Button>
<Button href="/" intent="neutral" width="full">Home</Button>
<Select options={…} value={v} onChange={setV} size="sm" shape="pill" />
<Segmented items={…} value={tab} onChange={setTab} width="fill" />
```

The props mean the same on every component:

| Prop     | Values                                                                                 |
| -------- | -------------------------------------------------------------------------------------- |
| `intent` | `neutral`, `accent` (chosen), `primary`, `danger`, `glass`, `ghost`                    |
| `size`   | a rung of the ladder: `xs`, `sm`, `md`, `lg`                                           |
| `shape`  | `card`, `pill` (and `thumb` for a button)                                              |
| `width`  | `auto`, `full`, `fill` (shares a row with its siblings); Segmented takes `fit`, `fill` |

A `<Button>` with no `intent` is bare (`BUTTON.bare`: only the disabled and
busy states), for a call site that draws its own content.

- Write every class literally in the recipe: Tailwind reads the source, so a
  class built at runtime is never generated.
- A new visual state is a new variant, never a ternary of class strings.
- `className` is for placement (margins, widths, grid cells). A different look
  needs a variant.
- No raw `<button>` outside `src/design` (a test holds pages to it).
- Features and the app import a component from its own file
  (`@/design/primitives/<name>`, `@/design/dock/<name>`), tokens from
  `@/design/tokens` and animation from `@/motion`; never another file in
  `@/design`, the framework's `/ui` or the motion library (ESLint blocks them).

## 8.5 Where a style lives

- **Global** (`src/app/globals.css`): the Tailwind import and
  `styles/index.css`, nothing else.
- **System** (`src/design/styles`): tokens, themes, the glass material, the
  interaction contract, and what Tailwind cannot write (keyframes, masks,
  pseudo-elements, cross-element selectors). A utility goes in `utilities.css`
  (`stars`); a component rule goes in its component's file, named `ui-*` or
  after the component (`cinema.css`: `ui-slide`, `cine-*`; `cast.css`:
  `cast-*`). A few lines never get a file of their own.
- **No per-component stylesheets.** A property a state rule changes keeps its
  resting value beside that rule, in the same layer, or the state cannot win.
  The motion engine's effects keep their CSS beside them
  (`src/motion/cursor/cursor.css`).
- **Inline** (Tailwind in the recipe or on the element): everything else.

## 8.6 Module themes

The framework's modules (dock, modal, context menu, toast, controls rail, error
screen, ambient) render unstyled slots. `src/design/framework.theme.ts` fills
each with `defineTheme(moduleTheme, { slots, styles, motion })` and exports
them as `themes`, which `src/design/provider.tsx` hands to `ThemeProvider`.

- **`slots`**: class strings built from foundations (`SHELL`, `FLOAT`, `TIP`,
  `FILL`, `WELL`, `PRIMARY`, `TONE`, `TOOLTIP`, `SKELETON`, `BUTTON`), never
  raw values. State arrives as data attributes (`data-placement`,
  `data-anchored`, `data-ghost`, `data-active`, `data-layout`), styled with
  `data-[…]:` variants.
- **`styles`**: what classes cannot carry, such as `zIndex` from `Z_INDEX`.
- **`motion`**: the choreography (`dock/motion.ts` for the dock,
  `framework.theme.ts` for the rest), on the vocabulary of `tokens/motion.ts`.

| Module       | File                                                                   | Notes                                                                                                                                                                 |
| ------------ | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dock         | `dock/theme.ts`, `dock/motion.ts`, `styles/dock.css`, `styles/tip.css` | 520px wide; `glass-sheer` cards at `rounded-shell`, flat unless at the top; anchored ghost card 96px; header icon 48px; commands 36px, clear, `fill-pressed` on press |
| Modal        | `framework.theme.ts`                                                   | `SHELL` frame, `BACKDROP` veil, `DIM` under the top one; positions center/top/right/bottom/left                                                                       |
| Context menu | `framework.theme.ts`                                                   | `SHELL` at `rounded-sheet`, 8px padding, items 40px `rounded-card`, `TONE.label` eyebrow                                                                              |
| Toast        | `framework.theme.ts`                                                   | A 40px `SHELL` pill, `text-footnote`, max 380px, docked 6px under the dock                                                                                            |
| Controls     | `framework.theme.ts`                                                   | The side rail for page controls (lg and up)                                                                                                                           |
| Error        | `framework.theme.ts`                                                   | The crash screen; retry is `BUTTON.root({ intent: "primary", shape: "pill" })`                                                                                        |

A page puts its actions in the dock with `useDockCommands`
(`src/design/dock/control.tsx`); `DockHover` slides one fill between them as
their hover.

## 8.7 Making a dock surface

A surface is a sheet the dock opens: defined once, loaded lazily, opened with
the dock's `openSurface`. The bio sheet on a profile is the whole pattern.

The surface, `src/social/account/bio.surface.tsx`:

```tsx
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

The lazy handle in `src/social/surfaces.ts`, the only import a page makes:

```tsx
import { lazySurface } from "@/design/dock/define";

export const accountBioSurface = lazySurface(() =>
  import("./account/bio.surface").then((m) => m.accountBioSurface),
);
```

Opening it, in `src/social/account/bio.tsx`:

```tsx
import { useDockActions } from "@omerdlw/base-framework/dock";
import { useSurfacePreload } from "@/design/dock/define";
import { accountBioSurface } from "@/social/surfaces";

const { openSurface } = useDockActions();
useSurfacePreload(accountBioSurface);
const open = () =>
  accountBioSurface.open(openSurface, { bio, displayName, username });
```

- **`defineSurface<Props>`** takes the `component`, a `title`, `description`
  and `icon` (each a value or a function of the props) and a `width`. `Props`
  is what `open` asks for.
- **The root is `<SurfaceStage>`**, the blocks `SurfacePart`s (`item`, `row`,
  `tile`, `note`, `meter`), so it moves on the surface stage (section 6.1) and
  inherits nothing from the page.
- **A feature exports only lazy handles.** The area's `surfaces.ts`
  (`src/screen`, `src/social`) wraps each surface in `lazySurface`.
  `handle.open(openSurface, props)` loads and opens it, `handle.preload()`
  loads it, `handle.shows(component)` says whether it is the open surface.
- **Warm it before the tap.** `useSurfacePreload(...handles)` loads on the
  page's first pointer, key, touch or focus; `preloadOnIntent(handles, target)`
  does the same for one element.

# 1. Working with the system

Where the design system lives, where a component comes from, the workflow for a
UI change, and the ten rules. Read this before any UI work; the idea behind it
all is in the [README](README.md).

## 1.1 Where things live

```
src/app/globals.css        imports Tailwind and src/design/styles/index.css
src/app/layout.tsx         fonts (Geist → --font-geist, Newsreader → --font-newsreader,
                           Zuume → --font-zuume, Ultra → --font-rating)
src/app/providers.tsx      mounts DesignProvider, GlassEngine, LiquidTouch,
                           Keyboard, TipHost, DockHover, SurfaceStyle,
                           BackdropPreloader, CardTilt, ActionArrival, Cursor,
                           the dock registry

src/design/
  primitives/<name>.tsx    a component, imported from its own file
  dock/<name>.tsx          a dock piece or surface helper, likewise
  provider.tsx             DesignProvider, GlassEngine, LiquidTouch, Keyboard
                           (the app's providers only)
  tokens/                  no React; index.ts is @/design/tokens (with cn,
                           recipe)
    harmony.ts               PHI, fib(), snap(), fixed(): only where they
                             generate output (deal.ts, the rim and grade)
    type.ts                  the type scale: chosen values, one per step
    colour.ts                OKLab, APCA, the content ranks, RIM; colours for
                             places a class cannot reach
    shape.ts                 RADIUS, CONTROL (px tables), CONTROL_BOX,
                             nested(), Z_INDEX (the only stacking values)
    layout.ts                page frame, columns, headline and prose classes
    deal.ts                  DEAL: rows dealt by their own width, dealCss()
    pages.ts                 class sets more than one feature reads: MOVIE_HERO,
                             PERSON_HERO, DETAIL … (a set one feature reads
                             lives in that feature's classes.ts)
    tones.ts                 TONES, STATE, FILL, WELL, WELL_HOVER, TONE,
                             PRIMARY, INLINE_LINK, ACTION_TONE; SHELL, FLOAT, TIP, BACKDROP,
                             DIM, CHOSEN: the one glass vocabulary
    motion.ts                module motion vocabulary
    recipe.ts                MERGE (cn vocabulary), cn, recipe(): a Guffin recipe
  styles/                  index.css imports, in this order:
    tokens/                @theme: type.css, colour.css, shape.css, motion.css
                           (type scale, radii, control heights, scroll heights,
                           the pan time; every colour token mapped to a CSS
                           variable); Tailwind's own palette, sizes, radii,
                           shadows and easings are off. type.css, shape.css
                           and motion.css are generated (npm run tokens)
    themes/                the values: one dark theme on :root, by family:
                           page.css (surface, light), surfaces.css (raised
                           and overlay surfaces, fills, borders), accent.css
                           (accent, its fill, border and text), glass.css
                           (glass tint, light, shadow), palette.css (action,
                           status colours), content.css (the four text
                           ranks, one formula for every context; generated),
                           contexts.css (the fills and borders a context
                           changes: glass, on-media, more contrast, the
                           reticle and dock cards)
    base.css               the page ground and light fall, the focus look, no
                           scrollbars
    utilities.css          center, lift, scrollbar-none, stars, ui-sheen
    deal.css               deal-*, generated from DEAL (dealCss())
    loading.css            ui-skeleton(-soft, -solid, -text), ui-dots/ui-dot, the
                           loading ghost
    soft.css               the soft transition on every control (generated:
                           SOFT_PROPERTIES, CONTROL_SELECTOR, --soft-time)
    interaction.css        ui-pop (a Base UI popup), ui-thumb
    liquid.css             the glass material (chapter 9); modal-panel
    dock.css               the dock's arrival, fold, hover and ghost cards
    tip.css                the floating tip's words and glide; ui-tooltip motion
    cinema.css             cut-whole, ui-slide; [data-cinematic] selection, cine-lens,
                           cine-card
    cast.css               cast-*: the cast's seats and shelf
  specimen.tsx             the specimen page at /design (development only):
                           every colour, type step, radius and control on
                           three page colours; not exported from @/design
  provider.tsx             DesignProvider: module themes and motion, the
                           components and icons the framework's modules draw
                           with (Button, Glyph, Spinner, FloatTip), tip timing,
                           Keyboard (the skip link)
  framework.theme.ts       the framework modules' themes: FRAMEWORK_ICONS,
                           themes, modal, context menu, notification, ambient,
                           controls and error
  liquid-glass.theme.ts   the glass vocabulary (chapter 9): materials, engine
                           options, touch feel, thumb springs
  dock/                    theme.ts (dock slots), motion.ts (dock motion),
                           control.tsx (DockClear, useDockCommands, DockHover), surface.tsx (SurfaceStage, SurfacePart,
                           DockAction, SURFACE_*, rowVariants, SurfaceProse),
                           define.ts (defineSurface, lazySurface)
  dock/action.tsx          ActionIcon, ActionLabel, ActionArrival
  dock/link.tsx            DockLink, FactLink
  dock/progress-icon.tsx   ProgressIcon: a poster with a series' watched share
  primitives/<component>   one global component per file, named after it:
                           button (+ Link, ExternalLink, TextButton,
                           linkVariants), input, select, switch, segmented,
                           highlight, icon (+ icons.json, the LOGO svg),
                           tooltip, image, avatar, carousel,
                           media-card, backdrop, loader, skeleton (the
                           atoms; each page's own skeleton.tsx lives with the
                           page), tip.ts (TOOLTIP, tipProps, accountTip),
                           series-tag.ts (useSeriesTag)
  fonts/                   Zuume

src/motion/                the motion engine (chapter 6), imported as @/motion;
                           choreography/pace.ts is the shared timing vocabulary,
                           choreography/stage.tsx the page's light (section 3.1)
src/<area>/<page>/theme.tsx  a page's choreography
```

## 1.2 Where a component comes from

Every component is Guffin's (`src/design/primitives/<name>.tsx` or
`src/design/dock/<name>.tsx`, imported from that file): its behaviour and
its look live in its own file, the look as `recipe()` groups (`BUTTON`, `INPUT`,
`IMAGE`…) that callers may also call directly. The framework ships no UI
components to import.

| Component                                                                                                                         | Import from                           | Notes                                                                                                                                    |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`                                                                                                                          | `@/design/primitives/button`          | `BUTTON`; `intent size shape icon width loading`                                                                                         |
| `Input`                                                                                                                           | `@/design/primitives/input`           | `INPUT.field` (the shell), `INPUT.control`; `size="md"` by default; `icon`, `start`, `end` slots                                         |
| `Textarea`                                                                                                                        | `@/design/primitives/input`           | `INPUT.area`, `INPUT.areaControl`                                                                                                        |
| `Switch`                                                                                                                          | `@/design/primitives/switch`          | Guffin's own: a knob that turns to glass                                                                                                 |
| `Segmented`                                                                                                                       | `@/design/primitives/segmented`       | Guffin's own: an indicator that turns to glass; `SurfaceSegmented` for the dock's shelf                                                  |
| `Select`                                                                                                                          | `@/design/primitives/select`          | Guffin's own, drawn by `SELECT`; opens centred on the chosen option                                                                      |
| `Tooltip`, `TipHost`                                                                                                              | `@/design/primitives/tooltip`         | CSS-anchored tip; `TipHost` draws the `data-tip` ones                                                                                    |
| `TOOLTIP`, `tipProps`, `accountTip`                                                                                               | `@/design/primitives/tip`             | The tip's classes for hand-drawn tips, and the `data-tip` attributes                                                                     |
| `Icon`                                                                                                                            | `@/design/primitives/icon`            | `center`, 20px; Iconify names, `solar:` set first; `Glyph` is the raw icon                                                               |
| `Carousel`                                                                                                                        | `@/design/primitives/carousel`        | Arrows on the picture, pans with the stage's `glide`; `deal` (section 5.4)                                                               |
| `Image`, `Avatar`                                                                                                                 | `@/design/primitives/image`, `avatar` | `Image layout fit`; never a bare `<img>`                                                                                                 |
| `Loader`, `Spinner`                                                                                                               | `@/design/primitives/loader`          | `LOADER`                                                                                                                                 |
| `HighlightGroup`, `useHighlight`                                                                                                  | `primitives/highlight`                | One shared hover fill for a list                                                                                                         |
| `SkeletonBlock`, `SkeletonLines`, `SkeletonText`, `SkeletonCircle`, `SkeletonButton`, `SKELETON`                                  | `@/design/primitives/skeleton`        | The skeleton atoms                                                                                                                       |
| `Link`, `DockLink`, `ExternalLink`, `TextButton`, `FactLink`, `linkVariants`                                                      | `button`, `dock/link`                 | `variant`: `inline reveal hairline label quiet`                                                                                          |
| `MediaCard`, `MoviePosterLink`, `MoviePosterPlaceholder`                                                                          | `@/design/primitives/media-card`      | A picture that is a target; `aspect framed`; `data-kind="media"`. A card that leads to a series names its year and season count on hover |
| `ProgressIcon`                                                                                                                    | `@/design/dock/progress-icon`         | A series' progress on the dock's icon: `percent`, `done`                                                                                 |
| `DockClear`, `useDockCommands`, `DockHover`                                                                                       | `@/design/dock/control`               | Room under the dock, a page's dock actions, the commands' shared hover                                                                   |
| `CardTilt`                                                                                                                        | `@/motion/effects/tilt`               | Media cards lean toward the pointer; mounted once                                                                                        |
| `ActionLabel`, `ActionIcon`, `ActionArrival`                                                                                      | `@/design/dock/action`                | What a dock action shows, and how it changes                                                                                             |
| `SurfaceStage`, `SurfacePart`, `SurfaceSwap`, `SurfaceLoading`, `SurfaceStyle`, `DockAction`, `SurfaceSearch`, `useSurfaceSearch` | `@/design/dock/surface`               | Inside a dock surface (section 8.3)                                                                                                      |
| `rowVariants`, `tileVariants`, `SURFACE_*`                                                                                        | `@/design/dock/surface`               | Rows, tiles and their anatomy                                                                                                            |
| `SurfaceProse`                                                                                                                    | `@/design/dock/surface`               | Long text inside a surface                                                                                                               |
| `Backdrop`, `BackdropProjection`, `BackdropSkeleton`, `BackdropPreloader`                                                         | `@/design/primitives/backdrop`        | The page's hero picture: one `size` (`default`, `short`, `tall`, `fill`) picks frame and mask                                            |
| `Icon` with `svg={LOGO}`                                                                                                          | `icon`                                |                                                                                                                                          |

| Something else                              | Where                                      |
| ------------------------------------------- | ------------------------------------------ |
| The reset and the CSS imports, nothing else | `src/app/globals.css`                      |
| A component's CSS Tailwind cannot write     | `src/design/styles/<component>.css`        |
| Page choreography                           | `src/{discover,screen,social}/*/theme.tsx` |
| Framework slots: dock, modal, menu, toast   | `src/design/framework.theme.ts`            |

## 1.3 Workflow for a UI change

1. **Look for an existing component or recipe** (sections 1.2 and 8.1) before
   writing classes. Most surfaces are one tone (`TONES.*`, `TONE.*`), one layer
   (`SHELL`, `FLOAT`, `TIP`) or one component with props.
2. **Compose from roles:** colour in chapter 3, type in 4, shape in 5, states
   in 7.
3. **If a value has no role, add one** in the same change: the variable in
   `styles/themes/`, its token in `styles/tokens/`, the TypeScript mirror if one exists
   (`RADIUS`, `Z_INDEX`), the `recipe.ts` merge list for a new token family member,
   and a row in these docs. Never an arbitrary value.
4. **Merge classes with `cn` from `@/design/tokens`.** It knows every custom family,
   so a later `text-footnote` replaces `text-body` and `rounded-full` replaces
   `rounded-card`. A `cn` that does not know them keeps both.
5. **Put movement in the page's `theme.tsx`**, never in the component (chapter
   6).
6. **Write every class in Tailwind's canonical form**, the one the Tailwind
   language server suggests: `wrap-anywhere`, not `[overflow-wrap:anywhere]`;
   `h-lh`, not `h-[1lh]`; `z-150`, not `z-[150]`. `npm run tailwind:fix`
   rewrites them (`scripts/tailwind-canonical.mjs`).
7. **Look at it on a quiet page and on a strongly coloured one**, then run the
   checklist (section 11.2).

## 1.4 The ten rules

1. **Colour comes from roles.** Tailwind's palette is off.
2. **Opacity moves in 5% steps.** No `/[0.07]`.
3. **Type is a step.** `text-caption` … `text-display-xl` carry size, line, tracking and weight; no other `text-*` size.
4. **Controls sit on the ladder:** xs 24, sm 32, md 40, lg 48.
5. **Radius is a named token.** A frame nested in a frame uses `nested()`.
6. **Stacking comes from `Z_INDEX`** (`src/design/tokens/shape.ts`).
7. **Depth is glass, ring and `shadow-raised`.** Tailwind's shadows are off; a shadow is
   a shadow token or nothing. No bare `<img>`: use `Image`.
8. **Motion belongs to the page.** Timing comes from `pace.ts`; components only
   name roles (`data-part`, `data-section`, `data-kind`).
9. **A glass surface is one element with one glass class.** Never blur or fade a
   glass ancestor; no new refraction or mask system.
10. **`primary` is the submit action and nothing else.** A control rests at
    `content-secondary` or brighter and rises to `content`; a chosen control is
    never primary.

Every control works from the keyboard and draws the one focus look (section
7.2); walk a new screen with Tab before calling it done.

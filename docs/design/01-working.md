# 1. Working with the system

Where the design system lives, where a component comes from, the workflow for a
UI change, and the ten rules. Read this before any UI work; the idea behind it
all is in the [README](README.md).

## 1.1 Where things live

```
src/app/globals.css        imports Tailwind and src/design/styles/index.css
src/app/layout.tsx         the four fonts (chapter 4)
src/app/providers.tsx      DesignProvider, the framework's modules, the dock
                           registry; mounts Keyboard, DockHover, SurfaceStyle,
                           BackdropPreloader, Cursor, GlassEngine, LiquidTouch,
                           TipHost

src/design/
  provider.tsx             DesignProvider (module themes and motion, the Button,
                           Glyph, Spinner and FloatTip the framework draws with,
                           tip timing), GlassEngine, LiquidTouch, Keyboard
  framework.theme.ts       the framework modules' themes, FRAMEWORK_ICONS
  liquid-glass.theme.ts    the glass vocabulary (chapter 9)
  specimen.tsx             the /design page (development only): every colour,
                           type step, radius and control
  tokens/                  no React; index.ts is @/design/tokens
    harmony.ts               PHI, fib(), snap(), fixed() for colour, deal, pace
    type.ts                  TYPE, LEADING, TRACKING
    colour.ts                OKLab, contrast, the content ranks, the signals,
                             RIM, colours for places a class cannot reach
    shape.ts                 RADIUS, CONTROL, CONTROL_BOX, SHADOW, ASPECT,
                             MEASURE, SCROLL, nested(), Z_INDEX
    layout.ts                page frame, columns, headlines, prose
    deal.ts                  DEAL: rows dealt by their own width
    pages.ts                 class sets more than one feature reads (MOVIE_HERO,
                             PERSON_HERO, DETAIL …); a set one feature reads
                             lives in that feature's classes.ts
    tones.ts                 TONES, TONE, STATE, FILL, WELL, ACTION_TONE …; the
                             glass layers SHELL, FLOAT, TIP, BACKDROP, DIM (used
                             inside src/design only)
    interaction.ts           SOFT_PROPERTIES, CONTROL_SELECTOR
    motion.ts                module motion vocabulary
    recipe.ts                cn (knows every token family), recipe()
    generate.ts              what npm run tokens writes
  styles/                  index.css imports, in this order:
    tokens/                @theme: type, colour, shape, motion, registry
                           (@property); Tailwind's palette, sizes, radii,
                           shadows and easings are off
    themes/                the one dark theme on :root: page, surfaces, accent,
                           glass, palette (action, signals), content (the
                           ranks), contexts (glass, on-media, more contrast)
    base.css               page ground, light fall, focus look, skip link
    utilities.css          center, scrollbar-none, stars, ui-sheen
    deal.css               deal-*
    loading.css            ui-skeleton*, ui-dots, the loading ghost
    soft.css               the soft transition on every control
    interaction.css        ui-pop (a Base UI popup), ui-thumb
    liquid.css             the glass material (chapter 9)
    dock.css, tip.css      the dock's cards and hover; the floating tip
    cinema.css             cut-whole, ui-slide, cine-lens, cine-card,
                           [data-cinematic] selection
    home.css, cast.css     home's drawn links and reel iris; the cast's shelf
  primitives/<name>.tsx    one global component per file, named after it
  dock/<name>.tsx          the dock's slots, motion and surface pieces
  fonts/                   Zuume

src/motion/                the motion engine (chapter 6), imported as @/motion;
                           choreography/pace.ts is the timing vocabulary,
                           choreography/stage.tsx the page's light (section 3.1)
src/<area>/<page>/theme.tsx  a page's choreography
public/icons.json          the icon bundle (npm run icons)
```

`npm run tokens` writes `type.css`, `shape.css`, `motion.css`, `content.css`,
`soft.css`, `deal.css` and the marked tables in these docs from the TypeScript;
never edit them by hand. `npm run tokens:check` fails when one is stale.

## 1.2 Where a component comes from

Every component is Guffin's, imported from its own file under
`@/design/primitives/` or `@/design/dock/`. Its behaviour and its look live in
that file, the look as `recipe()` groups (`BUTTON`, `INPUT` …) that callers may
also call. The framework ships no UI components. Which component fits which
job, and its props, is section 8.1.

| File                    | Exports                                                                                                                                                                                         |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `primitives/button`     | `Button`, `SkeletonButton`, `Link`, `ExternalLink`, `TextButton`, `BUTTON`, `linkVariants`                                                                                                      |
| `primitives/toggle`     | `Toggle`: a `Button` that stays down                                                                                                                                                            |
| `primitives/input`      | `Input`, `Textarea`, `INPUT`                                                                                                                                                                    |
| `primitives/field`      | `Field`: a control's label, hint and error                                                                                                                                                      |
| `primitives/otp-field`  | `OtpField`                                                                                                                                                                                      |
| `primitives/combobox`   | `Combobox`, `ComboboxInput`, `ComboboxList`, `ComboboxItem`                                                                                                                                     |
| `primitives/select`     | `Select`, `SELECT`                                                                                                                                                                              |
| `primitives/switch`     | `Switch`                                                                                                                                                                                        |
| `primitives/segmented`  | `Segmented`, `SurfaceSegmented`, `SegmentedSkeleton`                                                                                                                                            |
| `primitives/rating`     | `Rating`, `STAR_PATH`                                                                                                                                                                           |
| `primitives/tooltip`    | `Tooltip`, `TipHost` (draws the `data-tip` ones), `FloatTip`                                                                                                                                    |
| `primitives/tip`        | `TOOLTIP`, `tipProps`, `accountTip`: classes for a hand-drawn tip, the `data-tip` attributes                                                                                                    |
| `primitives/icon`       | `Icon` (`center`, 20px, Iconify names, `solar:` first), `Glyph` (the raw icon), `LOGO`                                                                                                          |
| `primitives/image`      | `Image`, `IMAGE`; never a bare `<img>`                                                                                                                                                          |
| `primitives/avatar`     | `Avatar`                                                                                                                                                                                        |
| `primitives/media-card` | `MediaCard`, `MoviePosterLink`, `MoviePosterPlaceholder`                                                                                                                                        |
| `primitives/carousel`   | `Carousel`, `CAROUSEL`                                                                                                                                                                          |
| `primitives/backdrop`   | `Backdrop`, `BackdropProjection`, `BackdropSkeleton`, `BackdropPreloader`                                                                                                                       |
| `primitives/skeleton`   | `SkeletonBlock`, `SkeletonLines`, `SkeletonText`, `SkeletonCircle`, `SKELETON`                                                                                                                  |
| `primitives/…`          | `Loader`/`Spinner` (`loader`), `HighlightGroup` (`highlight`), `PosterScrim` (`poster-scrim`), `ProgressRing` (`progress-ring`), `useSeriesTag` (`series-tag`), `useGlassThumb` (`glass-thumb`) |
| `dock/surface`          | `SurfaceStage`, `SurfacePart`, `SurfaceSwap`, `SurfaceLoading`, `DockAction`, `SurfaceSearch`, `rowVariants`, `tileVariants`, `SURFACE_*` … (section 8.3)                                       |
| `dock/header`           | `SurfaceHeader`, `SurfaceHeaderPane`, `SurfaceHeaderAction`, `SurfaceHeaderFrame`                                                                                                               |
| `dock/define`           | `defineSurface`, `lazySurface` (section 8.7)                                                                                                                                                    |
| `dock/control`          | `DockClear`, `useDockCommands`, `DockHover`                                                                                                                                                     |
| `dock/action`           | `ActionIcon`, `ActionLabel`                                                                                                                                                                     |
| `dock/link`             | `DockLink`, `FactLink`                                                                                                                                                                          |
| `dock/progress-icon`    | `ProgressIcon`                                                                                                                                                                                  |

| Something else                              | Where                                      |
| ------------------------------------------- | ------------------------------------------ |
| The reset and the CSS imports, nothing else | `src/app/globals.css`                      |
| A component's CSS Tailwind cannot write     | `src/design/styles/<component>.css`        |
| Page choreography                           | `src/{discover,screen,social}/*/theme.tsx` |
| Framework slots: dock, modal, menu, toast   | `src/design/framework.theme.ts`            |

Pages take a component from its file, tokens from `@/design/tokens` and motion
from `@/motion`; ESLint rejects any other file inside `src/design`.

## 1.3 Workflow for a UI change

1. **Look for an existing component or recipe** (sections 1.2 and 8.1) before
   writing classes. Most surfaces are one tone (`TONES.*`, `TONE.*`), one glass
   class (chapter 9) or one component with props.
2. **Compose from roles:** colour in chapter 3, type in 4, shape in 5, states
   in 7.
3. **If a value has no role, add one** in the same change, never an arbitrary
   value. A type, radius, control or motion value goes in its TypeScript table
   (`TYPE`, `RADIUS`, `CONTROL` …), then `npm run tokens`; `cn` learns the key
   by itself. A colour is a variable in `styles/themes/` registered in
   `styles/tokens/colour.css`. A new token family also needs an entry in
   `recipe.ts`. Add its doc row and run `npm run manifest`.
4. **Merge classes with `cn` from `@/design/tokens`.** It knows every custom
   family, so a later `text-footnote` replaces `text-body` and `rounded-full`
   replaces `rounded-card`; a plain merge keeps both.
5. **Put movement in the page's `theme.tsx`**, never in the component (chapter
   6).
6. **Write every class in Tailwind's canonical form:** `wrap-anywhere`, not
   `[overflow-wrap:anywhere]`; `h-lh`, not `h-[1lh]`; `z-150`, not `z-[150]`.
   `npm run tailwind:fix` rewrites them (`scripts/tailwind-canonical.mjs`).
7. **Look at it on a quiet page and on a strongly coloured one**, then run the
   checklist (section 11.2).

## 1.4 The ten rules

1. **Colour comes from roles.** Tailwind's palette is off.
2. **Opacity moves in 5% steps.** No `/[0.07]`.
3. **Type is a step.** `text-caption` … `text-display-xl` carry size, line,
   tracking and weight; no other `text-*` size.
4. **Controls sit on the ladder:** xs 24, sm 32, md 40, lg 48.
5. **Radius is a named token.** A frame nested in a frame uses `nested()`.
6. **Stacking comes from `Z_INDEX`** (`src/design/tokens/shape.ts`).
7. **Depth is glass, ring and `shadow-raised`.** Tailwind's shadows are off; a
   shadow is a shadow token or nothing. No bare `<img>`: use `Image`.
8. **Motion belongs to the page.** Timing comes from `pace.ts`; components only
   name roles (`data-part`, `data-section`, `data-kind`).
9. **A glass surface is one element with one glass class.** Never blur or fade
   a glass ancestor; no new refraction or mask system.
10. **`primary` is the submit action and nothing else.** A control rests at
    `content-secondary` or brighter and rises to `content`; a chosen control is
    never primary.

Every control works from the keyboard and draws the one focus look (section
7.2); walk a new screen with Tab before calling it done.

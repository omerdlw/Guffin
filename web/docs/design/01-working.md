# 1. Working with the system

Where the design system lives, where a component comes from, the workflow for a
UI change, and the ten rules. Read this before any UI work; the idea behind it
all is in the [README](README.md).

## 1.1 Where things live

```
src/app/globals.css        imports Tailwind and each file in src/design/styles, in order; the reset
src/app/layout.tsx         fonts (Geist → --font-geist, Newsreader → --font-newsreader,
                           Zuume → --font-zuume, Ultra → --font-ultra)
src/app/providers.tsx      mounts DesignProvider, GlassEngine, LiquidTouch,
                           ActionArrival, Cursor, ScrollDriver, the dock registry

src/ui/                    the one door features and the app import through
  index.ts                 @/ui: components, surfaces, dock pieces, cn, recipe,
                           DesignProvider
  tokens.ts                @/ui/tokens: every foundation (no React)

src/design/
  styles/                  imported by globals.css in this order:
    tokens.css             @theme static: type scale, radii, control heights,
                           tracking-*, spacing-fib-*, spacing-dock-shelf, fonts;
                           Tailwind palette, sizes, radii, shadows, easings off;
                           every colour token mapped to a CSS variable
    themes.css             the values: one dark theme on :root (ink, fills,
                           edges, chosen, glass, room), weights
    utilities.css          center, lift, type-*, stars, scrollbar-none; ends
                           with deal-*, generated from DEAL (dealCss())
    effects.css            ui-sheen, ui-skeleton(-soft), ui-dots/ui-dot
    interaction.css        outline: none on every focus; soft transitions
                           (--soft-in/out/ease); ui-iris; tooltip motion
    liquid.css             the glass material (chapter 9)
    components.css         the dock's arrival, fold and touch transitions;
                           what module motion cannot reach (--modal-glass);
                           ui-slide; [data-cinematic] selection, cine-lens,
                           cine-card
  foundations/             no React
    harmony.ts               the seeds: PHI, fib(), semitone(), INTERVAL, snap()
    type.ts                  the type scale computed from them
    colour.ts                OKLab, APCA, the ink ladder, HEAT, RIM
    paint.ts                 colours for places a class cannot reach
    geometry.ts              RADIUS, nested(), RADIUS_PITCH, CONTROL_PITCH
    layout.ts                page frame, columns, DEAL, headline and prose classes
    tones.ts                 TONES, STATE, FILL, WELL, WELL_HOVER, TONE,
                             PRIMARY, INLINE_LINK; SHELL, FLOAT, TIP, BACKDROP,
                             DIM, CHOSEN: the one glass vocabulary
    z-index.ts               Z_INDEX, the only stacking values
  recipe.ts                MERGE (cn vocabulary), cn, recipe(): a Guffin recipe
  provider.tsx             DesignProvider: module themes and motion, the
                           components and icons the framework's modules draw
                           with (Button, Glyph, Spinner, FloatTip;
                           FRAMEWORK_ICONS in theme/index.ts), tip timing
  ambient.ts               the page's light, taken from the picture (section 3.1)
  theme/                   index.ts (themes, FRAMEWORK_ICONS, the ambient,
                           controls and error themes), dock.ts, dock-motion.ts,
                           modal.ts, context-menu.ts, notification.ts,
                           motion.ts (module motion vocabulary)
  glass/                   the glass engine (chapter 9): engine, materials,
                           maps (+ worker, map-source, png), spring (thumbs),
                           feel.ts, liquid-touch.ts (swell and press, section 7.1)
  dock/                    commands.ts (the command row and its take-over),
                           compact.tsx, clear.tsx, hover.ts
  surface/                 surface.tsx (SurfaceStage, SurfacePart, DockAction…),
                           classes.ts (rowVariants, tileVariants, SURFACE_*),
                           prose.tsx, define.ts (defineSurface), lazy.ts
                           (lazySurface: load on first intent)
  components/              every component Guffin draws, its look and behaviour;
                           icon.tsx registers the bundled icons (icons.json);
                           tooltip/ holds Tooltip and the floating tip the
                           framework's modules use
  fonts/                   Zuume

src/motion/                the motion engine (chapter 6); choreography/pace.ts
                           is the shared timing vocabulary
src/features/<x>/motion.tsx  a page's choreography
```

## 1.2 Where a component comes from

Every component is Guffin's (`src/design/components/<name>`, imported from
`@/ui`): its behaviour and
its look live in its own file, the look as `recipe()` groups (`BUTTON`, `INPUT`,
`IMAGE`…) that callers may also call directly. The framework ships no UI
components to import.

| Component                                                                                                                            | Import from                               | Notes                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `Button`                                                                                                                             | `@/design/components/button`              | `BUTTON`; `intent size shape icon width loading`                                                 |
| `Input`                                                                                                                              | `@/design/components/input`               | `INPUT.field` (the shell), `INPUT.control`; `size="md"` by default; `icon`, `start`, `end` slots |
| `Textarea`                                                                                                                           | `@/design/components/input`               | `INPUT.area`, `INPUT.areaControl`                                                                |
| `Switch`                                                                                                                             | `@/design/components/switch`              | Guffin's own: a knob that turns to glass                                                         |
| `SegmentedControl`                                                                                                                   | `@/design/components/segmented-control`   | Guffin's own: an indicator that turns to glass; `SurfaceSegmentedControl` for the dock's shelf   |
| `Select`                                                                                                                             | `@/design/components/select`              | Guffin's own, drawn by `SELECT`; opens centred on the chosen option                              |
| `Tooltip`, `TOOLTIP`                                                                                                                 | `@/design/components/tooltip/tooltip`     | CSS-anchored tip; `TOOLTIP` holds its classes for hand-drawn tips                                |
| `Icon`                                                                                                                               | `@/design/components/icon`                | `center`, 20px; Iconify names, `solar:` set first; `Glyph` is the raw icon                       |
| `Carousel`                                                                                                                           | `@/design/components/carousel`            | Arrows on the picture, pans with the stage's `glide`; `deal` (section 5.4)                       |
| `Image`, `Avatar`                                                                                                                    | `@/design/components/image`, `avatar`     | `Image layout fit`; never a bare `<img>`                                                         |
| `Loader`, `Spinner`                                                                                                                  | `@/design/components/loader`              | `LOADER`                                                                                         |
| `HighlightGroup`, `useHighlight`                                                                                                     | `@/design/components/highlight`           | One shared hover fill for a list                                                                 |
| `SkeletonBlock`, `SkeletonLines`, `SKELETON`, `SectionHeaderSkeleton`, `TabsSkeleton`, `CarouselSkeleton`                            | `@/design/components/skeleton`            | Page skeleton helpers                                                                            |
| `Link`, `DockLink`, `ExternalLink`, `TextButton`, `FactLink`, `linkVariants`                                                         | `@/design/components/link`                | `variant`: `inline reveal hairline label quiet`                                                  |
| `MediaCard`                                                                                                                          | `@/design/components/media-card`          | A picture that is a target; `aspect framed`; `data-kind="media"`                                 |
| `ActionLabel`, `ActionIcon`, `ActionArrival`                                                                                         | `@/design/components/action-content`      | What a dock action shows, and how it changes                                                     |
| `SurfaceStage`, `SurfacePart`, `SurfaceSwap`, `SurfaceExtension`, `SurfaceAnchor`, `DockAction`, `SurfaceSearch`, `useSurfaceSearch` | `@/design/surface/surface`                | Inside a dock surface (section 8.3)                                                              |
| `rowVariants`, `tileVariants`, `SURFACE_*`                                                                                           | `@/design/surface/classes`                | Rows, tiles and their anatomy                                                                    |
| `SurfaceProse`                                                                                                                       | `@/design/surface/prose`                  | Long text inside a surface                                                                       |
| `useConfirm`, `useConfirmedAction`                                                                                                   | `@/design/components/confirm`             | A confirmation as a dock HUD                                                                     |
| `BACKDROP_HERO`, `BACKDROP_HERO_MASK`, `BackdropHeroSkeleton`, `PORTRAIT_MEDIA`                                                      | `@/design/components/backdrop`            | The page's hero picture, its mask, and the phone width where a portrait stands in for it         |
| `Room`, `useShowing`                                                                                                                 | `@/design/components/room`                | The room's atmosphere: vignette, grain, house lights                                             |
| `Logo`, `RouteError`                                                                                                                 | `@/design/components/logo`, `route-error` |                                                                                                  |

| Something else                              | Where                              |
| ------------------------------------------- | ---------------------------------- |
| The reset and the CSS imports, nothing else | `src/app/globals.css`              |
| A component's CSS Tailwind cannot write     | `src/design/styles/components.css` |
| Page choreography                           | `src/features/*/motion.tsx`        |
| Framework slots: dock, modal, menu, toast   | `src/design/theme/<module>.ts`     |

## 1.3 Workflow for a UI change

1. **Look for an existing component or recipe** (sections 1.2 and 8.1) before
   writing classes. Most surfaces are one tone (`TONES.*`, `TONE.*`), one layer
   (`SHELL`, `FLOAT`, `TIP`) or one component with props.
2. **Compose from roles:** colour in chapter 3, type in 4, shape in 5, states
   in 7.
3. **If a value has no role, add one** in the same change: the variable in
   `themes.css`, its token in `tokens.css`, the TypeScript mirror if one exists
   (`RADIUS`, `Z_INDEX`), the `recipe.ts` merge list for a new token family member,
   and a row in these docs. Never an arbitrary value.
4. **Merge classes with `cn` from `@/ui`.** It knows every custom family,
   so a later `type-meta` replaces `type-body` and `rounded-full` replaces
   `rounded-card`. A `cn` that does not know them keeps both.
5. **Put movement in the page's `motion.tsx`**, never in the component (chapter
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
3. **Type is `type-*`.** `text-*` is colour only, never a size.
4. **Controls sit on the ladder:** xs 24, sm 32, chrome 36, md 40, lg 48.
5. **Radius is a named token.** A frame nested in a frame uses `nested()`.
6. **Stacking comes from `Z_INDEX`** (`src/design/foundations/z-index.ts`).
7. **Depth is glass, ring and `lift`.** Tailwind's shadows are off; a shadow is
   a shadow token or nothing. No bare `<img>`: use `Image`.
8. **Motion belongs to the page.** Timing comes from `pace.ts`; components only
   name roles (`data-part`, `data-section`, `data-kind`).
9. **A glass control is one `liquid liquid-lens` element.** Never blur or fade a
   liquid ancestor; no new refraction or mask system.
10. **`primary` is the submit action and nothing else.** A control rests at
    `ink-body` or brighter and rises to `ink`; a chosen control is never
    primary.

Keyboard focus is deliberately absent: Tab is blocked and nothing draws a focus
outline or a `focus-visible:` state (section 7.2).

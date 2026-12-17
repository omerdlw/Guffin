# 11. Mistakes and checklist

What goes wrong most often, what to check before calling UI work done, and how
the rules are enforced.

## 11.1 Common mistakes

| Don't                                                                   | Do                                                                                                          |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `bg-white/[0.07]`, `text-[13px]`, `rounded-[14px]`                      | `bg-fill-hover`, `text-body`, `rounded-card`                                                                |
| `text-sm`, `text-gray-400`                                              | `text-body`, `text-content-tertiary`                                                                        |
| `shadow-lg`, `drop-shadow-*`                                            | Nothing: separate with glass, ring and frost                                                                |
| `bg-surface-overlay backdrop-blur-*` on floating chrome                 | `SHELL` / `FLOAT` / `TIP` (liquid glass)                                                                    |
| A glass control inside the dock                                         | `WELL` + `WELL_HOVER`: never glass on glass                                                                 |
| A new lens, mask or refraction for a control                            | The liquid material (chapter 9)                                                                             |
| `z-50`, `z-[999]`                                                       | `Z_INDEX` (`styles.zIndex` in a module theme)                                                               |
| `cn` from the framework or `clsx` alone                                 | `cn` from `@/design/tokens`                                                                                 |
| A `transition-*` / `duration-*` class on a component                    | A role in the page's `theme.tsx`                                                                            |
| An animated `blur` in an entrance, hover or scroll drift                | Opacity, translate, scale on the page's one way to move (chapter 6); a picture's `premiere()` or `expose()` |
| `focus-visible:*` classes, a focus style of a component's own           | Nothing: the one unlayered keyboard-only outline in `base.css` (chapter 7) draws every focus                |
| `hover:underline`                                                       | `underline decoration-transparent hover:decoration-current`                                                 |
| A link that dims to `content-secondary` on hover                        | Rest at `content` or `content-secondary`, rise to `content`                                                 |
| A white chosen tab or an accent submit button                           | Chosen: `intent="chosen"`. Submit: `intent="primary"`                                                       |
| `bg-white text-black`, `bg-black/70`                                    | `bg-action text-content-inverse`, `bg-surface-overlay`                                                      |
| A second theme, a `data-theme` branch or a `prefers-color-scheme` query | One role, one value in `styles/themes/`                                                                     |
| `${a} ${on ? "x" : "y"}` class strings                                  | A variant: `<Button intent={on ? "chosen" : "neutral"}>`                                                    |
| A component's keyframes in `globals.css`, or a file for a few lines     | the component's file in `styles/` (or `utilities.css` for a utility)                                        |
| `h-9` / `h-11` on a control                                             | A rung of the ladder: `h-control-md`, `h-control-lg`                                                        |
| A copied input style                                                    | `<Input>`                                                                                                   |
| A positive `tabIndex`, `outline: none` on a control                     | Nothing: Tab follows the DOM; `Keyboard` (`provider.tsx`) sets `data-keyboard` for fields                   |
| `opacity` or `transform` classes on a part                              | A wrapper element that owns the class                                                                       |
| Your own `requestAnimationFrame` loop or smooth-scroll lib              | `mountScene` (`src/motion/core/scene.ts`), the engine, or `drive` (`liquid-glass.theme.ts`)                 |
| `router.push` to leave a page                                           | `useDockActions().navigate`, which waits for the stage                                                      |
| `text-content-quaternary` on a date                                     | `text-content-tertiary`                                                                                     |
| A hover background on a row in a list                                   | `HighlightGroup` / `useHighlight`                                                                           |
| An open select or list whose wheel scrolls the page behind it           | `useScrollLock(isOpen)` from `/hooks` (`<Select>` does it)                                                  |

## 11.2 Checklist

Before finishing UI work:

- [ ] Every colour, size, radius and duration is a role from these docs.
- [ ] Controls sit on the geometry ladder and are drawn by a recipe.
- [ ] Looked at on a quiet page and on a strongly coloured film's page (the
      ambient follows the picture); a role that looks wrong is retuned in
      `styles/themes/`, not patched at the call site.
- [ ] No arbitrary value for colour, type, radius, shadow or opacity.
- [ ] No focus style of a component's own (no `focus-visible:*` class, no
      `outline: none`): the keyboard-only outline in `base.css` draws it.
- [ ] Controls rest at `content-secondary` or brighter and rise to `content`.
- [ ] Chosen uses `TONE.chosen`; the submit action uses `intent="primary"`.
- [ ] Floating chrome is liquid glass; nothing inside the dock is glass.
- [ ] Nested radii come from `nested()` or `rounded-inset`.
- [ ] Classes are merged with `cn` from `@/design/tokens`.
- [ ] Controls are design-system components with props, not class strings.
- [ ] Components only name roles; any motion is written in the page's
      `theme.tsx`.
- [ ] The page's `main` carries `ui-scene`; a surface uses `SurfaceStage`.
- [ ] Reduced motion was tried: the page still reads.
- [ ] Every page sharing a changed stage, surface or the dock was checked, in
      every role.
- [ ] With a select (or any floating list) open, the page does not scroll.
- [ ] `npm run typecheck`, `npm run lint`, `npm test`, `npm run audit:design`
      and `npm run format:check` pass.

## 11.3 How the rules are enforced

The rules are enforced, not only listed. `npm run lint` runs
`guffin/class-roles` (`scripts/eslint-guffin.mjs`), which rejects a class string
that names a raw value: arbitrary opacity, a shadow outside a token, Tailwind
palette colours, type sizes, radii, tracking and weights, raw white and black,
`hover:underline`, arbitrary transition classes, and a raw length or colour in
a page's class (a length a feature needs lives in its own `classes.ts`, or in
`src/design`). The patterns live in
`scripts/design-rules.mjs`, with the files allowed an animation loop of their
own. `npm run lint:css` (stylelint, `stylelint.config.mjs`) rejects raw colours
outside `styles/tokens/` and `styles/themes/`, a radius that is not a `--radius-*`
token, and a duration or curve written in CSS.

`npm run audit:design` runs stylelint and the same patterns line by line over
every file (`scripts/design-audit.mjs`, which also catches the animation
library outside `src/motion` and unlisted animation loops), then the canonical Tailwind check, `docs:check` and the drift tests, which hold these docs and `docs/design/manifest.json` to the
code.

A test also holds the stylesheets to a budget of custom properties (158): a
new property has to replace one or be used twice.

`docs/design/manifest.json` is the design system as data (tokens, theme
variables, radii, z-indexes, the motion vocabulary, every stage's parts
and sections, components, surfaces, animation loops), generated from the code by
`npm run manifest`. When a change moves any of it, run that and commit the new
manifest with the change.

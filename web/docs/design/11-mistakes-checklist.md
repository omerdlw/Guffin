# 11. Mistakes and checklist

What goes wrong most often, what to check before calling UI work done, and how
the rules are enforced.

## 11.1 Common mistakes

| Don't                                                                   | Do                                                                                          |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `bg-white/[0.07]`, `text-[13px]`, `rounded-[14px]`                      | `bg-fill-hover`, `type-control`, `rounded-card`                                             |
| `text-sm`, `text-gray-400`                                              | `type-body`, `text-ink-muted`                                                               |
| `shadow-lg`, `drop-shadow-*`                                            | Nothing: separate with glass, ring and frost                                                |
| `bg-glass backdrop-blur-*` on floating chrome                           | `SHELL` / `FLOAT` / `TIP` (liquid glass)                                                    |
| A glass control inside the dock                                         | `WELL` + `WELL_HOVER`: never glass on glass                                                 |
| A new lens, mask or refraction for a control                            | The liquid material (chapter 9)                                                             |
| `z-50`, `z-[999]`                                                       | `Z_INDEX` (`styles.zIndex` in a module theme)                                               |
| `cn` from the framework or `clsx` alone                                 | `cn` from `@/design`                                                                        |
| A `transition-*` / `duration-*` class on a component                    | A role in the page's `theme.tsx`                                                            |
| An animated `blur` outside `rise`, or on glass                          | `rise(weight)` for entrances; opacity, translate, scale elsewhere                           |
| An inset box-shadow ring or bevel on a `rounded-*` element              | `ring-1 ring-inset ring-<colour>` (drawn on the curve) or the rim; a bevel is a gradient    |
| `clip-path` of your own, or an outer shadow on a clip that is not open  | `rounded-<token>` or `cornerStyle(r)`; a clip of your own uses `cornerPath`                 |
| `rounded-card` on a box under `2p` (a 32px control)                     | A smaller token or `rounded-full` (`scripts/corner-sweep.mjs`)                              |
| `focus-visible:*`, `group-focus-visible:*`, `:focus-visible` in CSS     | Nothing: Guffin has no keyboard focus state; `hover:` alone                                 |
| `hover:underline`                                                       | `underline decoration-transparent hover:decoration-current`                                 |
| A link that dims to `ink-body` on hover                                 | Rest at `ink` or `ink-body`, rise to `ink`                                                  |
| A white chosen tab or a grade submit button                             | Chosen: `intent="chosen"`. Submit: `intent="primary"`                                       |
| `bg-white text-black`, `bg-black/70`                                    | `bg-primary text-on-primary`, `bg-glass`                                                    |
| A second theme, a `data-theme` branch or a `prefers-color-scheme` query | One role, one value in `styles/themes/`                                                     |
| `${a} ${on ? "x" : "y"}` class strings                                  | A variant: `<Button intent={on ? "chosen" : "neutral"}>`                                    |
| A component's keyframes in `globals.css`, or a file for a few lines     | the component's file in `styles/` (or `utilities.css` for a utility)                        |
| `h-9` / `h-11` on a control                                             | A rung of the ladder: `h-control-chrome`, `h-control-lg`                                    |
| A copied input style                                                    | `<Input>`                                                                                   |
| `tabIndex`, a skip link, a focus ring or outline                        | Nothing: Tab is blocked globally (`provider.tsx`), outlines are off                         |
| `opacity` or `transform` classes on a part                              | A wrapper element that owns the class                                                       |
| Your own `requestAnimationFrame` loop or smooth-scroll lib              | `mountScene` (`src/motion/core/scene.ts`), the engine, or `drive` (`liquid-glass.theme.ts`) |
| `router.push` to leave a page                                           | `useDockActions().navigate`, which waits for the stage                                      |
| `text-ink-faint` on a date                                              | `text-ink-muted`                                                                            |
| A hover background on a row in a list                                   | `HighlightGroup` / `useHighlight`                                                           |
| An open select or list whose wheel scrolls the page behind it           | `useScrollLock(isOpen)` from `/hooks` (`<Select>` does it)                                  |

## 11.2 Checklist

Before finishing UI work:

- [ ] Every colour, size, radius and duration is a role from these docs.
- [ ] Controls sit on the geometry ladder and are drawn by a recipe.
- [ ] Looked at on a quiet page and on a strongly coloured film's page (the
      ambient follows the picture); a role that looks wrong is retuned in
      `styles/themes/`, not patched at the call site.
- [ ] No arbitrary value for colour, type, radius, shadow or opacity.
- [ ] No `focus-visible` anywhere (classes, CSS, choreography); Tab stays
      blocked.
- [ ] Controls rest at `ink-body` or brighter and rise to `ink`.
- [ ] Chosen uses `TONE.chosen`; the submit action uses `intent="primary"`.
- [ ] Floating chrome is liquid glass; nothing inside the dock is glass.
- [ ] Nested radii come from `nested()` or `rounded-inset`.
- [ ] Classes are merged with `cn` from `@/design`.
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
`hover:underline`, arbitrary transition classes. The patterns live in
`scripts/design-rules.mjs`, with the files allowed an animation loop of their
own. `npm run lint:css` (stylelint, `stylelint.config.mjs`) rejects raw colours
outside `styles/tokens/` and `styles/themes/`, a radius that is not a `--radius-*`
token, and a duration or curve written in CSS.

`npm run audit:design` runs stylelint and the same patterns line by line over
every file (`scripts/design-audit.mjs`, which also catches retired motion
systems and the animation library outside `src/motion`), then `docs:check` and
the drift tests, which hold these docs and `docs/design/manifest.json` to the
code.

`docs/design/manifest.json` is the design system as data (tokens, theme
variables, radii, z-indexes, the motion vocabulary, every stage's tempo, parts
and sections, components, surfaces, animation loops), generated from the code by
`npm run manifest`. When a change moves any of it, run that and commit the new
manifest with the change.

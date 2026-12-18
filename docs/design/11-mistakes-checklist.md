# 11. Mistakes and checklist

Common mistakes, the checklist before calling UI work done, and how the rules
are enforced.

## 11.1 Common mistakes

| Don't                                                                   | Do                                                                                                          |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `bg-white/[0.07]`, `text-[13px]`, `rounded-[14px]`                      | `bg-fill-hover`, `text-body`, `rounded-tile`                                                                |
| `text-sm`, `text-gray-400`                                              | `text-body`, `text-content-tertiary`                                                                        |
| `shadow-lg`, `drop-shadow-*`                                            | Nothing: separate with glass, ring and frost                                                                |
| `bg-surface-overlay backdrop-blur-*` on floating chrome                 | Liquid glass: `TONE.glass`, or a layer from section 8.2                                                     |
| A glass control inside the dock                                         | `WELL` + `WELL_HOVER`: never glass on glass                                                                 |
| A new lens, mask or refraction for a control                            | The liquid material (chapter 9)                                                                             |
| `z-50`, `z-[999]`, a literal `zIndex`                                   | `Z_INDEX` (`styles.zIndex` in a module theme)                                                               |
| `cn` from the framework or `clsx` alone                                 | `cn` from `@/design/tokens`                                                                                 |
| A `transition-*` / `duration-*` class on a component                    | A role in the page's `theme.tsx`                                                                            |
| An animated `blur` in an entrance, hover or scroll drift                | Opacity, translate, scale on the page's one way to move (chapter 6); a picture's `premiere()` or `expose()` |
| `focus-visible:*` classes, a focus style of a component's own           | Nothing: the keyboard-only outline in `base.css` (chapter 7) draws every focus                              |
| `hover:underline`                                                       | `underline decoration-transparent hover:decoration-current` (`<Link variant="reveal">`)                     |
| A link that dims to `content-secondary` on hover                        | Rest at `content` or `content-secondary`, rise to `content`                                                 |
| A white chosen tab or an accent submit button                           | Chosen: `intent="accent"`. Submit: `intent="primary"`                                                       |
| `bg-white text-black`, `bg-black/70`                                    | `bg-action text-content-inverse`, `bg-surface-overlay`                                                      |
| A second theme, a `data-theme` branch or a `prefers-color-scheme` query | One role, one value in `styles/themes/`                                                                     |
| `${a} ${on ? "x" : "y"}` class strings                                  | A variant: `<Button intent={on ? "accent" : "neutral"}>`                                                    |
| A component's keyframes in `globals.css`, or a file for a few lines     | The component's file in `styles/` (or `utilities.css` for a utility)                                        |
| `h-9` / `h-11` on a control                                             | A rung of the ladder: `h-control-md`, `h-control-lg`                                                        |
| A copied input style, a raw `<button>` in a page                        | `<Input>`, `<Button>`                                                                                       |
| A positive `tabIndex`, `outline: none` on a control                     | Nothing: Tab follows the DOM; `Keyboard` (`provider.tsx`) sets `data-keyboard` for fields                   |
| `opacity` or `transform` classes on a part                              | A wrapper element that owns the class                                                                       |
| Your own `requestAnimationFrame` loop or smooth-scroll library          | `mountScene` (`src/motion/core/scene.ts`), the engine, or `drive` (`liquid-glass.theme.ts`)                 |
| `router.push` to leave a page                                           | `useDockActions().navigate`, which waits for the stage                                                      |
| `text-content-quaternary` on a date                                     | `text-content-tertiary`                                                                                     |
| A hover background on a row in a list                                   | `HighlightGroup` / `useHighlight`                                                                           |
| An open select or list whose wheel scrolls the page behind it           | `useScrollLock(isOpen)` from `@omerdlw/base-framework/hooks` (`<Select>` does it)                           |
| A comment in code                                                       | Nothing: code carries no comments; only ESLint and stylelint directives remain                              |

## 11.2 Checklist

Before finishing UI work:

- [ ] Nothing from the left column of 11.1 is in the change.
- [ ] Every colour, size, radius and duration is a role from these docs; a
      missing role was added, not worked around.
- [ ] Controls are components with props, on the control ladder.
- [ ] Looked at on a quiet page and on a strongly coloured film's page; a role
      that looks wrong is retuned in `styles/themes/`, not at the call site.
- [ ] Nested radii come from `nested()` or `rounded-inset`.
- [ ] Motion is written in the page's `theme.tsx`; the page's root carries
      `ui-scene`, a surface uses `SurfaceStage`.
- [ ] Reduced motion was tried: the page still reads.
- [ ] Every page sharing a changed stage, surface or the dock was checked.
- [ ] `npm run typecheck`, `npm run lint`, `npm test`, `npm run audit:design`
      and `npm run format:check` pass.

## 11.3 How the rules are enforced

**`npm run lint`** (`eslint.config.mjs`):

- `guffin/class-roles` (`scripts/eslint-guffin.mjs`) rejects a class string
  that names a raw value: palette colours, arbitrary opacity, type sizes,
  radii, shadows, raw white and black, and a raw length or colour in a page (a
  length a feature needs lives in its `classes.ts`). The patterns are
  `CLASS_ROLES` in `scripts/design-rules.mjs`.
- Other rules reject an arbitrary `z-` class or one above 20, a literal
  `zIndex`, Tailwind timing classes, a `requestAnimationFrame` outside
  `ANIMATION_LOOPS`, and an import across the layers (section 8.4).

**`npm run lint:css`** (stylelint, `stylelint.config.mjs`) rejects a raw colour
in any property but a custom property or mask, a radius that is not a
`--radius-*` token, and a duration or curve in `transition` or `animation`
(outside `src/motion`).

**`npm run audit:design`** runs stylelint, the same patterns over every file
(`scripts/design-audit.mjs`, which also catches the animation library outside
`src/motion`), the canonical Tailwind check, `docs:check` and
`tests/design.test.ts`, which holds these docs and the manifest to the code. A
test caps the stylesheets at 158 custom properties: a new one has to replace
one or be used twice.

`docs/design/manifest.json` is the design system as data (tokens, theme
variables, radii, z-indexes, motion vocabulary and stages, surfaces, animation
loops). When a change moves any of it, run `npm run manifest` and commit the
result with the change.

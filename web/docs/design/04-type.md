# 4. Type

Three faces, twelve steps. Text is sized only through `text-*` steps; each step
carries its own size, line height, tracking and weight, so one class sets all
four. Sizes are in rem, so the browser's text size setting works.

**Source of truth:** `src/design/tokens/type.ts` (the steps),
`src/design/styles/tokens/type.css` (the written result),
`src/design/tokens/layout.ts` (headlines and prose).

## 4.1 Faces

| Face       | Variable                           | Loaded in                                   | For                                                                                                         |
| ---------- | ---------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Geist      | `--font-geist` → `font-sans`       | `next/font/google` in `src/app/layout.tsx`  | The interface: every control, label, figure and the synopsis; variable on `wght`                            |
| Newsreader | `--font-newsreader` → `font-serif` | `next/font/google` in `src/app/layout.tsx`  | The reading voice: biography, tagline (italic), the home lead (the synopsis and review cards read in Geist) |
| Zuume      | `--font-zuume` → `font-zuume`      | `next/font/local` (`zuume-bold.woff2`, 700) | The headline ladder and big figures, always uppercase bold                                                  |
| Ultra      | `--font-rating` → `font-rating`    | `next/font/google` in `src/app/layout.tsx`  | The film's certificate only (R, PG-13), as the rating mark prints it; not preloaded                         |

`--font-*` is reset in the system tokens; only these four exist. The serif is
never set below `text-callout`, and never on a control, label or figure:
`PROSE_TYPE` carries it for long-form reading.

## 4.2 Scale

The steps are Tailwind's own `text-*` theme keys. Tailwind's sizes (`text-sm` …)
are off, and so are arbitrary ones (`text-[13px]`) except the marquee. A step
beside a colour (`text-body text-content`) is two different things; `cn` knows
the twelve steps, so a later step replaces an earlier one. `npm test`
(`tests/design.test.ts`) holds `styles/tokens/` and this table to `type.ts`.

| Utility           | Size / line                 | Tracking | Weight | For                                       |
| ----------------- | --------------------------- | -------: | -----: | ----------------------------------------- |
| `text-caption`    | 11 / 16                     | +0.013em |    500 | Labels, badges, calendar digits           |
| `text-footnote`   | 12 / 16                     | +0.008em |    400 | Dates, counts, small controls, tooltips   |
| `text-body`       | 14 / 20                     |        0 |    400 | The default interface text and controls   |
| `text-callout`    | 16 / 24                     | −0.005em |    400 | Card titles, large controls, the synopsis |
| `text-reading`    | 16 / 26, 17 / 28 from 40rem | −0.003em |    400 | Newsreader prose (`PROSE_CLASS`)          |
| `text-title`      | 18 / 24                     | −0.009em |    600 | Section, list and dialog titles           |
| `text-heading`    | 24 / 30                     | −0.014em |    600 | Page headings and figures inside a layer  |
| `text-figure`     | 40 / 1                      |        — |    700 | Zuume numerals and titles inside a card   |
| `text-display-sm` | 36 to 60 / 1                |        — |    700 | The Zuume headlines, longest titles       |
| `text-display-md` | 48 to 72 / 1                |        — |    700 |                                           |
| `text-display-lg` | 60 to 96 / 1                |        — |    700 |                                           |
| `text-display-xl` | 72 to 128 / 1               |        — |    700 | The shortest titles                       |

The display steps are fluid: each runs from its smaller size at 640px to its
larger at 1024px (`clamp()` on the viewport width) and holds outside that.
`text-figure` is fixed, so a numeral in a card does not grow on a wide screen.
`text-reading` takes its larger size by overriding its variables on `:root` from
40rem. Nothing is set under 11px.

## 4.3 Line height

Use the step's own. Beyond it: `leading-none` only to override a smaller step
(a badge), `leading-3` to `leading-9` (the 4px grid) for a paragraph, and
`leading-crop` (0.8) to set a Zuume figure on its caps. The display and figure
steps already have a line height of 1. `tight`, `snug`, `relaxed` and arbitrary
line heights are off.

## 4.4 Tracking

Tracking lives in the step: small text opens, large text closes in a little, and
Zuume sets its own spacing, so the figure and display steps have none. A
`tracking-*` class beside a step wins over the step's own. Never add tracking by
hand, except through these three roles:

| Token              | Value  | For                                            |
| ------------------ | ------ | ---------------------------------------------- |
| `tracking-label`   | 0.08em | Small caps labels                              |
| `tracking-tagline` | 0.12em | A spaced caps line set larger (the cast stage) |
| `tracking-slate`   | 0.32em | The intermission card                          |

## 4.5 Weight

A step carries its weight, so a title needs no `font-semibold` and a display
line no `font-bold`. Add a weight class only to differ from the step:
`font-medium` on a body-size control, `font-semibold` on a caption label,
`font-normal` to return to regular beside a heavier line (a year after a title).
The step's weight reaches every element that sets the step, so text that should
stay regular under a title-sized parent says `font-normal`. Each weight has one
value in `styles/themes/`: light ink on the dark page reads at its nominal
weight.

| Weight            | `styles/themes/` |
| ----------------- | ---------------: |
| normal (the body) |              400 |
| `font-medium`     |              500 |
| `font-semibold`   |              600 |
| `font-bold`       |              700 |

`font-bold` keeps Tailwind's own 700 (no `styles/themes/` row): Zuume's one cut,
badges and the crash screen's glyph.

## 4.6 Headlines

Page headlines are Zuume, uppercase and bold, sized by the length of the text so
a long title steps down instead of wrapping into a wall
(`src/design/tokens/layout.ts`):

```ts
headlineClass(title, TITLE_LIMITS); // movie: TITLE_LIMITS = [26, 37, 49]
// ≤ 26 chars: text-display-xl
// ≤ 37:       text-display-lg
// ≤ 49:       text-display-md
// longer:     text-display-sm
```

- `HEADLINE_BOX` pulls the caps onto the grid (Zuume's ascent sits high: a
  −0.14em top shift rounded to whole pixels, and matching margins).
- `HEADLINE_TYPE` is the face and the largest step, for skeletons.
- `marqueeClass(text, [short, …])` is the detail hero's marquee: a short name is
  set at `W / φ³`, the viewport less its gutters over φ³ (`(100vw − 2rem) / 4.236`,
  `− 3rem` from sm), clamped between 96px and 192px, and a flat 192px
  from lg (`MARQUEE_SIZE`). Past `short` characters it
  falls back to `headlineClass`. It is the one place a size sits off the ladder
  (chapter 10).
- `personNameClass(name)` is the person hero's name on one line: the headline
  ladder one step under a film's title (`PERSON_NAME_LIMITS` 26 / 37
  characters step it down again); on a phone it may balance onto two lines.

## 4.7 Labels and small actions

- **`TONE.label`** is `text-caption font-semibold tracking-label uppercase`. Every
  small caps label uses it. A label set in a badge or the reticle
  adds `tracking-label` itself. A centred label pulls back its last letter's
  tracking with `-mr-(--tracking-label)`.
- **`TONE.link`** is a label-sized action ("More", "Read more"): the label,
  `content-tertiary` rising to `content`.
- **Prose** is `PROSE_CLASS`: `max-w-article text-left font-serif text-reading text-pretty`.

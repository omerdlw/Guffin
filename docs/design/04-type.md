# 4. Type

Four faces, twelve steps. Text is sized only through `text-*` steps; each step
carries its own size, line height, tracking and weight. Sizes are in rem, so
the browser's text size setting works.

**Source of truth:** `src/design/tokens/type.ts` (the steps),
`src/design/styles/tokens/type.css` (generated from it),
`src/design/tokens/layout.ts` (headlines and prose).

## 4.1 Faces

| Face       | Variable                           | For                                                                                                                      |
| ---------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Geist      | `--font-geist` → `font-sans`       | The interface: every control, label and figure, the synopsis and the biography                                           |
| Newsreader | `--font-newsreader` → `font-serif` | The reading voice: the tagline and a role under a person's film (italic), home's lead review, long prose (`PROSE_CLASS`) |
| Zuume      | `--font-zuume` → `font-zuume`      | The headline ladder and big figures, always uppercase bold                                                               |
| Ultra      | `--font-rating` → `font-rating`    | The film's certificate only (R, PG-13), as the rating mark prints it; not preloaded                                      |

All four load in `src/app/layout.tsx`: `next/font/google`, and Zuume's one cut
(`zuume-bold.woff2`, 700) through `next/font/local`. `--font-*` is reset in
`type.css`, so only these four exist. The serif is never set below
`text-callout`, and never on a control, label or figure.

## 4.2 Scale

The steps are Tailwind's own `text-*` theme keys. Tailwind's sizes (`text-sm`
…) are off, and so are arbitrary ones (`text-[13px]`), except the marquee and
an icon's glyph size. A step beside a colour (`text-body text-content`) is two
different things; `cn` knows the twelve steps, so a later step replaces an
earlier one. `npm run tokens` writes `type.css` and this table from `type.ts`.

<!-- tokens:type -->

| Utility           | Size / line                 | Tracking | Weight | For                                         |
| ----------------- | --------------------------- | -------: | -----: | ------------------------------------------- |
| `text-caption`    | 11 / 16                     | +0.013em |    500 | Labels, badges, calendar digits             |
| `text-footnote`   | 12 / 16                     | +0.008em |    400 | Dates, counts, small controls, tooltips     |
| `text-body`       | 14 / 20                     |        0 |    400 | The default interface text and controls     |
| `text-callout`    | 16 / 24                     | −0.005em |    400 | Card titles, large controls, the synopsis   |
| `text-reading`    | 16 / 26, 17 / 28 from 40rem | −0.003em |    400 | Long reading: prose, the synopsis from `sm` |
| `text-title`      | 18 / 24                     | −0.009em |    600 | Section, list and dialog titles             |
| `text-heading`    | 24 / 30                     | −0.014em |    600 | Page headings and figures inside a layer    |
| `text-figure`     | 40 / 1                      |        — |    700 | Zuume numerals and titles inside a card     |
| `text-display-sm` | 36 to 60 / 1                |        — |    700 | The Zuume headlines, longest titles         |
| `text-display-md` | 48 to 72 / 1                |        — |    700 |                                             |
| `text-display-lg` | 60 to 96 / 1                |        — |    700 |                                             |
| `text-display-xl` | 72 to 128 / 1               |        — |    700 | The shortest titles                         |

<!-- /tokens:type -->

The display steps are fluid: each runs from its smaller size at 640px to its
larger at 1024px (`clamp()`) and holds outside that. `text-figure` is fixed, so
a numeral in a card does not grow on a wide screen. `text-reading` steps up at
40rem. Nothing is set under 11px.

## 4.3 Line height

Use the step's own; the display and figure steps already have 1. Beyond it:
`leading-none` only to override a smaller step (a badge), `leading-3` …
`leading-9` (the 4px grid) for a paragraph, and `leading-crop` (0.8) to set a
Zuume figure on its caps. `tight`, `snug`, `relaxed` and arbitrary line heights
are off.

## 4.4 Tracking

Tracking lives in the step: small text opens, large text closes in a little,
and Zuume sets its own, so the figure and display steps have none. A
`tracking-*` class beside a step wins over the step's own. Tailwind's tracking
scale is off; the one role is:

| Token            | Value  | For               |
| ---------------- | ------ | ----------------- |
| `tracking-label` | 0.08em | Small caps labels |

## 4.5 Weight

A step carries its weight, so a title needs no `font-semibold` and a display
line no `font-bold`. Add a weight only to differ from the step: `font-medium`
on a body-size control, `font-semibold` on a caption label, `font-normal` to
return to regular beside a heavier line or under a title-sized parent (the
weight is inherited). The weights are Tailwind's own: 400 (the body), 500, 600
and 700 (Zuume's one cut, figures, badges); lint rejects thin, light,
extrabold and black.

## 4.6 Headlines

Page headlines are Zuume, uppercase and bold, sized by the text's length so a
long title steps down instead of wrapping into a wall (`layout.ts`):

```ts
headlineClass(title, TITLE_LIMITS); // a film: TITLE_LIMITS = [26, 37, 49]
// ≤ 26 chars: text-display-xl
// ≤ 37:       text-display-lg
// ≤ 49:       text-display-md
// longer:     text-display-sm
```

- `HEADLINE_BOX` pulls the caps onto the grid: Zuume's ascent sits high, so a
  −0.14em top shift rounded to whole pixels, with matching margins.
- `HEADLINE_TYPE` is the face and the largest step, for skeletons.
- `marqueeClass(text, limits)` is the detail hero's marquee: a name of up to
  `limits[0]` characters is set at `W / φ³`, the viewport less its gutters over
  φ³ (`(100vw − 2rem) / 4.236`, `− 3rem` from sm), clamped to 96–192px, and a
  flat 192px from lg (`MARQUEE_SIZE`). A longer one falls back to
  `headlineClass` on the remaining limits. It is the one size off the ladder
  (chapter 10).
- `personNameClass(name)` sets a person's, account's or company's name one
  step under a film's title: ≤ 26 characters `text-display-lg`, ≤ 37
  `text-display-md`, longer `text-display-sm`, balanced when it wraps.

## 4.7 Labels and small actions

- **`TONE.label`** is `text-caption font-semibold tracking-label uppercase`.
  Every small caps label uses it; a label set in a badge or the reticle adds
  `tracking-label` itself.
- **`TONE.link`** is a label-sized action ("More", "Read more"): the label,
  `content-tertiary` rising to `content`.
- **Prose** is `PROSE_CLASS`:
  `max-w-measure text-left font-serif text-reading text-pretty`.

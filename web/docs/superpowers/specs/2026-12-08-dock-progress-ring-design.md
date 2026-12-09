# Dock progress ring (design)

## Intent
Show watch progress on the dock's small poster icon as a ring with a percent label, so progress is visible at a glance on season and series pages.

## Goals
- Season page: ring = that season's progress, label = percent. Complete shows a check instead of text.
- Series page: same ring for the whole series.
- Hidden when signed out or nothing watched (icon unchanged).

## Non-goals
- Side surfaces / generic activity system (Dynamic Island style). Possible later.
- Any change to `@omerdlw/base-framework`.

## Approaches
- A) Capsule surfaces beside the dock card + `useActivity` store: closest to Dynamic Island, but larger and needs alignment work.
- B) Ring inside the icon (chosen): dock icon is a `ReactNode`, so no framework change; cheap.
- C) Add side slots to the framework: requires patching node_modules; risky.

## Design
- Generic `ProgressIcon` in `src/design/dock/` (props: poster/children, value 0-100, label, done); SVG ring over the poster, poster dimmed under the label.
- `SeriesPageChrome` is rendered outside `SeriesLogProvider`, so it cannot call `useSeriesLog()`. Provide the dock icon from a component inside the provider (`SeriesDockProgress`).
- Season progress derived from season episodes + `log.cursor` via `isWatched()`; series progress from `watchedCount`/`airedTotal`.
- Test in `tests/series.test.ts` for the season percent computation.

## Left to the builder
Ring sizes/stroke, animation, exact placement of the provider-side component.

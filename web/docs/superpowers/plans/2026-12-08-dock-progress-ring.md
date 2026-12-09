# Dock Progress Ring Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The dock's poster icon shows watch progress as a ring with a percent label on season and series pages.

**Architecture:** A generic `ProgressIcon` (poster + SVG ring + label) lives in `src/design/dock/`. `SeriesPageChrome` sits outside `SeriesLogProvider`, so the icon reads the log from the module-level `kept` store through a new exported hook instead of context. A pure `ringState` helper in `progress.ts` turns a log into `{ percent, done } | null`.

**Tech Stack:** Next.js (see `node_modules/next/dist/docs/` first, per AGENTS.md), React, Tailwind, vitest.

**Spec:** `docs/superpowers/specs/2026-12-08-dock-progress-ring-design.md`

## Global Constraints

- No changes to `@omerdlw/base-framework`.
- Label is a percent (`40%`), not `n/m`. Complete shows a check instead of text.
- Ring hidden (icon unchanged) when signed out, log not loaded, or nothing watched.
- Run `npm run typecheck`, `npm run lint`, `npm test` before each commit.

## Review Focus

- Season with zero aired episodes: no ring, no divide-by-zero.
- Cursor in a later season than the page's season: season shows 100% and done.
- Cursor in an earlier season than the page's season: season shows 0, so ring hidden.
- Series with `airedTotal` 0: no ring.
- Signed-out user or log still loading: icon is the plain poster.

---

### Task 1: `ringState` helper

**Files:**
- Modify: `src/screen/series/progress.ts`
- Test: `tests/series.test.ts` (new `describe("ringState")`)

**Interfaces:**
- Produces: `ringState(aired: readonly Aired[], cursor: Cursor): { done: boolean; percent: number } | null`. Returns `null` when `aired` is empty or nothing is watched; uses `percent()` and `isComplete()`.

- [ ] **Step 1: Write failing tests** in `tests/series.test.ts`: `returns null for no aired episodes`, `returns null when the cursor is before the season`, `reports 50 for 2 of 4`, `reports done at 100 when cursor is past the season` (cursor `{season: 2, episode: 1}` over season-1 episodes).
- [ ] **Step 2: Run** `npx vitest run tests/series.test.ts` — Expected: FAIL (`ringState` not exported).
- [ ] **Step 3: Implement** `ringState` in `progress.ts` as described above.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `feat(series): add ringState progress helper`.

### Task 2: `ProgressIcon` component

**Files:**
- Create: `src/design/dock/progress-icon.tsx`
- Modify: `src/design/index.ts` (export next to `DockLink`)

**Interfaces:**
- Produces: `ProgressIcon({ src, percent, done }: { src: string; percent: number; done: boolean }): JSX.Element` — poster image filling the icon area, SVG ring (stroke from `percent`, animated with the project's `motion`, respecting `useReducedMotion`), centered label `${percent}%`, or a check (`Icon`) when `done`; poster dimmed under the label.

- [ ] **Step 1: Implement** `ProgressIcon`, matching the dock header icon size (`headerIcon` slot, `size-12` in `src/design/dock/theme.ts`) and using existing tokens/`Icon` primitive.
- [ ] **Step 2: Verify** `npm run typecheck && npm run lint` — Expected: clean.
- [ ] **Step 3: Commit** `feat(dock): add ProgressIcon`.

### Task 3: Wire into the series chrome

**Files:**
- Modify: `src/screen/series/log-state.tsx` (export `useStoredSeriesLog(seriesId: number): SeriesLog | null`, reading `kept` by `${userId}:${seriesId}`; `null` when signed out or not loaded)
- Create: `src/screen/series/dock-icon.tsx` — `SeriesDockIcon({ aired, poster, seriesId }: { aired?: readonly Aired[]; poster: string; seriesId: number })`; uses `useStoredSeriesLog`, `ringState(aired ?? seriesAired, log.cursor)`. For the whole series (no `aired`) derive `percent`/`done` from `log.watchedCount`/`log.airedTotal`/`log.completed`. Renders `ProgressIcon` when state is non-null, else `<img>` of the poster as the dock shows today.
- Modify: `src/screen/series/chrome.tsx` — new optional prop `aired?: readonly Aired[]`; the `dock.icon` becomes `<SeriesDockIcon … />` when a poster URL exists (fallback icon unchanged).
- Modify: `src/screen/series/season.tsx` (`SeasonPageContent`) — pass `aired`: the season's episodes with `airDate <= today()`, mapped to `{ airDate, episode, season }`.

**Interfaces:**
- Consumes: `ringState` (Task 1), `ProgressIcon` (Task 2).

- [ ] **Step 1: Implement** the four changes above.
- [ ] **Step 2: Verify** `npm run typecheck && npm run lint && npm test` — Expected: all pass.
- [ ] **Step 3: Verify in browser** on `/series/<id>/season/<n>` signed in: mark episodes and watch the ring and percent update; signed out shows plain poster; complete season shows the check.
- [ ] **Step 4: Commit** `feat(series): show watch progress ring on the dock icon`.

# Series Logging Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let an account log a series (progress cursor, ratings at episode/season/series level, series review, diary, like, watchlist) and browse a Series library.

**Architecture:** One `account_series` row per account+series stores a cursor ("watched up to S·E") and a denormalised count. All cursor rules live in one pure module (`src/screen/series/progress.ts`) shared by server actions and UI. Series get their own tables (including `account_series_reviews` and `account_series_diary`); film tables and triggers are untouched (see the spec's deviation note).

**Tech Stack:** Next.js (read `node_modules/next/dist/docs/` before routes), Drizzle + Postgres (SQL migrations in `scripts/db/migrations`), Vitest, zod, server actions via `src/server/action.ts` (`readAction`/`writeAction`).

**Spec:** `docs/superpowers/specs/2026-12-08-series-logging-design.md`

## Global Constraints

- Specials (season 0) and unaired episodes are not markable and not counted.
- Ratings: 0.5–5 in half steps. Series rating lives in `reviews` (kind `series`); season/episode ratings in `account_series_ratings`.
- Review text belongs only to the series.
- Film tables key on `tmdb_id` alone and a film and series can share an id: series data lives in separate tables and never touches `film_stats`, `account_watched`, `account_diary`, `reviews` or `account_stats`.
- Hero label: `Watching…` (no progress) / `%N Watched` + `N episodes left` / 100% shows a check. Movie button `Watched` → `Watched…`.
- Account routes: `/account/[username]/movies`, `/series`; tab "Films" → "Movies"; old `/watched` redirects to `/movies`.
- Never run `db:migrate` against `.env`'s DATABASE_URL (remote Neon). Verify SQL on a throwaway local Postgres (docker) only.
- Do not stage or commit pre-existing uncommitted changes; stage only files this plan touches.

## Review Focus

- Series and film sharing one TMDB id: marking series 1396 must not change film 1396's watched/review/stats (Task 2 SQL check).
- Unwatching the first episode: cursor becomes null, not (1,0) (Task 1).
- Unmarking episode in the middle of a season / at season start: cursor moves to last aired episode of the previous season (Task 1).
- Series with only specials or zero aired episodes: percent is 0, nothing markable, no divide-by-zero (Task 1).
- New season airs after completion: percent drops, `completed_at` cleared, status Watching (Task 1 `reconcile`).

---

### Task 1: Progress model

**Files:**
- Create: `src/screen/series/progress.ts`
- Test: `tests/series-progress.test.ts`

**Interfaces:**
- Produces:
  - `type Aired = { season: number; episode: number; airDate: string }` (caller passes only season ≥ 1, aired, sorted by season then episode)
  - `type Cursor = { season: number; episode: number } | null`
  - `watchedCount(aired: readonly Aired[], cursor: Cursor): number`
  - `percent(aired, cursor): number` (integer 0–100, 0 when `aired` empty)
  - `episodesLeft(aired, cursor): number`
  - `isComplete(aired, cursor): boolean` (false when `aired` empty)
  - `isWatched(cursor: Cursor, season: number, episode: number): boolean`
  - `cursorFor(aired, scope: { kind: "episode"; season: number; episode: number } | { kind: "season"; season: number } | { kind: "series" }): Cursor` (season → its last aired episode; series → last aired; unknown target → throws `RangeError`)
  - `cursorBefore(aired, season: number, episode: number): Cursor` (previous aired episode, null for the first)
  - `rewatchCursor(): null`

- [ ] **Step 1: Write failing tests** in `tests/series-progress.test.ts` using a fixture of S1×3, S2×2 (plus a season 0 entry that must be ignored by callers): assert `percent` 0 for null cursor and 100 at (2,2); `cursorFor(episode 2,1)` → `{2,1}`; `cursorFor(season 1)` → `{1,3}`; `cursorFor(series)` → `{2,2}`; `cursorBefore(1,1)` → null; `cursorBefore(2,1)` → `{1,3}`; `isWatched({1,3},1,2)` true and `isWatched({1,3},2,1)` false; empty `aired` gives percent 0, `isComplete` false, `episodesLeft` 0; unknown episode throws `RangeError`.
- [ ] **Step 2:** Run `npx vitest run tests/series-progress.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement the signatures above in `progress.ts` (pure, no imports from server code). Count by index in `aired`.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(series): add progress cursor model` (only the two files).

### Task 2: Migration 0003 and schema

**Files:**
- Create: `scripts/db/migrations/0003_series_log.sql`
- Modify: `scripts/db/migrations/meta/_journal.json` (add idx 3 `0003_series_log`; keep the existing uncommitted 0002 entry), `src/server/db/schema.ts`

**Interfaces:**
- Produces Drizzle exports: `accountSeries`, `accountSeriesRatings`, `accountSeriesLikes`, `accountSeriesWatchlist`; `reviews.kind`, `accountDiary.{kind,seasonNumber,episodeNumber}`; `accountStats.{seriesWatchingCount,seriesCompletedCount,seriesWatchlistCount,seriesLikesCount,seriesReviewsCount}`.

- [ ] **Step 1:** Write the SQL per the spec's Data section: four tables (PK `(account_id, tmdb_id)`; ratings PK `(account_id, tmdb_id, season_number, episode_number)` with episode_number nullable via a unique index using `coalesce(episode_number,-1)`; rating check 0.5–5 step 0.5), RLS and grants copied from the film equivalents in `0000_baseline.sql`; `reviews.kind`/`account_diary.kind` text default `'movie'` with check; unique key on reviews becomes `(account_id, tmdb_id, kind) where tmdb_id is not null`; guard `reviews_film_stats`, `reviews_after_write` (watched insert), `account_diary_after_change`, `account_diary_before_write` (latest-entry query adds `kind`), `restore_watched_activity` callers so series rows skip `account_watched`/`film_stats`; diary trigger for series instead updates `account_series.last_watched_at`; extend `refresh_account_stats`. Reuse `private.touch_updated_at` and the existing count triggers.
- [ ] **Step 2:** Start `docker run --rm -d -p 54329:5432 -e POSTGRES_PASSWORD=x postgres:17`, apply `0000`–`0003` in order with `docker exec … psql -v ON_ERROR_STOP=1`. Expected: no errors. (If baseline needs roles/extensions absent locally, create the stub roles it names.)
- [ ] **Step 3:** SQL check: insert a film review and a series review with the same tmdb_id for one account; assert `film_stats.reviews_count` is 1 (film only) and `account_watched` has no row for the series. Record the query in the commit message body.
- [ ] **Step 4:** Update `schema.ts` to mirror the SQL; run `npm run typecheck`. Expected: pass.
- [ ] **Step 5:** Commit `feat(db): series log tables, kind on reviews and diary`.

### Task 3: Server library and actions

**Files:**
- Create: `src/screen/series/log.ts` (server-only reads/writes), `src/screen/series/actions.ts` (`"use server"`), `src/screen/series/log-model.ts` (client-safe types)
- Modify: `src/server/tmdb/series.ts` (add `getAiredEpisodes(seriesId: number): Promise<ActionResult<{ aired: Aired[] }>>` from existing season fetches, specials and future air dates excluded), `src/screen/series/queries.ts`
- Test: `tests/series-log.test.ts`

**Interfaces:**
- Consumes: Task 1 functions, Task 2 tables.
- Produces (`log-model.ts`): `SeriesLog = { cursor: Cursor; watchedCount: number; airedTotal: number; rewatchCount: number; completed: boolean; liked: boolean; watchlist: boolean; review: ReviewInput | null; ratings: { season: Record<number, number>; episode: Record<string, number> } }`, `EMPTY_SERIES_LOG`.
- Produces actions (all `writeAction` except read; scope `"review-change"`, 60/min like `LOG_WRITE`):
  - `getSeriesLogAction(seriesId)` → `{ log: SeriesLog }`
  - `setSeriesProgressAction(seriesId, scope, watchedOn: string | null)` → `{ log, marked: string }` (`marked` = `"Marked through S3·E4"`); `scope` is `{kind:"episode",season,episode}|{kind:"season",season}|{kind:"series"}|{kind:"unmark",season,episode}`; writes one diary entry anchored on the reached episode unless `watchedOn` null; rejects a date before that episode's air date or after today+1 (`DIARY_INSERT_ERRORS` messages reworded for series); removes watchlist row on first progress.
  - `setSeriesRatingAction(seriesId, scope: episode|season|series, rating: number | null)` → `{ log }`; non-null rating also moves the cursor forward only if it is behind that scope (never backward).
  - `saveSeriesLogAction(seriesId, { liked, review, watchedOn })` → `{ log }` (series scope only; review shape reuses `MOVIE_LOG.review`)
  - `restartSeriesAction(seriesId)` (increments `rewatch_count`, cursor null, diary entries flagged rewatch afterwards) and `removeSeriesLogAction(seriesId)` (clears row, ratings, review, like)
  - `setSeriesLibraryAction(seriesId, kind: "liked" | "watchlist", active)` → `{ log }`
- `reconcile(row, aired)` in `log.ts` refreshes `aired_total`, recomputes `completed_at` (cleared when a new episode airs) whenever the owner reads the log.

- [ ] **Step 1: Write failing tests** for the pure parts: the zod scope schema accepts/rejects (`unmark` needs season+episode; season 0 rejected), and `reconcile` drops percent and clears completion when `aired` grows by one episode after completion.
- [ ] **Step 2:** Run `npx vitest run tests/series-log.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `log.ts` helpers (`readSeriesLog(session, accountId, seriesId, aired)`, `reconcile`, `writeProgress`) and `actions.ts` following `src/social/diary/actions.ts` patterns (`writeAction`, `pgError` mapping, snapshot via `seriesSnapshot` — add next to `movieSnapshot` in `src/server/tmdb/client.ts` if absent).
- [ ] **Step 4:** Run the tests plus `npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(series): log actions and cursor persistence`.

### Task 4: Series hero button and log surface

**Files:**
- Create: `src/screen/series/log-actions.tsx` (provider + hero button, modelled on `src/screen/movie/log-actions.tsx`), `src/screen/series/progress-ring.tsx`, `src/screen/series/log.surface.tsx`
- Modify: `src/screen/series/hero.tsx`, `src/screen/series/view.tsx`, `src/social/surfaces.ts` (register `seriesLogSurface`), `src/screen/movie/log-actions.tsx` (label `Watched…`)
- Test: `tests/series-log.test.ts` (label helper)

**Interfaces:**
- Produces: `heroLabel(log: SeriesLog): { title: string; detail: string | null; ring: number }` in `src/screen/series/log-model.ts` — `Watching…` before progress, `%6 Watched` / `15 episodes left` (singular `1 episode left`), `100% Watched` at completion.

- [ ] **Step 1:** Add failing tests for `heroLabel` (no progress, 6%, 1 left, 100%).
- [ ] **Step 2:** Run tests, expect FAIL; implement `heroLabel`; run, expect PASS.
- [ ] **Step 3:** Build provider/button/surface per spec UI (progress, date choice via `WATCHED_DAYS`/`watchedOnFor`, like, series rating via `RatingStars`, review, "Watch again" at 100%, remove). Signed-out click opens sign-in via `useOpenSignIn`. Skip log for unreleased series (no aired episodes): button disabled with the movie's not-out-yet pattern.
- [ ] **Step 4:** Run `npm run typecheck && npm run lint && npx vitest run`. Expected: pass. Then use the `run` skill to start the app and check `/series/<id>` signed-out renders.
- [ ] **Step 5:** Commit `feat(series): hero log button and log surface`.

### Task 5: Season and episode controls

**Files:**
- Modify: `src/screen/series/seasons.tsx`, `src/screen/series/season.tsx`; Create: `src/screen/series/episode-controls.tsx`

- [ ] **Step 1:** Per-season check + rating on the rail and season page; per-episode check + rating on episode rows, only for aired episodes of season ≥ 1. Use `isWatched` from Task 1 for state; optimistic update then `setSeriesProgressAction` / `setSeriesRatingAction`.
- [ ] **Step 2:** After a mark, show the returned `marked` text with an Undo that calls `setSeriesProgressAction` with `unmark` for the previous cursor (or `restore` by re-marking the prior cursor); use the existing toast mechanism from `@omerdlw/base-framework`.
- [ ] **Step 3:** Run `npm run typecheck && npm run lint && npx vitest run`. Expected: pass. Check in the browser (run skill) that marking S1·E3 checks E1–E3.
- [ ] **Step 4:** Commit `feat(series): season and episode progress controls`.

### Task 6: Account routes, Series library, filters

**Files:**
- Create: `src/app/account/[username]/movies/{page,loading}.tsx`, `src/app/account/[username]/series/{page,loading}.tsx`
- Modify: `src/app/account/[username]/watched/page.tsx` (redirect to `/movies`), `src/social/account/library.tsx`, `src/social/account/queries.ts`, `src/social/account/toolbar.tsx`, `src/app/account/[username]/reviews/page.tsx`, `src/app/account/[username]/diary/page.tsx`, `src/social/diary/queries.ts`, `src/social/diary/months.tsx`, `src/social/account/model.ts` (tab "Films" → "Movies"), `src/app/sitemap.ts` if it lists these routes
- Test: `tests/account.test.ts`

- [ ] **Step 1:** Add failing tests in `tests/account.test.ts`: tab list contains `Movies` and `Series` and not `Films`/`Watched`; a `readKindParam(query)` helper returns `"movie" | "series" | null` and ignores junk.
- [ ] **Step 2:** Run, expect FAIL; implement; run, expect PASS.
- [ ] **Step 3:** Parameterise the library view by kind; Series segments Watching / Completed (from `account_series.completed_at`); reviews page All / Movies / Series segmented control; diary kind filter and episode label (`S3·E4`) on series entries. Replace "films" copy in touched files.
- [ ] **Step 4:** Run `npm run typecheck && npm run lint && npm run lint:css && npx vitest run && npm run build`. Expected: pass. Check `/account/<name>/watched` redirects in the browser.
- [ ] **Step 5:** Commit `feat(account): split movies and series libraries`.

## Self-review

Spec coverage: cursor rules (T1), data/triggers (T2), actions incl. diary date rules, rewatch, remove, library toggles, completion refresh (T3), hero/label/surface (T4), season/episode ratings and undo (T5), account split, redirect, filters (T6). Non-goals untouched. Names (`SeriesLog`, `Cursor`, `Aired`, `heroLabel`) are used identically across tasks.

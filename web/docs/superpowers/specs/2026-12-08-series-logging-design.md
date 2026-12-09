# Series logging

Status: approved · Date: 2026-12-08

## Intent
Movies can be logged (watched, diary, rewatch, like, watchlist, rating, review). Series pages have no equivalent. Add a log system shaped for TV: the show, its seasons and its episodes can be watched, rated at all three levels, and the show can be reviewed. Account pages gain a Series library next to Movies.

## Goals
- One progress model for a series: "watched up to S·E". Everything before the cursor is watched; everything after is not.
- Series hero button mirrors the movie one: **Watching…** with a progress ring, `%N Watched` and `N episodes left` (100% shows a check). Movie button label `Watched` becomes `Watched…` (cosmetic fix, ellipsis = opens a surface).
- Mark any episode, season or the series watched → cursor moves forward to it and everything earlier becomes watched.
- Unwatch an episode → cursor moves to just before it.
- Ratings at episode, season and series level. Rating marks that scope watched (episode: through that episode; season: through its last aired episode; series: all aired episodes).
- Review text belongs only to the series.
- Diary, rewatch, like, watchlist for series, as parts of the log (parity with movies).
- Account: `/account/[username]/watched` splits into `/movies` and `/series`; tab "Films" becomes "Movies"; old `/watched` redirects to `/movies`. Series library segments: Watching / Completed. Reviews page filters All / Movies / Series (segmented control).

## Non-goals
- Community stats, social proof, home circle and activity feed for series (follow-up).
- Per-episode review text, per-episode watch dates.
- Rewatching a single episode (rewatch is a whole-series restart).

## Constraints
- Film tables are keyed by `tmdb_id` alone; a film and a series can share an id. Anything shared needs a `kind` (as `movie_ratings` already got in migration 0002).
- Existing triggers (`reviews_after_write`, `reviews_film_stats`, diary triggers, stats counts) assume films. They must be guarded by `kind` so series rows never touch `film_stats` or film counts.
- Specials (season 0) and unaired episodes are excluded: not markable, not counted in the percentage.
- Read the Next docs in `node_modules/next/dist/docs/` before writing routes (AGENTS.md).

## Approaches
- **A. Cursor (chosen).** One row per account+series holds the cursor and a denormalised watched count. The "everything before is watched" rule holds by construction; a 750-episode show is one row. Cost: no per-episode watch timestamps.
- B. Row per episode. Allows per-episode dates, but the cascade rule must be enforced on every write with bulk inserts, rows balloon, and invariants can drift. Rejected.

## Design
**Data (migration 0003)**
- `account_series`: account_id, tmdb_id, title/poster/backdrop/first_air_date/payload (snapshot like `account_watched`), cursor_season, cursor_episode (null = not started), watched_count, aired_total (snapshot), rewatch_count, started_at, last_watched_at, completed_at. PK (account_id, tmdb_id).
- `account_series_ratings`: account_id, tmdb_id, season_number, episode_number (null season = invalid; null episode = season rating), rating (0.5–5, half steps). Series-level rating lives in `reviews`, like movies.
- `account_series_likes`, `account_series_watchlist`: same shape as the film tables.
- `reviews` gains `kind` ('movie' default | 'series'); unique key becomes (account_id, tmdb_id, kind); film triggers guarded.
- `account_diary` gains `kind`, `season_number`, `episode_number`. A mark action writes one entry anchored on the episode reached (season/series marks anchor on their last aired episode). Diary date cannot precede that episode's air date.
- `account_stats` gains series counts (watching, completed, watchlist, likes, reviews).

**Behaviour**
- Starting a series removes it from the watchlist; fully unwatching it clears the like (same as movies).
- Date choices (Today / Choose a Day / No Date) as in the movie log; No Date writes no diary entry.
- Reaching the last aired episode sets `completed_at`. A new season airing later makes it Watching again (percent drops); `aired_total` is refreshed when the owner opens the series.
- Rewatch: from a 100% series, "Watch again" resets the cursor, increments `rewatch_count`; diary entries during that pass are flagged rewatch. While rewatching, the series shows as Watching.
- Server actions (new, series-specific, not overloading movie ones): set progress (scope + target), set rating (scope), save series log (watched/like/review/date), remove series, library toggles (watchlist/like), read log.

**UI**
- Hero button: `(◔) 6% Watched · 15 episodes left ⋯` / `(✓) 100% Watched ⋯`; before any progress: `Watching…`. Opens a series log surface (progress, date, like, rating, review, restart/remove).
- Season rail and season page: per-season check and rating; per-episode check and rating. Marking shows a brief "Marked through S3·E4" confirmation with undo.
- Account: `/movies`, `/series` (shared library view parameterised by kind; "films" copy becomes "movies"/"series"), Series segmented Watching/Completed, diary and reviews gain a kind filter.

## Implementation deviation (decided during build)
Adding `kind` to `reviews` and `account_diary` would make about 40 existing SQL readers and many TS queries (all film-shaped) return series rows. Series therefore get their own tables, `account_series_reviews` and `account_series_diary` (same shape plus season/episode on the diary), and `reviews`, `account_diary`, `account_stats`, their triggers and `film_stats` are untouched. Series counts for the account tabs are counted on read. Series reviews are not likeable or commentable and write no activity (already a non-goal). The intent is unchanged: a series row can never touch film data.

Also changed during build: the series log surface offers rating, like and review only once every aired episode is watched (or "All seasons" is chosen in the same save), and a series score no longer marks the series watched. Season and episode scores still mark their scope watched.

## Phasing (for the plan)
1. DB migration, schema, series model and server actions (with tests for the cursor rules).
2. Series page UI and log surface; `Watched…` label.
3. Account routes rename, Series library, diary/reviews filters.

## Left to the builder
Exact surface layout, ring component, episode-row controls, copy, index choices, how `aired_total` refresh is scheduled.

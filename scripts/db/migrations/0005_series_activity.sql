-- Series events in the activity feed. The series log (0003) has no triggers of
-- its own, so nothing wrote series moments to account_activity and the feed
-- skipped half of what an account does. These are the types a series event can
-- carry. They keep tmdb_id null (a film and a series can share an id) and name
-- the series in the payload instead.
ALTER TABLE public.account_activity DROP CONSTRAINT IF EXISTS account_activity_type_check;
--> statement-breakpoint
ALTER TABLE public.account_activity ADD CONSTRAINT account_activity_type_check CHECK ((type = ANY (ARRAY[
    'WATCHED_ADDED'::text, 'WATCHLIST_ADDED'::text, 'LIKED_ADDED'::text,
    'WATCH_DIARY_LOGGED'::text, 'WATCH_DIARY_REWATCHED'::text,
    'REVIEW_PUBLISHED'::text, 'RATING_LOGGED'::text, 'REVIEW_LIKED'::text,
    'LIST_CREATED'::text, 'LIST_LIKED'::text, 'LIST_COMMENTED'::text,
    'SERIES_DIARY_LOGGED'::text, 'SERIES_DIARY_REWATCHED'::text,
    'SERIES_COMPLETED'::text, 'SERIES_LIKED_ADDED'::text,
    'SERIES_WATCHLIST_ADDED'::text, 'SERIES_REVIEW_PUBLISHED'::text,
    'SERIES_RATING_LOGGED'::text, 'SERIES_SEASON_RATED'::text
])));

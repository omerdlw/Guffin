-- The outside scores (IMDb, Rotten Tomatoes, Metacritic, Letterboxd, Trakt),
-- fetched from MDBList once per film and kept. A row is also the lease that
-- stops two visitors fetching the same film, and the day's rows are the
-- request budget (src/infrastructure/mdblist/server.ts). Only the owner
-- touches it: row level security is on and anon/authenticated get nothing.
CREATE TABLE public.movie_ratings (
    tmdb_id integer NOT NULL,
    -- MDBList's ratings array as it came, parsed on read; null until the
    -- first fetch lands.
    ratings jsonb,
    fetched_at timestamp with time zone,
    attempted_at timestamp with time zone DEFAULT now() NOT NULL,
    -- When the film may be fetched again; null is never.
    refresh_at timestamp with time zone,
    -- The last attempt's HTTP status, 0 for a network failure.
    last_status smallint,
    CONSTRAINT movie_ratings_pkey PRIMARY KEY (tmdb_id),
    CONSTRAINT movie_ratings_tmdb_id_check CHECK ((tmdb_id > 0))
);
--> statement-breakpoint
CREATE INDEX idx_movie_ratings_attempted ON public.movie_ratings USING btree (attempted_at);
--> statement-breakpoint
ALTER TABLE public.movie_ratings ENABLE ROW LEVEL SECURITY;

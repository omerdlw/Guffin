-- Series scores share the movie_ratings table. A film and a series can carry
-- the same TMDB id, so the key becomes (tmdb_id, kind). Existing rows are
-- films. The daily request budget and the lease keep counting every row.
ALTER TABLE public.movie_ratings
    ADD COLUMN kind text DEFAULT 'movie' NOT NULL;
--> statement-breakpoint
ALTER TABLE public.movie_ratings
    ADD CONSTRAINT movie_ratings_kind_check CHECK ((kind IN ('movie', 'series')));
--> statement-breakpoint
ALTER TABLE public.movie_ratings DROP CONSTRAINT movie_ratings_pkey;
--> statement-breakpoint
ALTER TABLE public.movie_ratings
    ADD CONSTRAINT movie_ratings_pkey PRIMARY KEY (tmdb_id, kind);

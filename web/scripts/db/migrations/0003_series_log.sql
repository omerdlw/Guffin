-- Series logging. A series is its own set of tables: film tables, triggers,
-- stats and readers all assume one TMDB movie id per row, and a film and a
-- series can share an id. Nothing here touches film_stats, account_watched,
-- account_diary or reviews.
--
-- account_series holds the progress cursor ("watched up to S·E"). Everything
-- before the cursor is watched, everything after is not. Specials (season 0)
-- never take part.
CREATE TABLE public.account_series (
    account_id uuid NOT NULL,
    tmdb_id integer NOT NULL,
    title text NOT NULL,
    poster_path public.tmdb_path,
    backdrop_path public.tmdb_path,
    first_air_date date,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    cursor_season integer,
    cursor_episode integer,
    watched_count integer DEFAULT 0 NOT NULL,
    aired_total integer DEFAULT 0 NOT NULL,
    rewatch_count integer DEFAULT 0 NOT NULL,
    started_at timestamp with time zone,
    last_watched_at timestamp with time zone,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT account_series_pkey PRIMARY KEY (account_id, tmdb_id),
    CONSTRAINT account_series_account_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE,
    CONSTRAINT account_series_tmdb_id_check CHECK ((tmdb_id > 0)),
    CONSTRAINT account_series_title_check CHECK (((char_length(btrim(title)) >= 1) AND (char_length(btrim(title)) <= 300))),
    CONSTRAINT account_series_payload_check CHECK (((jsonb_typeof(payload) = 'object'::text) AND (pg_column_size(payload) <= 4096))),
    CONSTRAINT account_series_cursor_check CHECK (((cursor_season IS NULL) = (cursor_episode IS NULL)) AND (cursor_season IS NULL OR (cursor_season >= 1 AND cursor_episode >= 1))),
    CONSTRAINT account_series_counts_check CHECK ((watched_count >= 0 AND aired_total >= 0 AND rewatch_count >= 0))
);
--> statement-breakpoint
CREATE INDEX idx_account_series_account_last ON public.account_series USING btree (account_id, last_watched_at DESC NULLS LAST);
--> statement-breakpoint
-- Season and episode scores. A null episode_number is the season's own score.
CREATE TABLE public.account_series_ratings (
    account_id uuid NOT NULL,
    tmdb_id integer NOT NULL,
    season_number integer NOT NULL,
    episode_number integer,
    rating numeric(2,1) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT account_series_ratings_account_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE,
    CONSTRAINT account_series_ratings_season_check CHECK ((season_number >= 1)),
    CONSTRAINT account_series_ratings_episode_check CHECK (((episode_number IS NULL) OR (episode_number >= 1))),
    CONSTRAINT account_series_ratings_range CHECK (((rating >= 0.5) AND (rating <= 5.0) AND ((rating * (2)::numeric) = trunc((rating * (2)::numeric)))))
);
--> statement-breakpoint
CREATE UNIQUE INDEX uq_account_series_ratings ON public.account_series_ratings USING btree (account_id, tmdb_id, season_number, COALESCE(episode_number, 0));
--> statement-breakpoint
-- The series review: text and the series-level score. Only the series has text.
CREATE TABLE public.account_series_reviews (
    account_id uuid NOT NULL,
    tmdb_id integer NOT NULL,
    title text NOT NULL,
    poster_path public.tmdb_path,
    backdrop_path public.tmdb_path,
    first_air_date date,
    content text DEFAULT ''::text NOT NULL,
    rating numeric(2,1),
    is_spoiler boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT account_series_reviews_pkey PRIMARY KEY (account_id, tmdb_id),
    CONSTRAINT account_series_reviews_account_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE,
    CONSTRAINT account_series_reviews_tmdb_id_check CHECK ((tmdb_id > 0)),
    CONSTRAINT account_series_reviews_title_check CHECK (((char_length(btrim(title)) >= 1) AND (char_length(btrim(title)) <= 300))),
    CONSTRAINT account_series_reviews_content_check CHECK ((char_length(content) <= 8000)),
    CONSTRAINT account_series_reviews_not_empty CHECK (((char_length(btrim(content)) > 0) OR (rating IS NOT NULL))),
    CONSTRAINT account_series_reviews_range CHECK (((rating IS NULL) OR ((rating >= 0.5) AND (rating <= 5.0) AND ((rating * (2)::numeric) = trunc((rating * (2)::numeric))))))
);
--> statement-breakpoint
CREATE INDEX idx_account_series_reviews_account_updated ON public.account_series_reviews USING btree (account_id, updated_at DESC);
--> statement-breakpoint
-- One entry per mark, anchored on the episode the mark reached.
CREATE TABLE public.account_series_diary (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    account_id uuid NOT NULL,
    tmdb_id integer NOT NULL,
    title text NOT NULL,
    poster_path public.tmdb_path,
    backdrop_path public.tmdb_path,
    first_air_date date,
    season_number integer NOT NULL,
    episode_number integer NOT NULL,
    watched_on date DEFAULT CURRENT_DATE NOT NULL,
    watched_at timestamp with time zone DEFAULT now() NOT NULL,
    is_rewatch boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT account_series_diary_pkey PRIMARY KEY (id),
    CONSTRAINT account_series_diary_account_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE,
    CONSTRAINT account_series_diary_tmdb_id_check CHECK ((tmdb_id > 0)),
    CONSTRAINT account_series_diary_title_check CHECK (((char_length(btrim(title)) >= 1) AND (char_length(btrim(title)) <= 300))),
    CONSTRAINT account_series_diary_episode_check CHECK (((season_number >= 1) AND (episode_number >= 1)))
);
--> statement-breakpoint
CREATE INDEX idx_account_series_diary_account_day ON public.account_series_diary USING btree (account_id, watched_on DESC, watched_at DESC);
--> statement-breakpoint
CREATE INDEX idx_account_series_diary_series ON public.account_series_diary USING btree (account_id, tmdb_id, watched_on DESC);
--> statement-breakpoint
CREATE TABLE public.account_series_likes (
    account_id uuid NOT NULL,
    tmdb_id integer NOT NULL,
    title text NOT NULL,
    poster_path public.tmdb_path,
    backdrop_path public.tmdb_path,
    first_air_date date,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT account_series_likes_pkey PRIMARY KEY (account_id, tmdb_id),
    CONSTRAINT account_series_likes_account_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE,
    CONSTRAINT account_series_likes_tmdb_id_check CHECK ((tmdb_id > 0)),
    CONSTRAINT account_series_likes_title_check CHECK (((char_length(btrim(title)) >= 1) AND (char_length(btrim(title)) <= 300))),
    CONSTRAINT account_series_likes_payload_check CHECK (((jsonb_typeof(payload) = 'object'::text) AND (pg_column_size(payload) <= 4096)))
);
--> statement-breakpoint
CREATE INDEX idx_account_series_likes_created ON public.account_series_likes USING btree (account_id, created_at DESC);
--> statement-breakpoint
CREATE TABLE public.account_series_watchlist (
    account_id uuid NOT NULL,
    tmdb_id integer NOT NULL,
    title text NOT NULL,
    poster_path public.tmdb_path,
    backdrop_path public.tmdb_path,
    first_air_date date,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT account_series_watchlist_pkey PRIMARY KEY (account_id, tmdb_id),
    CONSTRAINT account_series_watchlist_account_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE,
    CONSTRAINT account_series_watchlist_tmdb_id_check CHECK ((tmdb_id > 0)),
    CONSTRAINT account_series_watchlist_title_check CHECK (((char_length(btrim(title)) >= 1) AND (char_length(btrim(title)) <= 300))),
    CONSTRAINT account_series_watchlist_payload_check CHECK (((jsonb_typeof(payload) = 'object'::text) AND (pg_column_size(payload) <= 4096)))
);
--> statement-breakpoint
CREATE INDEX idx_account_series_watchlist_created ON public.account_series_watchlist USING btree (account_id, created_at DESC);
--> statement-breakpoint
-- A diary day may be today anywhere on Earth (UTC+14), never later.
CREATE FUNCTION private.account_series_diary_before_insert() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if NEW.watched_on > current_date + 1 then
    raise exception 'DIARY_DATE_IN_FUTURE' using errcode = '22023';
  end if;
  return NEW;
end;
$$;
--> statement-breakpoint
CREATE TRIGGER trg_account_series_diary_before_insert BEFORE INSERT ON public.account_series_diary FOR EACH ROW EXECUTE FUNCTION private.account_series_diary_before_insert();
--> statement-breakpoint
CREATE TRIGGER trg_account_series_updated_at BEFORE UPDATE ON public.account_series FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();
--> statement-breakpoint
CREATE TRIGGER trg_account_series_keys BEFORE UPDATE ON public.account_series FOR EACH ROW EXECUTE FUNCTION private.forbid_column_change('account_id', 'tmdb_id');
--> statement-breakpoint
CREATE TRIGGER trg_account_series_ratings_updated_at BEFORE UPDATE ON public.account_series_ratings FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();
--> statement-breakpoint
CREATE TRIGGER trg_account_series_reviews_updated_at BEFORE UPDATE ON public.account_series_reviews FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();
--> statement-breakpoint
CREATE TRIGGER trg_account_series_likes_updated_at BEFORE UPDATE ON public.account_series_likes FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();
--> statement-breakpoint
CREATE TRIGGER trg_account_series_watchlist_updated_at BEFORE UPDATE ON public.account_series_watchlist FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();
--> statement-breakpoint
-- Same access rules as the film tables: owners write, anyone who may see the
-- account reads.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'account_series', 'account_series_ratings', 'account_series_reviews',
    'account_series_diary', 'account_series_likes', 'account_series_watchlist'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT SELECT ON TABLE public.%I TO anon', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT USING (private.can_view_account(account_id))', t || '_select', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (account_id = (SELECT private.viewer_id()))', t || '_insert', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (account_id = (SELECT private.viewer_id())) WITH CHECK (account_id = (SELECT private.viewer_id()))', t || '_update', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (account_id = (SELECT private.viewer_id()))', t || '_delete', t);
  END LOOP;
END
$$;

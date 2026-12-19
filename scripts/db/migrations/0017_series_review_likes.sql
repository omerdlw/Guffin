-- Likes on series reviews, the same idea as review_likes for films. A series
-- review is keyed by (account_id, tmdb_id) so it needs no id of its own: the
-- like points at that pair. The count is read from the rows, since a counter on
-- the review would trip its updated_at trigger on every like.
CREATE TABLE public.account_series_review_likes (
    author_id uuid NOT NULL,
    tmdb_id integer NOT NULL,
    account_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT account_series_review_likes_pkey PRIMARY KEY (author_id, tmdb_id, account_id),
    CONSTRAINT account_series_review_likes_review_fkey FOREIGN KEY (author_id, tmdb_id) REFERENCES public.account_series_reviews(account_id, tmdb_id) ON DELETE CASCADE,
    CONSTRAINT account_series_review_likes_account_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX idx_account_series_review_likes_account ON public.account_series_review_likes USING btree (account_id, created_at DESC);
--> statement-breakpoint
CREATE FUNCTION private.series_review_likes_before_insert() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
  IF NEW.author_id = NEW.account_id THEN
    RAISE EXCEPTION 'You cannot like your own review' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.series_review_likes_before_insert() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER trg_series_review_likes_before_insert BEFORE INSERT ON public.account_series_review_likes FOR EACH ROW EXECUTE FUNCTION private.series_review_likes_before_insert();
--> statement-breakpoint
ALTER TABLE public.account_series_review_likes ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
GRANT SELECT ON TABLE public.account_series_review_likes TO anon;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE public.account_series_review_likes TO authenticated;
--> statement-breakpoint
CREATE POLICY account_series_review_likes_select ON public.account_series_review_likes FOR SELECT USING (private.can_view_account(author_id));
--> statement-breakpoint
CREATE POLICY account_series_review_likes_insert ON public.account_series_review_likes FOR INSERT TO authenticated WITH CHECK (account_id = (SELECT private.viewer_id()) AND private.can_view_account(author_id));
--> statement-breakpoint
CREATE POLICY account_series_review_likes_delete ON public.account_series_review_likes FOR DELETE TO authenticated USING (account_id = (SELECT private.viewer_id()));

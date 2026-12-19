-- Pinned favorites for series, next to the film ones: up to five per account,
-- each a series the account already likes.
CREATE TABLE public.account_series_favorites (
    account_id uuid NOT NULL,
    tmdb_id integer NOT NULL,
    "position" smallint NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT account_series_favorites_pkey PRIMARY KEY (account_id, tmdb_id),
    CONSTRAINT account_series_favorites_position_check CHECK ((("position" >= 1) AND ("position" <= 5))),
    CONSTRAINT uq_account_series_favorites_position UNIQUE (account_id, "position") DEFERRABLE INITIALLY DEFERRED,
    CONSTRAINT account_series_favorites_like_fkey FOREIGN KEY (account_id, tmdb_id) REFERENCES public.account_series_likes(account_id, tmdb_id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TRIGGER trg_account_series_favorites_keys BEFORE UPDATE ON public.account_series_favorites FOR EACH ROW EXECUTE FUNCTION private.forbid_column_change('account_id', 'tmdb_id');
--> statement-breakpoint
ALTER TABLE public.account_series_favorites ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
GRANT SELECT ON TABLE public.account_series_favorites TO anon;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.account_series_favorites TO authenticated;
--> statement-breakpoint
CREATE POLICY account_series_favorites_select ON public.account_series_favorites FOR SELECT USING (private.can_view_account(account_id));
--> statement-breakpoint
CREATE POLICY account_series_favorites_insert ON public.account_series_favorites FOR INSERT TO authenticated WITH CHECK (account_id = (SELECT private.viewer_id()));
--> statement-breakpoint
CREATE POLICY account_series_favorites_update ON public.account_series_favorites FOR UPDATE TO authenticated USING (account_id = (SELECT private.viewer_id())) WITH CHECK (account_id = (SELECT private.viewer_id()));
--> statement-breakpoint
CREATE POLICY account_series_favorites_delete ON public.account_series_favorites FOR DELETE TO authenticated USING (account_id = (SELECT private.viewer_id()));

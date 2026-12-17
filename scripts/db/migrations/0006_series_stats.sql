-- Community counts for the series dock line. Series have no film_stats row, so
-- this reads the series tables directly. It is not SECURITY DEFINER: row level
-- security keeps private accounts and private lists out of the totals.
CREATE OR REPLACE FUNCTION public.get_series_stats(p_tmdb_id integer) RETURNS TABLE(watched bigint, liked bigint, listed bigint)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select
    (select count(*) from public.account_series s where s.tmdb_id = p_tmdb_id and s.watched_count > 0),
    (select count(*) from public.account_series_likes l where l.tmdb_id = p_tmdb_id),
    (select count(*) from public.list_items i join public.lists l on l.id = i.list_id
      where i.tmdb_id = p_tmdb_id and l.kind = 'series' and not l.is_private);
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.get_series_stats(p_tmdb_id integer) FROM PUBLIC;
--> statement-breakpoint
GRANT ALL ON FUNCTION public.get_series_stats(p_tmdb_id integer) TO anon;
--> statement-breakpoint
GRANT ALL ON FUNCTION public.get_series_stats(p_tmdb_id integer) TO authenticated;

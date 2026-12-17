-- Blocking, muting and reporting. A block works both ways: neither account
-- sees the other's library, reviews, lists or follows, neither can follow,
-- like or comment on the other, any follow between them ends and neither
-- notifies the other. A mute is one way and quiet: the muted account's reviews,
-- comments and activity leave your feeds and its notifications stop, while
-- its profile stays open to you. Reports wait for a moderator; a reporter can
-- read only their own.
CREATE TABLE public.account_blocks (
  blocker_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT account_blocks_pkey PRIMARY KEY (blocker_id, blocked_id),
  CONSTRAINT account_blocks_not_self CHECK (blocker_id <> blocked_id)
);
--> statement-breakpoint
CREATE INDEX account_blocks_blocked_idx ON public.account_blocks (blocked_id, blocker_id);
--> statement-breakpoint
CREATE TABLE public.account_mutes (
  muter_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  muted_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT account_mutes_pkey PRIMARY KEY (muter_id, muted_id),
  CONSTRAINT account_mutes_not_self CHECK (muter_id <> muted_id)
);
--> statement-breakpoint
CREATE TABLE public.account_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  review_id uuid REFERENCES public.reviews(id) ON DELETE SET NULL,
  list_id uuid REFERENCES public.lists(id) ON DELETE SET NULL,
  reason text NOT NULL,
  details text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  resolved_at timestamp with time zone,
  CONSTRAINT account_reports_not_self CHECK (reporter_id <> account_id),
  CONSTRAINT account_reports_reason_check CHECK (reason = ANY (ARRAY['spam', 'harassment', 'hate', 'spoilers', 'impersonation', 'other'])),
  CONSTRAINT account_reports_details_check CHECK (char_length(details) <= 1000),
  CONSTRAINT account_reports_status_check CHECK (status = ANY (ARRAY['open', 'resolved', 'dismissed']))
);
--> statement-breakpoint
CREATE INDEX account_reports_open_idx ON public.account_reports (reporter_id, account_id) WHERE status = 'open';
--> statement-breakpoint
ALTER TABLE public.account_blocks ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE public.account_mutes ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE public.account_reports ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE public.account_blocks, public.account_mutes TO authenticated;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE public.account_reports TO authenticated;
--> statement-breakpoint
CREATE POLICY account_blocks_own ON public.account_blocks TO authenticated
  USING (blocker_id = (SELECT private.viewer_id()))
  WITH CHECK (blocker_id = (SELECT private.viewer_id()));
--> statement-breakpoint
CREATE POLICY account_mutes_own ON public.account_mutes TO authenticated
  USING (muter_id = (SELECT private.viewer_id()))
  WITH CHECK (muter_id = (SELECT private.viewer_id()));
--> statement-breakpoint
CREATE POLICY account_reports_select_own ON public.account_reports FOR SELECT TO authenticated
  USING (reporter_id = (SELECT private.viewer_id()));
--> statement-breakpoint
CREATE POLICY account_reports_insert_own ON public.account_reports FOR INSERT TO authenticated
  WITH CHECK (reporter_id = (SELECT private.viewer_id()) AND status = 'open' AND resolved_at IS NULL);
--> statement-breakpoint
-- Whether the viewer and this account have blocked each other, either way.
CREATE FUNCTION private.blocked_with(p_account_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.account_blocks b
    WHERE (b.blocker_id = (SELECT private.viewer_id()) AND b.blocked_id = p_account_id)
       OR (b.blocker_id = p_account_id AND b.blocked_id = (SELECT private.viewer_id()))
  );
$$;
--> statement-breakpoint
-- Whether this account's posts should stay out of the viewer's feeds: blocked
-- either way, or muted by the viewer.
CREATE FUNCTION private.hides(p_account_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  SELECT private.blocked_with(p_account_id) OR EXISTS (
    SELECT 1
    FROM public.account_mutes m
    WHERE m.muter_id = (SELECT private.viewer_id()) AND m.muted_id = p_account_id
  );
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.blocked_with(uuid), private.hides(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.blocked_with(uuid), private.hides(uuid) TO anon, authenticated;
--> statement-breakpoint
-- A block ends any follow or request between the two accounts and clears what
-- they were notified of about each other.
CREATE FUNCTION private.account_blocks_after_insert() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
  DELETE FROM public.account_follows
  WHERE (follower_id = NEW.blocker_id AND following_id = NEW.blocked_id)
     OR (follower_id = NEW.blocked_id AND following_id = NEW.blocker_id);

  DELETE FROM public.notifications
  WHERE (user_id = NEW.blocker_id AND actor_id = NEW.blocked_id)
     OR (user_id = NEW.blocked_id AND actor_id = NEW.blocker_id);

  RETURN NULL;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.account_blocks_after_insert() FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
CREATE TRIGGER trg_account_blocks_after_insert AFTER INSERT ON public.account_blocks FOR EACH ROW EXECUTE FUNCTION private.account_blocks_after_insert();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.notify(p_user_id uuid, p_actor_id uuid, p_type text, p_payload jsonb, p_dedupe_key text, p_list_id uuid DEFAULT NULL::uuid, p_review_id uuid DEFAULT NULL::uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
  -- never notify someone about their own action
  IF p_user_id IS NULL OR p_user_id = p_actor_id THEN
    RETURN;
  END IF;

  -- nothing from an account either side has blocked, or the recipient muted
  IF EXISTS (
    SELECT 1 FROM public.account_blocks b
    WHERE (b.blocker_id = p_user_id AND b.blocked_id = p_actor_id)
       OR (b.blocker_id = p_actor_id AND b.blocked_id = p_user_id)
  ) OR EXISTS (
    SELECT 1 FROM public.account_mutes m
    WHERE m.muter_id = p_user_id AND m.muted_id = p_actor_id
  ) THEN
    RETURN;
  END IF;

  INSERT INTO public.notifications (user_id, actor_id, type, payload, dedupe_key, list_id, review_id)
  VALUES (p_user_id, p_actor_id, p_type, coalesce(p_payload, '{}'::jsonb), p_dedupe_key, p_list_id, p_review_id)
  ON CONFLICT (user_id, dedupe_key) WHERE dedupe_key IS NOT NULL
  DO UPDATE SET
    actor_id   = EXCLUDED.actor_id,
    type       = EXCLUDED.type,
    payload    = EXCLUDED.payload,
    list_id    = EXCLUDED.list_id,
    review_id  = EXCLUDED.review_id,
    read       = false,
    read_at    = NULL,
    created_at = now();
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.can_view_account(p_owner_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  SELECT CASE
    WHEN p_owner_id IS NULL THEN false
    WHEN p_owner_id = (SELECT private.viewer_id()) THEN true
    ELSE EXISTS (
      SELECT 1
      FROM public.accounts a
      WHERE a.id = p_owner_id
        AND a.is_active
        AND NOT private.blocked_with(a.id)
        AND (
          NOT a.is_private
          OR EXISTS (
            SELECT 1
            FROM public.account_follows f
            WHERE f.follower_id = (SELECT private.viewer_id())
              AND f.following_id = a.id
              AND f.status = 'accepted'
          )
        )
    )
  END;
$$;
--> statement-breakpoint
-- Blocks reach every read row level security guards, whatever else lets the
-- viewer in.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'reviews', 'lists', 'account_activity', 'account_diary', 'account_favorites',
    'account_likes', 'account_watched', 'account_watchlist', 'account_stats'
  ] LOOP
    EXECUTE format('CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR SELECT USING (NOT private.blocked_with(account_id))', t || '_unblocked', t);
  END LOOP;
END
$$;
--> statement-breakpoint
CREATE POLICY account_follows_unblocked ON public.account_follows AS RESTRICTIVE FOR SELECT
  USING (NOT private.blocked_with(follower_id) AND NOT private.blocked_with(following_id));
--> statement-breakpoint
CREATE POLICY account_follows_insert_unblocked ON public.account_follows AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT private.blocked_with(following_id));
--> statement-breakpoint
CREATE POLICY notifications_unhidden ON public.notifications AS RESTRICTIVE FOR SELECT TO authenticated
  USING (actor_id IS NULL OR NOT private.hides(actor_id));
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.get_movie_social_proof(p_tmdb_id integer, p_limit integer DEFAULT 100) RETURNS TABLE(account_id uuid, username text, display_name text, avatar_url text, watched boolean, liked boolean, watchlisted boolean, reviewed boolean, rating numeric, total bigint)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  WITH signals AS (
    SELECT
      a.id,
      a.username,
      a.display_name,
      a.avatar_url,
      w.account_id IS NOT NULL AS watched,
      l.account_id IS NOT NULL AS liked,
      wl.account_id IS NOT NULL AS watchlisted,
      COALESCE(char_length(btrim(r.content)) > 0, false) AS reviewed,
      r.rating,
      GREATEST(w.last_watched_at, l.created_at, wl.created_at, r.updated_at) AS acted_at
    FROM public.account_follows f
    JOIN public.accounts a
      ON a.id = f.following_id AND a.is_active AND a.username IS NOT NULL
    LEFT JOIN public.account_watched w
      ON w.account_id = a.id AND w.tmdb_id = p_tmdb_id
    LEFT JOIN public.account_likes l
      ON l.account_id = a.id AND l.tmdb_id = p_tmdb_id
    LEFT JOIN public.account_watchlist wl
      ON wl.account_id = a.id AND wl.tmdb_id = p_tmdb_id
    LEFT JOIN public.reviews r
      ON r.account_id = a.id AND r.tmdb_id = p_tmdb_id
    WHERE f.follower_id = (SELECT private.viewer_id())
      AND f.status = 'accepted'
      AND NOT private.hides(a.id)
      AND (
        w.account_id IS NOT NULL
        OR l.account_id IS NOT NULL
        OR wl.account_id IS NOT NULL
        OR r.id IS NOT NULL
      )
  )
  SELECT
    s.id,
    s.username,
    s.display_name,
    s.avatar_url,
    s.watched,
    s.liked,
    s.watchlisted,
    s.reviewed,
    s.rating,
    count(*) OVER () AS total
  FROM signals s
  ORDER BY s.acted_at DESC, s.id
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 100), 1), 200);
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.search_reviews(p_query text, p_limit integer DEFAULT 40) RETURNS TABLE(id uuid, content text, is_spoiler boolean, rating numeric, likes_count integer, tmdb_id integer, title text, poster_path text, release_date date, author_username text, author_display_name text, author_avatar_url text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    SET plan_cache_mode TO 'force_custom_plan'
    AS $$
declare
  v_text text := btrim(p_query);
  v_viewer uuid := private.viewer_id();
  v_contains text;
begin
  if v_text is null or char_length(v_text) not between 2 and 100 then
    return;
  end if;
  v_contains := '%' || private.like_escape(v_text) || '%';

  return query
  select r.id, r.content, r.is_spoiler, r.rating, r.likes_count, r.tmdb_id,
         r.title, r.poster_path::text, r.release_date,
         a.username, a.display_name, a.avatar_url::text
  from public.reviews r
  join public.accounts a on a.id = r.account_id
  where r.tmdb_id is not null
    and (r.title ilike v_contains or r.content ilike v_contains)
    and a.username is not null
    and not private.hides(r.account_id)
    and (
      r.account_id = v_viewer
      or (a.is_active and (not a.is_private or exists (
        select 1 from public.account_follows f
        where f.follower_id = v_viewer
          and f.following_id = a.id
          and f.status = 'accepted'
      )))
    )
  order by r.likes_count desc, r.updated_at desc, r.id
  limit least(greatest(coalesce(p_limit, 40), 1), 100);
end;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.search_lists(p_query text, p_limit integer DEFAULT 20) RETURNS TABLE(id uuid, slug text, title text, poster_path text, items_count integer, likes_count integer, owner_username text, owner_display_name text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    SET plan_cache_mode TO 'force_custom_plan'
    AS $$
declare
  v_text text := btrim(p_query);
  v_viewer uuid := private.viewer_id();
  v_prefix text;
  v_contains text;
begin
  if v_text is null or char_length(v_text) not between 2 and 100 then
    return;
  end if;
  v_prefix := private.like_escape(v_text) || '%';
  v_contains := '%' || v_prefix;

  return query
  select l.id, l.slug, l.title, l.poster_path::text, l.items_count, l.likes_count,
         a.username, a.display_name
  from public.lists l
  join public.accounts a on a.id = l.account_id
  where l.title ilike v_contains
    and a.username is not null
    and not private.blocked_with(l.account_id)
    and (
      l.account_id = v_viewer
      or (not l.is_private and a.is_active and (not a.is_private or exists (
        select 1 from public.account_follows f
        where f.follower_id = v_viewer
          and f.following_id = a.id
          and f.status = 'accepted'
      )))
    )
  order by (l.title ilike v_prefix) desc, l.likes_count desc, l.id
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
end;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.get_home_circle() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  with me as (
    select a.id, a.username, a.display_name
    from public.accounts a
    where a.id = private.viewer_id() and a.is_active
  ),

  following as (
    select f.following_id as id
    from public.account_follows f
    join public.accounts a on a.id = f.following_id and a.is_active
    where f.follower_id = (select id from me)
      and f.status = 'accepted'
      and not private.hides(f.following_id)
  ),

  seen as (
    select 'movie' as media, w.tmdb_id
    from public.account_watched w
    where w.account_id = (select id from me)
    union
    select 'series', s.tmdb_id
    from public.account_series s
    where s.account_id = (select id from me) and s.watched_count > 0
  ),

  wishlist as (
    select 'movie' as media, w.tmdb_id
    from public.account_watchlist w
    where w.account_id = (select id from me)
    union
    select 'series', w.tmdb_id
    from public.account_series_watchlist w
    where w.account_id = (select id from me)
  ),

  shelved as (
    select media, tmdb_id from seen
    union
    select media, tmdb_id from wishlist
    union
    select 'movie', l.tmdb_id from public.account_likes l where l.account_id = (select id from me)
    union
    select 'series', l.tmdb_id from public.account_series_likes l where l.account_id = (select id from me)
  ),

  friend_events as (
    select e.*
    from following f
    cross join lateral (
      select ae.id, ae.account_id, ae.type, ae.tmdb_id, ae.payload, ae.created_at
      from public.account_activity ae
      where ae.account_id = f.id
        and ae.created_at >= now() - interval '30 days'
        and ae.type in (
          'WATCHED_ADDED', 'WATCH_DIARY_LOGGED', 'WATCH_DIARY_REWATCHED', 'LIKED_ADDED',
          'WATCHLIST_ADDED', 'REVIEW_PUBLISHED', 'RATING_LOGGED',
          'SERIES_DIARY_LOGGED', 'SERIES_DIARY_REWATCHED', 'SERIES_COMPLETED',
          'SERIES_LIKED_ADDED', 'SERIES_WATCHLIST_ADDED', 'SERIES_REVIEW_PUBLISHED',
          'SERIES_RATING_LOGGED'
        )
      order by ae.created_at desc
      limit 30
    ) e
  ),

  friend_titles as (
    select distinct on (t.account_id, t.media, t.tmdb_id)
           t.id, t.account_id, t.media, t.tmdb_id, t.title, t.poster_path,
           t.release_date, t.rating, t.at,
           private.activity_action(t.type) as action
    from (
      select fe.id, fe.account_id, fe.type, fe.created_at as at,
             case when fe.type like 'SERIES\_%' then 'series' else 'movie' end as media,
             case when fe.type like 'SERIES\_%' then (fe.payload->>'series_id')::integer else fe.tmdb_id end as tmdb_id,
             fe.payload->>'title' as title,
             fe.payload->>'poster_path' as poster_path,
             coalesce(fe.payload->>'release_date', fe.payload->>'first_air_date') as release_date,
             (fe.payload->>'rating')::numeric as rating
      from friend_events fe
    ) t
    where t.tmdb_id is not null and t.title is not null and t.poster_path is not null
    order by t.account_id, t.media, t.tmdb_id, t.at desc
  ),

  latest as (
    select x.*
    from (
      select ft.*,
             row_number() over (partition by ft.account_id order by ft.at desc, ft.id) as turn
      from friend_titles ft
    ) x
    where x.turn <= 2
    order by x.at desc, x.id
    limit 24
  ),

  shared as (
    select ft.media, ft.tmdb_id,
           count(*) as friends,
           max(ft.title) as title,
           max(ft.poster_path) as poster_path,
           max(ft.release_date) as release_date,
           max(ft.at) as latest
    from friend_titles ft
    where ft.action <> 'wants'
      and not exists (
        select 1 from shelved s where s.media = ft.media and s.tmdb_id = ft.tmdb_id
      )
    group by ft.media, ft.tmdb_id
    having count(*) >= 2
    order by count(*) desc, max(ft.at) desc, ft.media, ft.tmdb_id
    limit 16
  ),

  from_watchlist as (
    select ft.media, ft.tmdb_id,
           count(*) as friends,
           max(ft.title) as title,
           max(ft.poster_path) as poster_path,
           max(ft.release_date) as release_date,
           round(avg(ft.rating), 1) as rating,
           max(ft.at) as latest
    from friend_titles ft
    where ft.action in ('watched', 'finished', 'watching', 'rated', 'reviewed')
      and exists (
        select 1 from wishlist w where w.media = ft.media and w.tmdb_id = ft.tmdb_id
      )
      and not exists (
        select 1 from seen s where s.media = ft.media and s.tmdb_id = ft.tmdb_id
      )
    group by ft.media, ft.tmdb_id
    order by count(*) desc, max(ft.at) desc, ft.media, ft.tmdb_id
    limit 12
  ),

  neighbors as (
    select n.neighbor_id as id, n.score
    from public.taste_neighbors n
    where n.account_id = (select id from me)
      and not private.hides(n.neighbor_id)
    order by n.score desc
    limit 24
  ),

  neighbor_loves as (
    select distinct on (x.media, x.tmdb_id, x.account_id)
           x.media, x.tmdb_id, x.account_id, x.title, x.poster_path, x.release_date
    from (
      select 'movie' as media, l.tmdb_id, l.account_id, l.title, l.poster_path, l.release_date
      from public.account_likes l
      where l.account_id in (select id from neighbors)
      union all
      select 'movie', r.tmdb_id, r.account_id, r.title, r.poster_path, r.release_date
      from public.reviews r
      where r.account_id in (select id from neighbors)
        and r.tmdb_id is not null and r.rating >= 4
      union all
      select 'series', l.tmdb_id, l.account_id, l.title, l.poster_path, l.first_air_date
      from public.account_series_likes l
      where l.account_id in (select id from neighbors)
      union all
      select 'series', r.tmdb_id, r.account_id, r.title, r.poster_path, r.first_air_date
      from public.account_series_reviews r
      where r.account_id in (select id from neighbors) and r.rating >= 4
    ) x
    where x.title is not null and x.poster_path is not null
    order by x.media, x.tmdb_id, x.account_id
  ),

  loved as (
    select nl.media, nl.tmdb_id,
           sum(n.score) as score,
           count(*) as fans,
           max(nl.title) as title,
           max(nl.poster_path) as poster_path,
           max(nl.release_date) as release_date
    from neighbor_loves nl
    join neighbors n on n.id = nl.account_id
    where not exists (
      select 1 from shelved s where s.media = nl.media and s.tmdb_id = nl.tmdb_id
    )
    group by nl.media, nl.tmdb_id
    having count(*) >= 2
    order by sum(n.score) desc, nl.media, nl.tmdb_id
    limit 20
  ),

  continuing as (
    select s.tmdb_id, s.title, s.poster_path, s.backdrop_path, s.first_air_date,
           s.cursor_season, s.cursor_episode, s.watched_count, s.aired_total, s.last_watched_at
    from public.account_series s
    where s.account_id = (select id from me)
      and s.watched_count > 0
      and s.completed_at is null
      and s.poster_path is not null
      and s.last_watched_at >= now() - interval '120 days'
    order by s.last_watched_at desc nulls last, s.tmdb_id
    limit 10
  ),

  friends_of_friends as (
    select f2.following_id as id, count(*) as mutual
    from following fo
    join public.account_follows f2
      on f2.follower_id = fo.id and f2.status = 'accepted'
    where f2.following_id <> (select id from me)
      and not exists (
        select 1 from public.account_follows x
        where x.follower_id = (select id from me)
          and x.following_id = f2.following_id
      )
    group by f2.following_id
    having count(*) >= 2
    order by count(*) desc, f2.following_id
    limit 40
  ),

  alike as (
    select n.neighbor_id as id, n.score, n.shared
    from public.taste_neighbors n
    where n.account_id = (select id from me)
      and n.neighbor_id <> (select id from me)
      and not exists (
        select 1 from public.account_follows x
        where x.follower_id = (select id from me) and x.following_id = n.neighbor_id
      )
    order by n.score desc
    limit 40
  ),

  candidates as (
    select coalesce(fof.id, al.id) as id,
           coalesce(fof.mutual, 0) as mutual,
           coalesce(al.score, 0) as taste,
           coalesce(al.shared, 0) as shared,
           ln(1 + coalesce(fof.mutual, 0)) + 8 * coalesce(al.score, 0) as score
    from friends_of_friends fof
    full join alike al on al.id = fof.id
  ),

  seeds as (
    select distinct on (s.media, s.tmdb_id) s.media, s.tmdb_id, s.title, s.at
    from (
      select 'movie' as media, r.tmdb_id, r.title, r.updated_at as at
      from public.reviews r
      where r.account_id = (select id from me)
        and r.tmdb_id is not null and r.rating >= 4
      union all
      select 'movie', l.tmdb_id, l.title, l.created_at
      from public.account_likes l
      where l.account_id = (select id from me)
      union all
      select 'series', r.tmdb_id, r.title, r.updated_at
      from public.account_series_reviews r
      where r.account_id = (select id from me) and r.rating >= 4
      union all
      select 'series', l.tmdb_id, l.title, l.created_at
      from public.account_series_likes l
      where l.account_id = (select id from me)
    ) s
    where s.title is not null
    order by s.media, s.tmdb_id, s.at desc
  )

  select case when not exists (select 1 from me) then null else jsonb_build_object(
    'viewer', (
      select jsonb_build_object('username', m.username, 'display_name', m.display_name)
      from me m
    ),

    'following', (select count(*) from following),

    'followed', coalesce((
      select jsonb_agg(f.following_id)
      from public.account_follows f
      where f.follower_id = (select id from me)
    ), '[]'::jsonb),

    'friends', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id,
        'media', l.media,
        'tmdb_id', l.tmdb_id,
        'title', l.title,
        'poster_path', l.poster_path,
        'release_date', l.release_date,
        'at', l.at,
        'action', l.action,
        'rating', l.rating,
        'author', jsonb_build_object(
          'username', a.username,
          'display_name', a.display_name,
          'avatar_url', a.avatar_url
        )
      ) order by l.at desc, l.id)
      from latest l
      join public.accounts a on a.id = l.account_id
      where a.username is not null
    ), '[]'::jsonb),

    'shared', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media', s.media,
        'tmdb_id', s.tmdb_id,
        'title', s.title,
        'poster_path', s.poster_path,
        'release_date', s.release_date,
        'friends', s.friends,
        'faces', coalesce((
          select jsonb_agg(jsonb_build_object(
            'username', f.username,
            'display_name', f.display_name,
            'avatar_url', f.avatar_url
          ))
          from (
            select a.username, a.display_name, a.avatar_url
            from friend_titles ft
            join public.accounts a on a.id = ft.account_id
            where ft.media = s.media and ft.tmdb_id = s.tmdb_id
              and ft.action <> 'wants' and a.username is not null
            order by ft.at desc
            limit 3
          ) f
        ), '[]'::jsonb)
      ) order by s.friends desc, s.latest desc, s.media, s.tmdb_id)
      from shared s
    ), '[]'::jsonb),

    'waiting', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media', w.media,
        'tmdb_id', w.tmdb_id,
        'title', w.title,
        'poster_path', w.poster_path,
        'release_date', w.release_date,
        'friends', w.friends,
        'rating', w.rating,
        'faces', coalesce((
          select jsonb_agg(jsonb_build_object(
            'username', f.username,
            'display_name', f.display_name,
            'avatar_url', f.avatar_url
          ))
          from (
            select a.username, a.display_name, a.avatar_url
            from friend_titles ft
            join public.accounts a on a.id = ft.account_id
            where ft.media = w.media and ft.tmdb_id = w.tmdb_id
              and ft.action in ('watched', 'finished', 'watching', 'rated', 'reviewed')
              and a.username is not null
            order by ft.at desc
            limit 3
          ) f
        ), '[]'::jsonb)
      ) order by w.friends desc, w.latest desc, w.media, w.tmdb_id)
      from from_watchlist w
    ), '[]'::jsonb),

    'matches', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media', l.media,
        'tmdb_id', l.tmdb_id,
        'title', l.title,
        'poster_path', l.poster_path,
        'release_date', l.release_date,
        'fans', l.fans,
        'faces', coalesce((
          select jsonb_agg(jsonb_build_object(
            'username', f.username,
            'display_name', f.display_name,
            'avatar_url', f.avatar_url
          ) order by f.score desc)
          from (
            select a.username, a.display_name, a.avatar_url, n.score
            from neighbor_loves nl
            join neighbors n on n.id = nl.account_id
            join public.accounts a on a.id = nl.account_id
            where nl.media = l.media and nl.tmdb_id = l.tmdb_id
              and a.username is not null and not a.is_private
            order by n.score desc
            limit 3
          ) f
        ), '[]'::jsonb)
      ) order by l.score desc, l.media, l.tmdb_id)
      from loved l
    ), '[]'::jsonb),

    'continuing', coalesce((
      select jsonb_agg(jsonb_build_object(
        'tmdb_id', c.tmdb_id,
        'title', c.title,
        'poster_path', c.poster_path,
        'backdrop_path', c.backdrop_path,
        'release_date', c.first_air_date,
        'season', c.cursor_season,
        'episode', c.cursor_episode,
        'watched', c.watched_count,
        'aired', c.aired_total,
        'at', c.last_watched_at
      ) order by c.last_watched_at desc nulls last, c.tmdb_id)
      from continuing c
    ), '[]'::jsonb),

    'suggested', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id,
        'username', a.username,
        'display_name', a.display_name,
        'avatar_url', a.avatar_url,
        'bio', case when a.is_private then null else a.bio end,
        'mutual', c.mutual,
        'shared', c.shared,
        'via', coalesce((
          select jsonb_agg(jsonb_build_object(
            'username', v.username,
            'display_name', v.display_name,
            'avatar_url', v.avatar_url
          ))
          from (
            select b.username, b.display_name, b.avatar_url
            from following fo
            join public.account_follows f2
              on f2.follower_id = fo.id and f2.following_id = c.id and f2.status = 'accepted'
            join public.accounts b on b.id = fo.id
            where b.username is not null
            limit 3
          ) v
        ), '[]'::jsonb),
        'followers', coalesce(st.followers_count, 0),
        'watched', coalesce(st.watched_count, 0),
        'reviews', coalesce(st.reviews_count, 0)
      ) order by c.score desc, a.id)
      from (select * from candidates order by score desc, id limit 12) c
      join public.accounts a on a.id = c.id and a.is_active
      left join public.account_stats st on st.account_id = a.id
      where a.username is not null
        and not private.hides(a.id)
    ), '[]'::jsonb),

    'library', (
      select jsonb_build_object(
        'films', coalesce(st.watched_count, 0),
        'series', (
          select count(*) from public.account_series s
          where s.account_id = (select id from me) and s.watched_count > 0
        ),
        'watchlist', coalesce(st.watchlist_count, 0) + (
          select count(*) from public.account_series_watchlist w
          where w.account_id = (select id from me)
        ),
        'reviews', coalesce(st.reviews_count, 0) + (
          select count(*) from public.account_series_reviews r
          where r.account_id = (select id from me) and r.content <> ''
        )
      )
      from me m
      left join public.account_stats st on st.account_id = m.id
    ),

    'seeds', coalesce((
      select jsonb_agg(jsonb_build_object('media', s.media, 'tmdb_id', s.tmdb_id, 'title', s.title) order by s.at desc)
      from (select * from seeds order by at desc limit 6) s
    ), '[]'::jsonb),

    'seen', coalesce((select jsonb_agg(s.tmdb_id) from seen s where s.media = 'movie'), '[]'::jsonb),

    'seen_series', coalesce((select jsonb_agg(s.tmdb_id) from seen s where s.media = 'series'), '[]'::jsonb)
  ) end;
$$;

-- The living side of the home page, built around the library rather than the
-- diary. get_home_live is the public stream of what members just did;
-- get_home_circle is the signed-in side: what the people you follow just added, watched, rated or reviewed
-- (films and series together), the series you are partway through, titles on
-- your watchlist that friends have seen, titles people with your taste loved,
-- and who to follow. Films and series share TMDB ids, so each title carries a
-- media of 'movie' or 'series'.
CREATE OR REPLACE FUNCTION private.activity_action(p_type text) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select case
    when p_type in ('REVIEW_PUBLISHED', 'SERIES_REVIEW_PUBLISHED') then 'reviewed'
    when p_type = 'SERIES_COMPLETED' then 'finished'
    when p_type in ('RATING_LOGGED', 'SERIES_RATING_LOGGED') then 'rated'
    when p_type in ('LIKED_ADDED', 'SERIES_LIKED_ADDED') then 'liked'
    when p_type in ('SERIES_DIARY_LOGGED', 'SERIES_DIARY_REWATCHED') then 'watching'
    when p_type in ('WATCHLIST_ADDED', 'SERIES_WATCHLIST_ADDED') then 'wants'
    else 'watched'
  end;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.activity_action(text) FROM PUBLIC, anon, authenticated;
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
--> statement-breakpoint
-- What members just did, for everyone. One entry per member and title, and one
-- per member overall, so a single busy account cannot fill the stream.
CREATE OR REPLACE FUNCTION public.get_home_live() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  with recent as (
    select ae.id, ae.account_id, ae.type, ae.tmdb_id, ae.payload, ae.created_at
    from public.account_activity ae
    where ae.created_at >= now() - interval '3 days'
      and ae.type in (
        'WATCHED_ADDED', 'WATCH_DIARY_LOGGED', 'WATCH_DIARY_REWATCHED', 'LIKED_ADDED',
        'WATCHLIST_ADDED', 'REVIEW_PUBLISHED', 'RATING_LOGGED',
        'SERIES_DIARY_LOGGED', 'SERIES_DIARY_REWATCHED', 'SERIES_COMPLETED',
        'SERIES_LIKED_ADDED', 'SERIES_WATCHLIST_ADDED', 'SERIES_REVIEW_PUBLISHED',
        'SERIES_RATING_LOGGED'
      )
    order by ae.created_at desc
    limit 600
  ),

  titled as (
    select r.id, r.account_id, r.created_at as at,
           case when r.type like 'SERIES\_%' then 'series' else 'movie' end as media,
           case when r.type like 'SERIES\_%' then (r.payload->>'series_id')::integer else r.tmdb_id end as tmdb_id,
           r.payload->>'title' as title,
           r.payload->>'poster_path' as poster_path,
           coalesce(r.payload->>'release_date', r.payload->>'first_air_date') as release_date,
           (r.payload->>'rating')::numeric as rating,
           private.activity_action(r.type) as action
    from recent r
    join public.accounts a
      on a.id = r.account_id and a.is_active and not a.is_private and a.username is not null
  ),

  one_per_title as (
    select distinct on (t.account_id, t.media, t.tmdb_id) t.*
    from titled t
    where t.tmdb_id is not null and t.title is not null and t.poster_path is not null
    order by t.account_id, t.media, t.tmdb_id, t.at desc
  ),

  one_per_member as (
    select distinct on (o.account_id) o.*
    from one_per_title o
    order by o.account_id, o.at desc, o.id
  )

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', e.id,
    'media', e.media,
    'tmdb_id', e.tmdb_id,
    'title', e.title,
    'poster_path', e.poster_path,
    'release_date', e.release_date,
    'at', e.at,
    'action', e.action,
    'rating', e.rating,
    'author', jsonb_build_object(
      'username', a.username,
      'display_name', a.display_name,
      'avatar_url', a.avatar_url
    )
  ) order by e.at desc, e.id), '[]'::jsonb)
  from (select * from one_per_member order by at desc, id limit 18) e
  join public.accounts a on a.id = e.account_id;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.get_home_live() FROM PUBLIC;

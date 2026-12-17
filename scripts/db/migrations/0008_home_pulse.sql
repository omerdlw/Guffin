-- The home pulse now covers films and series together and is computed ahead of
-- time. Reading it live took tens of seconds on a full community, so the work
-- moves to refresh_home_pulse (run by the cron route) and the page reads the
-- stored row. Films and series share TMDB ids, so every title carries a media
-- of 'movie' or 'series' and is keyed by both.
CREATE TABLE IF NOT EXISTS public.home_pulse (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  data jsonb NOT NULL,
  computed_at timestamp with time zone NOT NULL DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE public.home_pulse ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE public.home_pulse FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_account_diary_watched_at ON public.account_diary (watched_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_account_series_diary_watched_at ON public.account_series_diary (watched_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_account_likes_created_at ON public.account_likes (created_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_account_series_likes_created_at ON public.account_series_likes (created_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_account_watchlist_created_at ON public.account_watchlist (created_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_account_series_watchlist_created_at ON public.account_series_watchlist (created_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_reviews_created_at ON public.reviews (created_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_account_series_reviews_created_at ON public.account_series_reviews (created_at DESC);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.compute_home_pulse() RETURNS jsonb
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  with open_accounts as (
    select a.id from public.accounts a where a.is_active and not a.is_private
  ),

  signals as (
    select 'movie' as media, d.tmdb_id, d.account_id, 'log' as kind, 1.0::float8 as weight,
           d.watched_at as at, null::numeric as rating
    from public.account_diary d
    where d.watched_at >= now() - interval '7 days'
      and d.account_id in (select id from open_accounts)
    union all
    select 'movie', l.tmdb_id, l.account_id, 'like', 1.5, l.created_at, null
    from public.account_likes l
    where l.created_at >= now() - interval '7 days'
      and l.account_id in (select id from open_accounts)
    union all
    select 'movie', r.tmdb_id, r.account_id, 'review',
           case when r.content <> '' then 2.0 else 0.75 end,
           r.created_at, r.rating
    from public.reviews r
    where r.tmdb_id is not null
      and r.created_at >= now() - interval '7 days'
      and r.account_id in (select id from open_accounts)
    union all
    select 'movie', w.tmdb_id, w.account_id, 'watchlist', 0.5, w.created_at, null
    from public.account_watchlist w
    where w.created_at >= now() - interval '7 days'
      and w.account_id in (select id from open_accounts)
    union all
    select 'series', d.tmdb_id, d.account_id, 'log', 1.0, d.watched_at, null
    from public.account_series_diary d
    where d.watched_at >= now() - interval '7 days'
      and d.account_id in (select id from open_accounts)
    union all
    select 'series', l.tmdb_id, l.account_id, 'like', 1.5, l.created_at, null
    from public.account_series_likes l
    where l.created_at >= now() - interval '7 days'
      and l.account_id in (select id from open_accounts)
    union all
    select 'series', r.tmdb_id, r.account_id, 'review',
           case when r.content <> '' then 2.0 else 0.75 end,
           r.created_at, r.rating
    from public.account_series_reviews r
    where r.created_at >= now() - interval '7 days'
      and r.account_id in (select id from open_accounts)
    union all
    select 'series', w.tmdb_id, w.account_id, 'watchlist', 0.5, w.created_at, null
    from public.account_series_watchlist w
    where w.created_at >= now() - interval '7 days'
      and w.account_id in (select id from open_accounts)
  ),

  by_kind as (
    select s.media, s.tmdb_id, s.account_id, s.kind,
           max(s.weight * exp(-extract(epoch from now() - s.at)::float8 / 259200)) as heat,
           max(s.rating) as rating
    from signals s
    group by s.media, s.tmdb_id, s.account_id, s.kind
  ),

  by_account as (
    select k.media, k.tmdb_id, k.account_id,
           sum(k.heat) as heat,
           max(k.heat) filter (where k.kind = 'log') as log_heat,
           max(k.rating) as rating
    from by_kind k
    group by k.media, k.tmdb_id, k.account_id
  ),

  popular as (
    select ba.media, ba.tmdb_id,
           sum(ba.heat) as score,
           count(ba.log_heat) as watchers,
           count(*) as members,
           round(avg(ba.rating), 1) as rating
    from by_account ba
    group by ba.media, ba.tmdb_id
    having count(*) >= 3
    order by sum(ba.heat) desc, ba.media, ba.tmdb_id
    limit 36
  ),

  faces as (
    select x.media, x.tmdb_id,
           jsonb_agg(jsonb_build_object(
             'username', x.username,
             'display_name', x.display_name,
             'avatar_url', x.avatar_url
           ) order by x.rn) as faces
    from (
      select p.media, p.tmdb_id, a.username, a.display_name, a.avatar_url,
             row_number() over (partition by p.media, p.tmdb_id order by ba.heat desc, ba.account_id) as rn
      from popular p
      join by_account ba on ba.media = p.media and ba.tmdb_id = p.tmdb_id
      join public.accounts a on a.id = ba.account_id
      where a.avatar_url is not null and a.username is not null
    ) x
    where x.rn <= 4
    group by x.media, x.tmdb_id
  ),

  diary_account as (
    select 'movie' as media, d.tmdb_id, d.account_id,
           bool_or(d.watched_at >= now() - interval '7 days') as in_week,
           bool_or(d.watched_at < now() - interval '7 days') as before_week
    from public.account_diary d
    where d.watched_at >= now() - interval '35 days'
      and d.account_id in (select id from open_accounts)
    group by d.tmdb_id, d.account_id
    union all
    select 'series', d.tmdb_id, d.account_id,
           bool_or(d.watched_at >= now() - interval '7 days'),
           bool_or(d.watched_at < now() - interval '7 days')
    from public.account_series_diary d
    where d.watched_at >= now() - interval '35 days'
      and d.account_id in (select id from open_accounts)
    group by d.tmdb_id, d.account_id
  ),

  rising as (
    select da.media, da.tmdb_id,
           count(*) filter (where da.in_week) as week,
           (count(*) filter (where da.in_week) + 1)
             / (count(*) filter (where da.before_week)::float8 / 4 + 1) as lift
    from diary_account da
    group by da.media, da.tmdb_id
    having count(*) filter (where da.in_week) >= 4
    order by ln(1 + count(*) filter (where da.in_week))
             * (count(*) filter (where da.in_week) + 1)
             / (count(*) filter (where da.before_week)::float8 / 4 + 1) desc,
             da.media, da.tmdb_id
    limit 20
  ),

  rating_mean as (
    select sum(
             fs.ratings[1] * 1 + fs.ratings[2] * 2 + fs.ratings[3] * 3
             + fs.ratings[4] * 4 + fs.ratings[5] * 5 + fs.ratings[6] * 6
             + fs.ratings[7] * 7 + fs.ratings[8] * 8 + fs.ratings[9] * 9
             + fs.ratings[10] * 10
           )::numeric / 2 / nullif(sum(fs.ratings_count), 0) as c
    from public.film_stats fs
  ),

  series_rated as (
    select r.tmdb_id, count(*) as ratings, avg(r.rating)::numeric as rating_average
    from public.account_series_reviews r
    where r.rating is not null
    group by r.tmdb_id
    having count(*) >= 15
  ),

  top_rated as (
    select * from (
      select 'movie' as media, fs.tmdb_id, fs.rating_average, fs.ratings_count::bigint as ratings,
             fs.watched_count::bigint as watched,
             (fs.ratings_count * fs.rating_average + 30 * rm.c) / (fs.ratings_count + 30) as weighted
      from public.film_stats fs, rating_mean rm
      where fs.ratings_count >= 15
      union all
      select 'series', sr.tmdb_id, sr.rating_average, sr.ratings, sr.ratings,
             (sr.ratings * sr.rating_average + 30 * rm.c) / (sr.ratings + 30)
      from series_rated sr, rating_mean rm
    ) t
    order by t.weighted desc, t.media, t.tmdb_id
    limit 24
  ),

  review_candidates as (
    select r.id::text as id, 'movie' as media, r.account_id, r.tmdb_id, r.title, r.poster_path,
           r.backdrop_path, r.release_date, r.rating, r.content, r.likes_count, r.created_at,
           (r.likes_count + 1)::float8
             / power(extract(epoch from now() - r.created_at)::float8 / 3600 + 6, 1.2) as hot
    from public.reviews r
    where r.tmdb_id is not null
      and r.created_at >= now() - interval '21 days'
      and not r.is_spoiler
      and length(r.content) >= 160
      and r.account_id in (select id from open_accounts)
    union all
    select r.account_id::text || ':' || r.tmdb_id::text, 'series', r.account_id, r.tmdb_id, r.title,
           r.poster_path, r.backdrop_path, r.first_air_date, r.rating, r.content, 0, r.created_at,
           2.0::float8
             / power(extract(epoch from now() - r.created_at)::float8 / 3600 + 6, 1.2)
    from public.account_series_reviews r
    where r.created_at >= now() - interval '21 days'
      and not r.is_spoiler
      and length(r.content) >= 160
      and r.account_id in (select id from open_accounts)
  ),

  best_per_title as (
    select rc.*,
           row_number() over (partition by rc.media, rc.tmdb_id order by rc.hot desc, rc.id) as title_rank
    from review_candidates rc
  ),

  best_reviews as (
    select b.*,
           row_number() over (partition by b.account_id order by b.hot desc, b.id) as author_rank
    from best_per_title b
    where b.title_rank = 1
  ),

  recent_list_likes as (
    select ll.list_id, count(*) as recent
    from public.list_likes ll
    where ll.created_at >= now() - interval '30 days'
    group by ll.list_id
  ),

  top_lists as (
    select l.id, l.account_id, l.slug, l.title, l.description,
           l.items_count, l.likes_count, l.reviews_count, l.kind
    from public.lists l
    left join recent_list_likes rl on rl.list_id = l.id
    where not l.is_private
      and l.items_count >= 5
      and l.account_id in (select id from open_accounts)
    order by coalesce(rl.recent, 0)
             + 2 * ln(1 + l.likes_count)
             + 3 * exp(-extract(epoch from now() - l.updated_at)::float8 / 2592000) desc,
             l.id
    limit 8
  ),

  recent_review_likes as (
    select rl.review_id, count(*) as likes
    from public.review_likes rl
    where rl.created_at >= now() - interval '30 days'
    group by rl.review_id
  ),

  earned as (
    select r.account_id, sum(rrl.likes) as likes
    from recent_review_likes rrl
    join public.reviews r on r.id = rrl.review_id
    where r.account_id in (select id from open_accounts)
    group by r.account_id
  ),

  reviewers as (
    select e.account_id, e.likes
    from earned e
    order by e.likes desc, e.account_id
    limit 12
  ),

  wanted as (
    select media, tmdb_id from popular
    union
    select media, tmdb_id from rising
    union
    select media, tmdb_id from top_rated
  ),

  title_meta as (
    select distinct on (m.media, m.tmdb_id)
           m.media, m.tmdb_id, m.title, m.poster_path, m.backdrop_path, m.release_date
    from (
      select 'movie' as media, d.tmdb_id, d.title, d.poster_path, d.backdrop_path, d.release_date, d.watched_at as at
      from public.account_diary d
      where d.watched_at >= now() - interval '7 days'
        and d.tmdb_id in (select tmdb_id from wanted where media = 'movie')
      union all
      select 'movie', r.tmdb_id, r.title, r.poster_path, r.backdrop_path, r.release_date, r.created_at
      from public.reviews r
      where r.tmdb_id in (select tmdb_id from wanted where media = 'movie')
        and r.title is not null
        and r.created_at >= now() - interval '60 days'
      union all
      select 'series', d.tmdb_id, d.title, d.poster_path, d.backdrop_path, d.first_air_date, d.watched_at
      from public.account_series_diary d
      where d.watched_at >= now() - interval '7 days'
        and d.tmdb_id in (select tmdb_id from wanted where media = 'series')
      union all
      select 'series', r.tmdb_id, r.title, r.poster_path, r.backdrop_path, r.first_air_date, r.created_at
      from public.account_series_reviews r
      where r.tmdb_id in (select tmdb_id from wanted where media = 'series')
        and r.created_at >= now() - interval '60 days'
    ) m
    where m.title is not null
    order by m.media, m.tmdb_id, (m.poster_path is null), (m.backdrop_path is null), m.at desc
  )

  select jsonb_build_object(
    'counts', jsonb_build_object(
      'members', (select count(*) from public.accounts a where a.is_active),
      'events', (
        select (select count(*) from public.account_diary d where d.watched_at >= now() - interval '7 days')
             + (select count(*) from public.account_series_diary d where d.watched_at >= now() - interval '7 days')
      ),
      'titles', (select count(*) from (
        select 'movie', d.tmdb_id from public.account_diary d where d.watched_at >= now() - interval '7 days'
        union
        select 'series', d.tmdb_id from public.account_series_diary d where d.watched_at >= now() - interval '7 days'
      ) t),
      'reviews', (
        select (select count(*) from public.reviews r
                where r.tmdb_id is not null and r.content <> '' and r.created_at >= now() - interval '7 days')
             + (select count(*) from public.account_series_reviews r
                where r.content <> '' and r.created_at >= now() - interval '7 days')
      ),
      'lists', (select count(*) from public.lists l where not l.is_private)
    ),

    'popular', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media', p.media,
        'tmdb_id', p.tmdb_id,
        'title', m.title,
        'poster_path', m.poster_path,
        'backdrop_path', m.backdrop_path,
        'release_date', m.release_date,
        'watchers', p.watchers,
        'members', p.members,
        'rating', p.rating,
        'faces', coalesce(f.faces, '[]'::jsonb)
      ) order by p.score desc, p.media, p.tmdb_id)
      from popular p
      join title_meta m on m.media = p.media and m.tmdb_id = p.tmdb_id
      left join faces f on f.media = p.media and f.tmdb_id = p.tmdb_id
    ), '[]'::jsonb),

    'rising', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media', r.media,
        'tmdb_id', r.tmdb_id,
        'title', m.title,
        'poster_path', m.poster_path,
        'backdrop_path', m.backdrop_path,
        'release_date', m.release_date,
        'week', r.week,
        'lift', round(r.lift::numeric, 2)
      ) order by ln(1 + r.week) * r.lift desc, r.media, r.tmdb_id)
      from rising r
      join title_meta m on m.media = r.media and m.tmdb_id = r.tmdb_id
    ), '[]'::jsonb),

    'top_rated', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media', t.media,
        'tmdb_id', t.tmdb_id,
        'title', m.title,
        'poster_path', m.poster_path,
        'backdrop_path', m.backdrop_path,
        'release_date', m.release_date,
        'rating', round(t.rating_average, 2),
        'ratings', t.ratings,
        'watched', t.watched
      ) order by t.weighted desc, t.media, t.tmdb_id)
      from top_rated t
      join title_meta m on m.media = t.media and m.tmdb_id = t.tmdb_id
    ), '[]'::jsonb),

    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id,
        'media', b.media,
        'tmdb_id', b.tmdb_id,
        'title', b.title,
        'poster_path', b.poster_path,
        'backdrop_path', b.backdrop_path,
        'release_date', b.release_date,
        'rating', b.rating,
        'content', left(b.content, 900),
        'likes_count', b.likes_count,
        'created_at', b.created_at,
        'author', jsonb_build_object(
          'username', a.username,
          'display_name', a.display_name,
          'avatar_url', a.avatar_url
        )
      ) order by b.hot desc, b.id)
      from (
        select * from best_reviews where author_rank = 1
        order by hot desc, id
        limit 10
      ) b
      join public.accounts a on a.id = b.account_id
      where a.username is not null
    ), '[]'::jsonb),

    'lists', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id,
        'slug', l.slug,
        'title', l.title,
        'description', l.description,
        'items_count', l.items_count,
        'likes_count', l.likes_count,
        'reviews_count', l.reviews_count,
        'kind', l.kind,
        'owner', jsonb_build_object(
          'username', a.username,
          'display_name', a.display_name,
          'avatar_url', a.avatar_url
        ),
        'previews', coalesce((
          select jsonb_agg(i.poster_path order by i.position)
          from (
            select li.poster_path, li.position
            from public.list_items li
            where li.list_id = l.id
            order by li.position
            limit 5
          ) i
        ), '[]'::jsonb)
      ))
      from top_lists l
      join public.accounts a on a.id = l.account_id
      where a.username is not null
    ), '[]'::jsonb),

    'reviewers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id,
        'username', a.username,
        'display_name', a.display_name,
        'avatar_url', a.avatar_url,
        'bio', a.bio,
        'likes', r.likes,
        'followers', coalesce(s.followers_count, 0),
        'watched', coalesce(s.watched_count, 0),
        'reviews', coalesce(s.reviews_count, 0)
      ) order by r.likes desc, a.id)
      from reviewers r
      join public.accounts a on a.id = r.account_id
      left join public.account_stats s on s.account_id = a.id
      where a.username is not null
    ), '[]'::jsonb)
  );
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.compute_home_pulse() FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.refresh_home_pulse() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    SET statement_timeout TO 0
    AS $$
begin
  insert into public.home_pulse as h (singleton, data, computed_at)
  values (true, private.compute_home_pulse(), now())
  on conflict (singleton) do update set data = excluded.data, computed_at = excluded.computed_at;
end;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.refresh_home_pulse() FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
-- The page reads the stored row. An empty object means nothing has been
-- computed yet and the caller should ask for a refresh.
CREATE OR REPLACE FUNCTION public.get_home_pulse() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(
    (select jsonb_set(h.data, '{computed_at}', to_jsonb(h.computed_at)) from public.home_pulse h),
    '{}'::jsonb
  );
$$;
--> statement-breakpoint
SELECT public.refresh_home_pulse();

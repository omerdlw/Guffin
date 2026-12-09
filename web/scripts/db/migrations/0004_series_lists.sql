-- Series lists. A list holds films or series, never both: TMDB ids are only
-- unique per kind, so one list_items key (list_id, tmdb_id) would be ambiguous
-- across kinds. The kind lives on the list and is fixed at creation; every
-- list that exists today is a film list. Series reuse list_items as they are.
--
-- film_stats counts films, so a series list must not feed listed_count.
ALTER TABLE public.lists
    ADD COLUMN kind text DEFAULT 'movie' NOT NULL;
--> statement-breakpoint
ALTER TABLE public.lists
    ADD CONSTRAINT lists_kind_check CHECK ((kind IN ('movie', 'series')));
--> statement-breakpoint
CREATE INDEX idx_lists_account_kind_updated ON public.lists USING btree (account_id, kind, updated_at DESC);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.list_items_film_stats() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_list_id uuid := case when TG_OP = 'DELETE' then OLD.list_id else NEW.list_id end;
  v_private boolean;
  v_kind text;
begin
  select l.is_private, l.kind into v_private, v_kind from public.lists l where l.id = v_list_id;
  if not found or v_private or v_kind <> 'movie' then
    return null;
  end if;

  if TG_OP = 'INSERT' then
    perform private.bump_film_stat(NEW.tmdb_id, 'listed_count', 1);
  else
    perform private.bump_film_stat(OLD.tmdb_id, 'listed_count', -1);
  end if;
  return null;
end;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.shift_listed(p_list_id uuid, p_delta integer) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  insert into public.film_stats as s (tmdb_id, listed_count)
  select i.tmdb_id, greatest(p_delta, 0)
  from public.list_items i
  where i.list_id = p_list_id
    and exists (select 1 from public.lists l where l.id = p_list_id and l.kind = 'movie')
  order by i.tmdb_id
  on conflict (tmdb_id) do update
  set listed_count = greatest(0, s.listed_count + p_delta), updated_at = now();
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.lists_before_write() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
DECLARE
  v_base      text;
  v_candidate text;
  v_n         integer := 1;
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- counters always start at zero, whatever the client sent
    NEW.items_count := 0;
    NEW.likes_count := 0;
    NEW.reviews_count := 0;

    IF NEW.slug = '' THEN
      v_base := private.slugify(NEW.title);
      v_candidate := v_base;
      WHILE EXISTS (
        SELECT 1 FROM public.lists l
        WHERE l.account_id = NEW.account_id AND l.slug = v_candidate
      ) LOOP
        v_n := v_n + 1;
        v_candidate := left(v_base, 70) || '-' || v_n;
      END LOOP;
      NEW.slug := v_candidate;
    END IF;
  ELSE
    IF NEW.kind <> OLD.kind THEN
      RAISE EXCEPTION 'A list''s kind cannot be changed' USING ERRCODE = '42501';
    END IF;

    IF NEW.account_id <> OLD.account_id OR NEW.slug <> OLD.slug THEN
      RAISE EXCEPTION 'A list''s owner and slug cannot be changed' USING ERRCODE = '42501';
    END IF;

    -- `updated_at` means "the list was edited"; counter bumps do not count
    IF NEW.updated_at IS NOT DISTINCT FROM OLD.updated_at AND (
      NEW.title, NEW.description, NEW.poster_path, NEW.backdrop_path, NEW.is_ranked, NEW.is_private
    ) IS DISTINCT FROM (
      OLD.title, OLD.description, OLD.poster_path, OLD.backdrop_path, OLD.is_ranked, OLD.is_private
    ) THEN
      NEW.updated_at := now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.refresh_film_stats() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  with
    watched as (
      select tmdb_id, count(*)::int as n from public.account_watched group by 1
    ),
    liked as (
      select tmdb_id, count(*)::int as n from public.account_likes group by 1
    ),
    watchlist as (
      select tmdb_id, count(*)::int as n from public.account_watchlist group by 1
    ),
    listed as (
      select i.tmdb_id, count(*)::int as n
      from public.list_items i
      join public.lists l on l.id = i.list_id
      where not l.is_private and l.kind = 'movie'
      group by 1
    ),
    reviewed as (
      select
        tmdb_id,
        (count(*) filter (where char_length(btrim(content)) > 0))::int as written,
        array[
          count(*) filter (where rating = 0.5), count(*) filter (where rating = 1.0),
          count(*) filter (where rating = 1.5), count(*) filter (where rating = 2.0),
          count(*) filter (where rating = 2.5), count(*) filter (where rating = 3.0),
          count(*) filter (where rating = 3.5), count(*) filter (where rating = 4.0),
          count(*) filter (where rating = 4.5), count(*) filter (where rating = 5.0)
        ]::integer[] as ratings
      from public.reviews
      where tmdb_id is not null
      group by 1
    ),
    titles as (
      select tmdb_id from watched
      union select tmdb_id from liked
      union select tmdb_id from watchlist
      union select tmdb_id from listed
      union select tmdb_id from reviewed
    ),
    counted as (
      select
        f.tmdb_id,
        coalesce(w.n, 0) as watched_count,
        coalesce(l.n, 0) as liked_count,
        coalesce(i.n, 0) as listed_count,
        coalesce(q.n, 0) as watchlist_count,
        coalesce(r.written, 0) as reviews_count,
        coalesce(r.ratings, array_fill(0, array[10])) as ratings
      from titles f
      left join watched w using (tmdb_id)
      left join liked l using (tmdb_id)
      left join listed i using (tmdb_id)
      left join watchlist q using (tmdb_id)
      left join reviewed r using (tmdb_id)
    ),
    gone as (
      delete from public.film_stats s
      where not exists (select 1 from titles f where f.tmdb_id = s.tmdb_id)
    )
  insert into public.film_stats as s (
    tmdb_id, watched_count, liked_count, listed_count, watchlist_count, reviews_count, ratings
  )
  select * from counted
  on conflict (tmdb_id) do update
  set watched_count = excluded.watched_count,
      liked_count = excluded.liked_count,
      listed_count = excluded.listed_count,
      watchlist_count = excluded.watchlist_count,
      reviews_count = excluded.reviews_count,
      ratings = excluded.ratings,
      updated_at = now()
  where (s.watched_count, s.liked_count, s.listed_count, s.watchlist_count, s.reviews_count, s.ratings)
    is distinct from
    (excluded.watched_count, excluded.liked_count, excluded.listed_count, excluded.watchlist_count, excluded.reviews_count, excluded.ratings);
end;
$$;
--> statement-breakpoint
-- The home pulse names each list's kind so a preview links to films or series.
CREATE OR REPLACE FUNCTION public.get_home_pulse() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  with open_accounts as (
    select a.id from public.accounts a where a.is_active and not a.is_private
  ),

  signals as (
    select d.tmdb_id, d.account_id, 'log' as kind, 1.0::float8 as weight,
           d.watched_at as at, null::numeric as rating
    from public.account_diary d
    where d.watched_at >= now() - interval '7 days'
      and d.account_id in (select id from open_accounts)
    union all
    select l.tmdb_id, l.account_id, 'like', 1.5, l.created_at, null
    from public.account_likes l
    where l.created_at >= now() - interval '7 days'
      and l.account_id in (select id from open_accounts)
    union all
    select r.tmdb_id, r.account_id, 'review',
           case when r.content <> '' then 2.0 else 0.75 end,
           r.created_at, r.rating
    from public.reviews r
    where r.tmdb_id is not null
      and r.created_at >= now() - interval '7 days'
      and r.account_id in (select id from open_accounts)
    union all
    select w.tmdb_id, w.account_id, 'watchlist', 0.5, w.created_at, null
    from public.account_watchlist w
    where w.created_at >= now() - interval '7 days'
      and w.account_id in (select id from open_accounts)
  ),

  by_kind as (
    select s.tmdb_id, s.account_id, s.kind,
           max(s.weight * exp(-extract(epoch from now() - s.at)::float8 / 259200)) as heat,
           max(s.rating) as rating
    from signals s
    group by s.tmdb_id, s.account_id, s.kind
  ),

  by_account as (
    select k.tmdb_id, k.account_id,
           sum(k.heat) as heat,
           max(k.heat) filter (where k.kind = 'log') as log_heat,
           max(k.rating) as rating
    from by_kind k
    group by k.tmdb_id, k.account_id
  ),

  popular as (
    select ba.tmdb_id,
           sum(ba.heat) as score,
           count(ba.log_heat) as watchers,
           count(*) as members,
           round(avg(ba.rating), 1) as rating
    from by_account ba
    group by ba.tmdb_id
    having count(*) >= 3
    order by sum(ba.heat) desc, ba.tmdb_id
    limit 24
  ),

  faces as (
    select x.tmdb_id,
           jsonb_agg(jsonb_build_object(
             'username', x.username,
             'display_name', x.display_name,
             'avatar_url', x.avatar_url
           ) order by x.rn) as faces
    from (
      select p.tmdb_id, a.username, a.display_name, a.avatar_url,
             row_number() over (partition by p.tmdb_id order by ba.log_heat desc, ba.account_id) as rn
      from popular p
      join by_account ba on ba.tmdb_id = p.tmdb_id and ba.log_heat is not null
      join public.accounts a on a.id = ba.account_id
      where a.avatar_url is not null and a.username is not null
    ) x
    where x.rn <= 4
    group by x.tmdb_id
  ),

  diary_account as (
    select d.tmdb_id, d.account_id,
           bool_or(d.watched_at >= now() - interval '7 days') as in_week,
           bool_or(d.watched_at < now() - interval '7 days') as before_week,
           bool_or(d.poster_path is not null) as has_poster
    from public.account_diary d
    where d.watched_at >= now() - interval '35 days'
      and d.account_id in (select id from open_accounts)
    group by d.tmdb_id, d.account_id
  ),

  rising as (
    select da.tmdb_id,
           count(*) filter (where da.in_week) as week,
           count(*) filter (where da.before_week)::float8 / 4 as base,
           (count(*) filter (where da.in_week) + 1)
             / (count(*) filter (where da.before_week)::float8 / 4 + 1) as lift
    from diary_account da
    group by da.tmdb_id
    having count(*) filter (where da.in_week) >= 4 and bool_or(da.has_poster)
    order by ln(1 + count(*) filter (where da.in_week))
             * (count(*) filter (where da.in_week) + 1)
             / (count(*) filter (where da.before_week)::float8 / 4 + 1) desc,
             da.tmdb_id
    limit 16
  ),

  wanted as (
    select p.tmdb_id from popular p
    union
    select r.tmdb_id from rising r
  ),

  film_meta as (
    select distinct on (m.tmdb_id)
           m.tmdb_id, m.title, m.poster_path, m.backdrop_path, m.release_date
    from (
      select d.tmdb_id, d.title, d.poster_path, d.backdrop_path, d.release_date, d.watched_at as at
      from public.account_diary d
      where d.watched_at >= now() - interval '7 days'
        and d.tmdb_id in (select tmdb_id from wanted)
        and d.account_id in (select id from open_accounts)
      union all
      select l.tmdb_id, l.title, l.poster_path, l.backdrop_path, l.release_date, l.created_at
      from public.account_likes l
      where l.created_at >= now() - interval '7 days'
        and l.tmdb_id in (select tmdb_id from wanted)
        and l.account_id in (select id from open_accounts)
      union all
      select r.tmdb_id, r.title, r.poster_path, r.backdrop_path, r.release_date, r.created_at
      from public.reviews r
      where r.tmdb_id is not null
        and r.created_at >= now() - interval '7 days'
        and r.tmdb_id in (select tmdb_id from wanted)
        and r.account_id in (select id from open_accounts)
      union all
      select w.tmdb_id, w.title, w.poster_path, w.backdrop_path, w.release_date, w.created_at
      from public.account_watchlist w
      where w.created_at >= now() - interval '7 days'
        and w.tmdb_id in (select tmdb_id from wanted)
        and w.account_id in (select id from open_accounts)
    ) m
    where m.title is not null
    order by m.tmdb_id, (m.poster_path is null), (m.backdrop_path is null), m.at desc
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

  top_rated as (
    select fs.tmdb_id, fs.rating_average, fs.ratings_count, fs.watched_count,
           (fs.ratings_count * fs.rating_average + 30 * rm.c)
             / (fs.ratings_count + 30) as weighted
    from public.film_stats fs, rating_mean rm
    where fs.ratings_count >= 15
    order by 5 desc, fs.tmdb_id
    limit 20
  ),

  review_candidates as (
    select r.id, r.account_id, r.tmdb_id, r.title, r.poster_path,
           r.backdrop_path, r.release_date, r.rating, r.content,
           r.likes_count, r.created_at,
           (r.likes_count + 1)::float8
             / power(extract(epoch from now() - r.created_at)::float8 / 3600 + 6, 1.2) as hot
    from public.reviews r
    where r.tmdb_id is not null
      and r.created_at >= now() - interval '21 days'
      and not r.is_spoiler
      and length(r.content) >= 160
      and r.account_id in (select id from open_accounts)
  ),

  best_per_film as (
    select rc.*,
           row_number() over (partition by rc.tmdb_id order by rc.hot desc, rc.id) as film_rank
    from review_candidates rc
  ),

  best_reviews as (
    select b.*,
           row_number() over (partition by b.account_id order by b.hot desc, b.id) as author_rank
    from best_per_film b
    where b.film_rank = 1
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
    limit 6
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
  )

  select jsonb_build_object(
    'counts', jsonb_build_object(
      'members', (select count(*) from public.accounts a where a.is_active),
      'logs', (
        select count(*) from public.account_diary d
        where d.watched_at >= now() - interval '7 days'
      ),
      'films', (
        select count(distinct d.tmdb_id) from public.account_diary d
        where d.watched_at >= now() - interval '7 days'
      ),
      'reviews', (
        select count(*) from public.reviews r
        where r.tmdb_id is not null
          and r.content <> ''
          and r.created_at >= now() - interval '7 days'
      ),
      'lists', (select count(*) from public.lists l where not l.is_private)
    ),

    'popular', coalesce((
      select jsonb_agg(jsonb_build_object(
        'tmdb_id', p.tmdb_id,
        'title', m.title,
        'poster_path', m.poster_path,
        'backdrop_path', m.backdrop_path,
        'release_date', m.release_date,
        'watchers', p.watchers,
        'members', p.members,
        'rating', p.rating,
        'faces', coalesce(f.faces, '[]'::jsonb)
      ) order by p.score desc, p.tmdb_id)
      from popular p
      join film_meta m on m.tmdb_id = p.tmdb_id
      left join faces f on f.tmdb_id = p.tmdb_id
    ), '[]'::jsonb),

    'rising', coalesce((
      select jsonb_agg(jsonb_build_object(
        'tmdb_id', r.tmdb_id,
        'title', m.title,
        'poster_path', m.poster_path,
        'backdrop_path', m.backdrop_path,
        'release_date', m.release_date,
        'week', r.week,
        'lift', round(r.lift::numeric, 2)
      ) order by ln(1 + r.week) * r.lift desc, r.tmdb_id)
      from rising r
      left join film_meta m on m.tmdb_id = r.tmdb_id
    ), '[]'::jsonb),

    'top_rated', coalesce((
      select jsonb_agg(jsonb_build_object(
        'tmdb_id', t.tmdb_id,
        'title', meta.title,
        'poster_path', meta.poster_path,
        'release_date', meta.release_date,
        'rating', t.rating_average,
        'ratings', t.ratings_count,
        'watched', t.watched_count
      ) order by t.weighted desc, t.tmdb_id)
      from top_rated t
      cross join lateral (
        select r.title, r.poster_path, r.release_date
        from public.reviews r
        where r.tmdb_id = t.tmdb_id and r.title is not null
        order by r.updated_at desc
        limit 1
      ) meta
    ), '[]'::jsonb),

    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id,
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
        limit 8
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

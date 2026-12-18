-- Release alerts, the weekly email and diary tags.
--
-- account_settings holds what a member wants to hear about. A missing row
-- means every default: release alerts, new episode alerts and the weekly
-- email are all on until the member turns them off.
CREATE TABLE public.account_settings (
  account_id uuid PRIMARY KEY REFERENCES public.accounts(id) ON DELETE CASCADE,
  release_alerts boolean NOT NULL DEFAULT true,
  episode_alerts boolean NOT NULL DEFAULT true,
  weekly_digest boolean NOT NULL DEFAULT true,
  digest_sent_at timestamp with time zone,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX account_settings_digest_idx ON public.account_settings (digest_sent_at NULLS FIRST);
--> statement-breakpoint
ALTER TABLE public.account_settings ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE public.account_settings TO authenticated;
--> statement-breakpoint
CREATE POLICY account_settings_own ON public.account_settings TO authenticated
  USING (account_id = (SELECT private.viewer_id()))
  WITH CHECK (account_id = (SELECT private.viewer_id()));
--> statement-breakpoint
-- The last episode each followed series had aired when the alerts job last
-- looked, so a new one is announced once.
CREATE TABLE public.series_airing (
  tmdb_id integer PRIMARY KEY CHECK (tmdb_id > 0),
  last_season integer,
  last_episode integer,
  last_air_date date,
  checked_at timestamp with time zone NOT NULL DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE public.series_airing ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
-- Diary tags and the people a film was watched with, as the member wrote them.
CREATE FUNCTION private.short_texts(p_values text[], p_count integer, p_length integer) RETURNS boolean
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select cardinality(p_values) <= p_count
    and not exists (
      select 1 from unnest(p_values) v
      where v is null or char_length(btrim(v)) < 1 or char_length(v) > p_length
    );
$$;
--> statement-breakpoint
ALTER TABLE public.account_diary
  ADD COLUMN tags text[] NOT NULL DEFAULT '{}',
  ADD COLUMN watched_with text[] NOT NULL DEFAULT '{}',
  ADD CONSTRAINT account_diary_tags_check CHECK (private.short_texts(tags, 10, 30)),
  ADD CONSTRAINT account_diary_watched_with_check CHECK (private.short_texts(watched_with, 10, 40));
--> statement-breakpoint
CREATE INDEX idx_account_diary_tags ON public.account_diary USING gin (tags);
--> statement-breakpoint
-- Tells everyone with a film on their watchlist that it comes out today.
-- The alerts job calls this once a day; a member is told once per film.
CREATE FUNCTION private.notify_releases() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_row record;
  v_count integer := 0;
begin
  for v_row in
    select w.account_id, w.tmdb_id, w.title, w.poster_path
    from public.account_watchlist w
    join public.accounts a on a.id = w.account_id and a.is_active
    left join public.film_catalog c on c.tmdb_id = w.tmdb_id
    left join public.account_settings s on s.account_id = w.account_id
    where coalesce(c.release_date, w.release_date) = current_date
      and coalesce(s.release_alerts, true)
      and not exists (
        select 1 from public.notifications n
        where n.user_id = w.account_id and n.dedupe_key = 'release:movie:' || w.tmdb_id
      )
  loop
    perform private.notify(v_row.account_id, null, 'RELEASE',
      jsonb_build_object(
        'title', v_row.title,
        'message', 'Out today, from your watchlist',
        'subjectHref', '/movie/' || v_row.tmdb_id,
        'posterPath', v_row.poster_path
      ),
      'release:movie:' || v_row.tmdb_id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.notify_releases() FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
-- The followed series whose airing is due a look: on someone's watchlist or
-- being watched, least recently checked first.
CREATE FUNCTION private.series_to_check(p_limit integer) RETURNS TABLE (
  tmdb_id integer,
  last_season integer,
  last_episode integer,
  checked boolean
)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select f.tmdb_id, s.last_season, s.last_episode, s.tmdb_id is not null
  from (
    select x.tmdb_id from public.account_series x
    union
    select x.tmdb_id from public.account_series_watchlist x
  ) f
  left join public.series_airing s on s.tmdb_id = f.tmdb_id
  where s.checked_at is null or s.checked_at < now() - interval '20 hours'
  order by s.checked_at nulls first, f.tmdb_id
  limit least(greatest(coalesce(p_limit, 40), 1), 500);
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.series_to_check(integer) FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
-- Records what a series last aired and, when p_message is given, tells
-- everyone following it.
CREATE FUNCTION private.record_airing(p_tmdb_id integer, p_season integer, p_episode integer, p_air_date date, p_title text, p_poster_path text, p_message text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_account uuid;
  v_count integer := 0;
begin
  insert into public.series_airing (tmdb_id, last_season, last_episode, last_air_date, checked_at)
  values (p_tmdb_id, p_season, p_episode, p_air_date, now())
  on conflict (tmdb_id) do update set
    last_season = excluded.last_season,
    last_episode = excluded.last_episode,
    last_air_date = excluded.last_air_date,
    checked_at = excluded.checked_at;

  if p_message is null or p_season is null or p_episode is null then
    return 0;
  end if;

  for v_account in
    select f.account_id
    from (
      select x.account_id from public.account_series x where x.tmdb_id = p_tmdb_id
      union
      select x.account_id from public.account_series_watchlist x where x.tmdb_id = p_tmdb_id
    ) f
    join public.accounts a on a.id = f.account_id and a.is_active
    left join public.account_settings s on s.account_id = f.account_id
    where coalesce(s.episode_alerts, true)
  loop
    perform private.notify(v_account, null, 'NEW_EPISODE',
      jsonb_build_object(
        'title', p_title,
        'message', p_message,
        'subjectHref', '/series/' || p_tmdb_id,
        'posterPath', p_poster_path
      ),
      'episode:' || p_tmdb_id || ':' || p_season || ':' || p_episode);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.record_airing(integer, integer, integer, date, text, text, text) FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
-- Members due their weekly email, with what the people they follow watched in
-- the last seven days and how many notifications wait for them. Private
-- accounts count only for accepted followers, and blocks and mutes keep an
-- account out, as they do in every feed.
CREATE FUNCTION private.weekly_digests(p_limit integer) RETURNS TABLE (
  account_id uuid,
  email text,
  name text,
  digest jsonb
)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  with due as (
    select a.id, u.email, coalesce(nullif(btrim(a.display_name), ''), a.username, '') as name
    from public.accounts a
    join public.auth_users u on u.id = a.id
    left join public.account_settings s on s.account_id = a.id
    where a.is_active
      and u.email_verified
      and not u.is_seed
      and a.created_at < now() - interval '1 day'
      and coalesce(s.weekly_digest, true)
      and (s.digest_sent_at is null or s.digest_sent_at < now() - interval '6 days 12 hours')
    order by s.digest_sent_at nulls first, a.created_at
    limit least(greatest(coalesce(p_limit, 10), 1), 200)
  ),
  followed as (
    select d.id as viewer_id, f.following_id as account_id
    from due d
    join public.account_follows f on f.follower_id = d.id and f.status = 'accepted'
    where private.sees(d.id, f.following_id)
      and not exists (
        select 1 from public.account_mutes m
        where m.muter_id = d.id and m.muted_id = f.following_id
      )
  ),
  seen as (
    select fo.viewer_id, 'movie' as kind, w.tmdb_id, w.title,
           extract(year from w.release_date)::integer as year,
           fo.account_id, w.last_watched_at as at
    from followed fo
    join public.account_watched w on w.account_id = fo.account_id
    where w.last_watched_at > now() - interval '7 days'
    union all
    select fo.viewer_id, 'series', x.tmdb_id, x.title,
           extract(year from x.first_air_date)::integer,
           fo.account_id, x.last_watched_at
    from followed fo
    join public.account_series x on x.account_id = fo.account_id
    where x.last_watched_at > now() - interval '7 days'
  ),
  titles as (
    select s.viewer_id, s.kind, s.tmdb_id, min(s.title) as title, min(s.year) as year,
           count(distinct s.account_id) as people, max(s.at) as at,
           (array_agg(coalesce(nullif(btrim(a.display_name), ''), a.username, 'Someone') order by s.at desc))[1:3] as names,
           row_number() over (
             partition by s.viewer_id
             order by count(distinct s.account_id) desc, max(s.at) desc
           ) as rank
    from seen s
    join public.accounts a on a.id = s.account_id
    group by s.viewer_id, s.kind, s.tmdb_id
  )
  select d.id, d.email, d.name,
    jsonb_build_object(
      'titles', coalesce((
        select jsonb_agg(jsonb_build_object(
          'kind', t.kind,
          'tmdbId', t.tmdb_id,
          'title', t.title,
          'year', t.year,
          'people', t.people,
          'names', to_jsonb(t.names)
        ) order by t.rank)
        from titles t
        where t.viewer_id = d.id and t.rank <= 10
      ), '[]'::jsonb),
      'unread', (
        select count(*) from public.notifications n
        where n.user_id = d.id and not n.read
      )
    )
  from due d;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.weekly_digests(integer) FROM PUBLIC, anon, authenticated;

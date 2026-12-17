-- Activity written during an import carries the date the film was logged on
-- Letterboxd, so imported history lands where it happened instead of flooding
-- followers' feeds as if it were all done today.
CREATE OR REPLACE FUNCTION private.record_activity(p_account_id uuid, p_type text, p_dedupe_key text, p_tmdb_id integer, p_list_id uuid, p_target_account_id uuid, p_payload jsonb, p_review_id uuid DEFAULT NULL::uuid) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  insert into public.account_activity
    (account_id, type, dedupe_key, tmdb_id, list_id, review_id, target_account_id, payload, created_at)
  values (
    p_account_id, p_type, p_dedupe_key, p_tmdb_id,
    p_list_id, p_review_id, p_target_account_id, coalesce(p_payload, '{}'::jsonb),
    coalesce(nullif(current_setting('app.activity_at', true), '')::timestamptz, clock_timestamp())
  )
  on conflict (account_id, dedupe_key) do update set
    type              = excluded.type,
    tmdb_id           = excluded.tmdb_id,
    list_id           = excluded.list_id,
    review_id         = excluded.review_id,
    target_account_id = excluded.target_account_id,
    payload           = excluded.payload,
    created_at        = excluded.created_at;
$$;
--> statement-breakpoint
-- Imports films matched to TMDB for the signed-in account. Everything already
-- in Guffin wins: a film keeps its review, and diary entries are only added
-- after the latest one already logged, so running an import twice adds nothing.
CREATE FUNCTION public.import_letterboxd(p_films jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_account uuid := private.viewer_id();
  v_film record;
  v_entry record;
  v_latest date;
  v_first date;
  v_at timestamptz;
  v_watched boolean;
  v_added boolean;
  v_counts jsonb := jsonb_build_object('diary', 0, 'liked', 0, 'reviews', 0, 'watched', 0, 'watchlist', 0);
begin
  if v_account is null or not exists (
    select 1 from public.accounts a where a.id = v_account and a.is_active
  ) then
    raise exception 'Sign in to import' using errcode = '42501';
  end if;

  if jsonb_typeof(p_films) <> 'array' or jsonb_array_length(p_films) > 100 then
    raise exception 'Too many films at once' using errcode = '22023';
  end if;

  for v_film in
    select * from jsonb_to_recordset(p_films) as f(
      tmdb_id integer, title text, poster_path text, backdrop_path text,
      release_date date, payload jsonb, logged_on date, diary jsonb,
      watched boolean, liked boolean, watchlist boolean,
      rating numeric, review text, reviewed_on date
    )
  loop
    continue when v_film.tmdb_id is null or v_film.tmdb_id <= 0
      or coalesce(btrim(v_film.title), '') = '';

    v_watched := coalesce(v_film.watched, false)
      or coalesce(v_film.liked, false)
      or v_film.rating is not null
      or coalesce(btrim(v_film.review), '') <> ''
      or coalesce(jsonb_array_length(v_film.diary), 0) > 0;

    select max(d.watched_on) into v_latest
    from public.account_diary d
    where d.account_id = v_account and d.tmdb_id = v_film.tmdb_id;

    select min(e.watched_on) into v_first
    from jsonb_to_recordset(coalesce(v_film.diary, '[]'::jsonb)) as e(watched_on date, rewatch boolean)
    where e.watched_on <= current_date;

    for v_entry in
      select e.watched_on, coalesce(e.rewatch, false) as rewatch
      from jsonb_to_recordset(coalesce(v_film.diary, '[]'::jsonb)) as e(watched_on date, rewatch boolean)
      where e.watched_on is not null
        and e.watched_on <= current_date
        and (v_film.release_date is null or e.watched_on >= v_film.release_date)
        and (v_latest is null or e.watched_on > v_latest)
      order by e.watched_on
    loop
      v_at := v_entry.watched_on + time '12:00';
      perform set_config('app.activity_at', v_at::text, true);
      insert into public.account_diary (
        account_id, tmdb_id, title, poster_path, backdrop_path, release_date,
        watched_on, watched_at, is_rewatch
      ) values (
        v_account, v_film.tmdb_id, v_film.title, v_film.poster_path, v_film.backdrop_path,
        v_film.release_date, v_entry.watched_on, v_at, v_entry.rewatch
      );
      v_counts := jsonb_set(v_counts, '{diary}', to_jsonb((v_counts->>'diary')::int + 1));
    end loop;

    v_at := coalesce(least(v_first, v_film.logged_on), v_first, v_film.logged_on, current_date) + time '12:00';
    perform set_config('app.activity_at', v_at::text, true);

    if v_watched then
      insert into public.account_watched as w (
        account_id, tmdb_id, title, poster_path, backdrop_path, release_date,
        payload, first_watched_at, last_watched_at
      ) values (
        v_account, v_film.tmdb_id, v_film.title, v_film.poster_path, v_film.backdrop_path,
        v_film.release_date, coalesce(v_film.payload, '{}'::jsonb), v_at, v_at
      )
      on conflict (account_id, tmdb_id) do update set
        first_watched_at = least(w.first_watched_at, excluded.first_watched_at),
        payload = case when w.payload = '{}'::jsonb then excluded.payload else w.payload end
      returning (xmax = 0) into v_added;
      if v_added then
        v_counts := jsonb_set(v_counts, '{watched}', to_jsonb((v_counts->>'watched')::int + 1));
      end if;
    end if;

    if coalesce(v_film.liked, false) then
      insert into public.account_likes (
        account_id, tmdb_id, title, poster_path, backdrop_path, release_date, created_at
      ) values (
        v_account, v_film.tmdb_id, v_film.title, v_film.poster_path, v_film.backdrop_path,
        v_film.release_date, v_at
      )
      on conflict (account_id, tmdb_id) do nothing;
      if found then
        v_counts := jsonb_set(v_counts, '{liked}', to_jsonb((v_counts->>'liked')::int + 1));
      end if;
    end if;

    if v_film.rating is not null or coalesce(btrim(v_film.review), '') <> '' then
      v_at := coalesce(v_film.reviewed_on, v_at::date) + time '12:00';
      perform set_config('app.activity_at', v_at::text, true);
      insert into public.reviews (
        account_id, tmdb_id, title, poster_path, backdrop_path, release_date,
        content, rating, created_at, updated_at
      ) values (
        v_account, v_film.tmdb_id, v_film.title, v_film.poster_path, v_film.backdrop_path,
        v_film.release_date, coalesce(btrim(v_film.review), ''), v_film.rating, v_at, v_at
      )
      on conflict (account_id, tmdb_id) where tmdb_id is not null do nothing;
      if found then
        v_counts := jsonb_set(v_counts, '{reviews}', to_jsonb((v_counts->>'reviews')::int + 1));
      end if;
    end if;

    if coalesce(v_film.watchlist, false) and not v_watched and not exists (
      select 1 from public.account_watched w
      where w.account_id = v_account and w.tmdb_id = v_film.tmdb_id
    ) then
      v_at := coalesce(v_film.logged_on, current_date) + time '12:00';
      perform set_config('app.activity_at', v_at::text, true);
      insert into public.account_watchlist (
        account_id, tmdb_id, title, poster_path, backdrop_path, release_date, payload, created_at
      ) values (
        v_account, v_film.tmdb_id, v_film.title, v_film.poster_path, v_film.backdrop_path,
        v_film.release_date, coalesce(v_film.payload, '{}'::jsonb), v_at
      )
      on conflict (account_id, tmdb_id) do nothing;
      if found then
        v_counts := jsonb_set(v_counts, '{watchlist}', to_jsonb((v_counts->>'watchlist')::int + 1));
      end if;
    end if;
  end loop;

  perform set_config('app.activity_at', '', true);
  return v_counts;
end;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.import_letterboxd(jsonb) FROM PUBLIC, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.import_letterboxd(jsonb) TO authenticated;

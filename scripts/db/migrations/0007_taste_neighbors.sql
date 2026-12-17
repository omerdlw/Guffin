-- Taste neighbours: for every member, the members whose library overlaps theirs
-- the most. Rebuilt on a schedule (refresh_taste_neighbors), read by the home
-- feed to suggest people to follow and films or series that people with a
-- similar taste loved. Movies and series share TMDB ids, so every title is keyed
-- by (kind, tmdb_id) and folded into one number: tmdb_id * 2 + is_series.
CREATE TABLE IF NOT EXISTS public.taste_neighbors (
  account_id uuid NOT NULL,
  neighbor_id uuid NOT NULL,
  score real NOT NULL,
  shared integer NOT NULL,
  CONSTRAINT taste_neighbors_pkey PRIMARY KEY (account_id, neighbor_id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS taste_neighbors_neighbor_idx ON public.taste_neighbors (neighbor_id);
--> statement-breakpoint
-- When each member's neighbours were last rebuilt, so a refresh can take the
-- stalest members first.
CREATE TABLE IF NOT EXISTS public.taste_built (
  account_id uuid PRIMARY KEY,
  built_at timestamp with time zone NOT NULL DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE public.taste_neighbors ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE public.taste_built ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE public.taste_neighbors, public.taste_built FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
-- What one member thinks of one title, as a signed weight: seen 1, loved +1,
-- rated 4 or more +1, rated 2 or less -1, only wanted 0.5. Series count once any
-- episode is logged.
CREATE OR REPLACE FUNCTION private.taste_signals() RETURNS TABLE(account_id uuid, item bigint, weight real)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select s.account_id, s.item, greatest(-1.5, least(3, sum(s.w)))::real
  from (
    select w.account_id, w.tmdb_id::bigint * 2 as item, 1.0 as w from public.account_watched w
    union all
    select l.account_id, l.tmdb_id::bigint * 2, 1.0 from public.account_likes l
    union all
    select r.account_id, r.tmdb_id::bigint * 2,
           case when r.rating >= 4 then 1.0 when r.rating <= 2 then -1.0 else 0 end
    from public.reviews r where r.tmdb_id is not null and r.rating is not null
    union all
    select q.account_id, q.tmdb_id::bigint * 2, 0.5 from public.account_watchlist q
    union all
    select s.account_id, s.tmdb_id::bigint * 2 + 1, 1.0
    from public.account_series s where s.watched_count > 0
    union all
    select l.account_id, l.tmdb_id::bigint * 2 + 1, 1.0 from public.account_series_likes l
    union all
    select r.account_id, r.tmdb_id::bigint * 2 + 1,
           case when r.rating >= 4 then 1.0 when r.rating <= 2 then -1.0 else 0 end
    from public.account_series_reviews r where r.rating is not null
    union all
    select q.account_id, q.tmdb_id::bigint * 2 + 1, 0.5 from public.account_series_watchlist q
  ) s
  group by s.account_id, s.item;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.taste_signals() FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
-- Cosine similarity over rarity-weighted libraries (a shared obscure title says
-- more than a shared blockbuster), shrunk for small overlaps. Rebuilds the
-- neighbours of the p_batch stalest members per call, so the cost of one call
-- stays flat as the community grows. p_item_cap bounds the pairs one very
-- popular title can create. Returns the members rebuilt.
CREATE OR REPLACE FUNCTION public.refresh_taste_neighbors(p_batch integer DEFAULT 300, p_k integer DEFAULT 24, p_item_cap integer DEFAULT 400) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    SET statement_timeout TO 0
    AS $$
declare
  rebuilt integer;
begin
  create temp table t_sig on commit drop as
    select s.account_id, s.item, s.weight
    from private.taste_signals() s
    join public.accounts a on a.id = s.account_id and a.is_active
    where s.weight <> 0;

  create temp table t_idf on commit drop as
    select item, ln(1 + (select count(distinct account_id) from t_sig)::float8 / count(*)) as idf
    from t_sig
    group by item
    having count(*) >= 2;

  create temp table t_vec on commit drop as
    select x.account_id, x.item, x.weight * i.idf as v
    from (
      select s.*, row_number() over (partition by s.item order by abs(s.weight) desc, s.account_id) as rn
      from t_sig s
    ) x
    join t_idf i using (item)
    where x.rn <= p_item_cap;

  create index on t_vec (item);

  create temp table t_norm on commit drop as
    select account_id, sqrt(sum(v * v)) as n from t_vec group by account_id;

  create temp table t_batch on commit drop as
    select n.account_id
    from t_norm n
    left join public.taste_built b on b.account_id = n.account_id
    order by b.built_at nulls first, n.account_id
    limit p_batch;

  create temp table t_pair on commit drop as
    select a.account_id, b.account_id as neighbor_id,
           sum(a.v * b.v) as dot, count(*) filter (where a.v > 0 and b.v > 0) as shared
    from t_vec a
    join t_batch on t_batch.account_id = a.account_id
    join t_vec b on b.item = a.item and b.account_id <> a.account_id
    group by a.account_id, b.account_id
    having count(*) filter (where a.v > 0 and b.v > 0) >= 3;

  create temp table t_ranked on commit drop as
    select p.account_id, p.neighbor_id,
           (p.dot / (na.n * nb.n) * p.shared::float8 / (p.shared + 8))::real as score,
           p.shared::integer as shared,
           row_number() over (
             partition by p.account_id
             order by p.dot / (na.n * nb.n) * p.shared::float8 / (p.shared + 8) desc, p.neighbor_id
           ) as rn
    from t_pair p
    join t_norm na on na.account_id = p.account_id
    join t_norm nb on nb.account_id = p.neighbor_id
    where p.dot > 0;

  delete from public.taste_neighbors where account_id in (select account_id from t_batch);
  insert into public.taste_neighbors (account_id, neighbor_id, score, shared)
    select account_id, neighbor_id, score, shared from t_ranked where rn <= p_k;
  insert into public.taste_built (account_id, built_at)
    select account_id, now() from t_batch
  on conflict (account_id) do update set built_at = excluded.built_at;
  get diagnostics rebuilt = row_count;
  return rebuilt;
end;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.refresh_taste_neighbors(integer, integer, integer) FROM PUBLIC, anon, authenticated;

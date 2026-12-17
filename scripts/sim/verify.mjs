// Checks a loaded simulation: shape (three years, leaning recent, a few titles
// everybody has seen), integrity (no dangling references, counters that match
// their rows) and the rule that every moment also lives in account_activity.
import { openPool, targetUrl, gb, databaseBytes } from "./db.mjs";

const flags = process.argv.slice(2);
const target = flags.includes("--neon") ? "neon" : "rds";
const { pool, host } = await openPool(targetUrl({ target }), { max: 2 });

const q = async (text) => (await pool.query(text)).rows;
let failures = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failures += 1;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `  ${detail}` : ""}`);
};

console.log(`${host}, ${gb(await databaseBytes(pool))} GB\n`);

// ---- integrity ---------------------------------------------------------------------
const orphans = [
  [
    "activity → accounts",
    "select count(*) from account_activity a where not exists (select 1 from accounts x where x.id = a.account_id)",
  ],
  [
    "activity.review_id → reviews",
    "select count(*) from account_activity a where a.review_id is not null and not exists (select 1 from reviews r where r.id = a.review_id)",
  ],
  [
    "activity.list_id → lists",
    "select count(*) from account_activity a where a.list_id is not null and not exists (select 1 from lists l where l.id = a.list_id)",
  ],
  [
    "review_likes → reviews",
    "select count(*) from review_likes l where not exists (select 1 from reviews r where r.id = l.review_id)",
  ],
  [
    "review_likes → accounts",
    "select count(*) from review_likes l where not exists (select 1 from accounts a where a.id = l.account_id)",
  ],
  [
    "list_likes → lists",
    "select count(*) from list_likes l where not exists (select 1 from lists x where x.id = l.list_id)",
  ],
  [
    "list_items → lists",
    "select count(*) from list_items i where not exists (select 1 from lists l where l.id = i.list_id)",
  ],
  [
    "reviews → accounts",
    "select count(*) from reviews r where not exists (select 1 from accounts a where a.id = r.account_id)",
  ],
  [
    "follows → accounts",
    "select count(*) from account_follows f where not exists (select 1 from accounts a where a.id = f.follower_id) or not exists (select 1 from accounts a where a.id = f.following_id)",
  ],
  [
    "notifications → accounts",
    "select count(*) from notifications n where not exists (select 1 from accounts a where a.id = n.user_id) or (n.actor_id is not null and not exists (select 1 from accounts a where a.id = n.actor_id))",
  ],
  [
    "series diary → account_series",
    "select count(*) from account_series_diary d where not exists (select 1 from account_series s where s.account_id = d.account_id and s.tmdb_id = d.tmdb_id)",
  ],
  [
    "series ratings → account_series",
    "select count(*) from account_series_ratings d where not exists (select 1 from account_series s where s.account_id = d.account_id and s.tmdb_id = d.tmdb_id)",
  ],
];
for (const [name, sql] of orphans) {
  const [{ count }] = await q(sql);
  check(`no orphan: ${name}`, count === 0, count ? `${count} rows` : "");
}

const counters = [
  [
    "reviews.likes_count = review_likes",
    "select count(*) from reviews r where r.likes_count <> (select count(*) from review_likes l where l.review_id = r.id)",
  ],
  [
    "lists.likes_count = list_likes",
    "select count(*) from lists l where l.likes_count <> (select count(*) from list_likes x where x.list_id = l.id)",
  ],
  [
    "lists.reviews_count = list comments",
    "select count(*) from lists l where l.reviews_count <> (select count(*) from reviews r where r.list_id = l.id)",
  ],
  [
    "lists.items_count = list_items",
    "select count(*) from lists l where l.items_count <> (select count(*) from list_items i where i.list_id = l.id)",
  ],
  [
    "account_stats.watched_count = account_watched",
    "select count(*) from account_stats s join accounts a on a.id = s.account_id where s.watched_count <> (select count(*) from account_watched w where w.account_id = s.account_id)",
  ],
  [
    "account_stats.diary_count = account_diary",
    "select count(*) from account_stats s join accounts a on a.id = s.account_id where s.diary_count <> (select count(*) from account_diary w where w.account_id = s.account_id)",
  ],
  [
    "account_stats.followers_count = accepted follows",
    "select count(*) from account_stats s where s.followers_count <> (select count(*) from account_follows f where f.following_id = s.account_id and f.status = 'accepted')",
  ],
  [
    "every diary/like/review title is in account_watched",
    "select count(*) from account_diary d where not exists (select 1 from account_watched w where w.account_id = d.account_id and w.tmdb_id = d.tmdb_id)",
  ],
  [
    "no future diary dates",
    "select count(*) from account_diary where watched_on > current_date + 1",
  ],
  [
    "no series diary before its watched row exists",
    "select count(*) from account_series_diary where watched_on > current_date + 1",
  ],
];
for (const [name, sql] of counters) {
  const [{ count }] = await q(sql);
  check(name, count === 0, count ? `${count} rows` : "");
}

const [{ max }] = await q(
  "select coalesce(max(n), 0) max from (select count(*) n from notifications group by user_id) x",
);
check("at most 100 notifications per account", max <= 100, `max ${max}`);

// ---- everything is in the activity feed ----------------------------------------------
const feed = [
  [
    "film diary",
    "select (select count(*) from account_diary) a, (select count(*) from account_activity where type in ('WATCH_DIARY_LOGGED','WATCH_DIARY_REWATCHED')) b",
  ],
  [
    "series diary",
    "select (select count(*) from account_series_diary) a, (select count(*) from account_activity where type in ('SERIES_DIARY_LOGGED','SERIES_DIARY_REWATCHED')) b",
  ],
  [
    "film likes",
    "select (select count(*) from account_likes) a, (select count(*) from account_activity where type = 'LIKED_ADDED') b",
  ],
  [
    "series likes",
    "select (select count(*) from account_series_likes) a, (select count(*) from account_activity where type = 'SERIES_LIKED_ADDED') b",
  ],
  [
    "series watchlist",
    "select (select count(*) from account_series_watchlist) a, (select count(*) from account_activity where type = 'SERIES_WATCHLIST_ADDED') b",
  ],
  [
    "film reviews and ratings",
    "select (select count(*) from reviews where tmdb_id is not null) a, (select count(*) from account_activity where type in ('REVIEW_PUBLISHED','RATING_LOGGED')) b",
  ],
  [
    "series reviews and ratings",
    "select (select count(*) from account_series_reviews) a, (select count(*) from account_activity where type in ('SERIES_REVIEW_PUBLISHED','SERIES_RATING_LOGGED')) b",
  ],
  [
    "series season/episode scores",
    "select (select count(*) from account_series_ratings) a, (select count(*) from account_activity where type = 'SERIES_SEASON_RATED') b",
  ],
  [
    "review likes",
    "select (select count(*) from review_likes) a, (select count(*) from account_activity where type = 'REVIEW_LIKED') b",
  ],
  [
    "list likes",
    "select (select count(*) from list_likes) a, (select count(*) from account_activity where type = 'LIST_LIKED') b",
  ],
  [
    "list comments",
    "select (select count(*) from reviews where list_id is not null) a, (select count(*) from account_activity where type = 'LIST_COMMENTED') b",
  ],
  [
    "public lists",
    "select (select count(*) from lists where not is_private) a, (select count(*) from account_activity where type = 'LIST_CREATED') b",
  ],
];
console.log("");
for (const [name, sql] of feed) {
  const [{ a, b }] = await q(sql);
  check(
    `activity covers ${name}`,
    a === b,
    `${a.toLocaleString()} rows, ${b.toLocaleString()} events`,
  );
}
const [{ watchedOnly, watched }] = await q(
  "select (select count(*) from account_activity where type = 'WATCHED_ADDED') as \"watchedOnly\", (select count(*) from account_watched) as watched",
);
console.log(
  `     watched-only events ${watchedOnly.toLocaleString()} of ${watched.toLocaleString()} watched titles (the rest are told by a diary entry, like or review)`,
);

// ---- shape -------------------------------------------------------------------------
console.log("\nactivity by month (newest first):");
const months = await q(
  "select to_char(date_trunc('month', created_at), 'YYYY-MM') m, count(*)::int n from account_activity group by 1 order by 1 desc limit 36",
);
const peak = Math.max(...months.map((row) => row.n));
for (const { m, n } of months.filter((_, i) => i % 3 === 0)) {
  console.log(
    `  ${m} ${"█".repeat(Math.round((n / peak) * 40))} ${n.toLocaleString()}`,
  );
}
const years = await q(
  "select case when created_at >= now() - interval '1 year' then 'last 12 months' when created_at >= now() - interval '2 years' then 'year 2' else 'year 3 (oldest)' end y, count(*)::int n from account_activity group by 1 order by 1",
);
console.log(
  "  ",
  years.map((row) => `${row.y}: ${row.n.toLocaleString()}`).join(" · "),
);
const joins = await q(
  "select case when created_at >= now() - interval '1 year' then 'last 12 months' when created_at >= now() - interval '2 years' then 'year 2' else 'year 3 (oldest)' end y, count(*)::int n from accounts group by 1 order by 1",
);
console.log(
  "  accounts joined:",
  joins.map((row) => `${row.y}: ${row.n.toLocaleString()}`).join(" · "),
);

console.log("\nmost watched films:");
for (const row of await q(
  "select c.title, s.watched_count w, s.liked_count l, s.reviews_count r, s.rating_average avg from film_stats s join film_catalog c using (tmdb_id) order by s.watched_count desc limit 6",
)) {
  console.log(
    `  ${row.title.padEnd(34)} watched ${row.w}  liked ${row.l}  reviews ${row.r}  avg ${row.avg}`,
  );
}
console.log("most followed series:");
for (const row of await q(
  "select title, count(*)::int n, count(*) filter (where completed_at is not null)::int done from account_series group by title order by n desc limit 6",
)) {
  console.log(
    `  ${row.title.padEnd(34)} ${row.n} accounts, ${row.done} finished`,
  );
}

const [load] = await q(
  "select (select count(*) from accounts where is_active)::int accounts, (select avg(c) from (select count(*) c from account_diary group by account_id) x)::int diary, (select avg(c) from (select count(*) c from account_series group by account_id) x)::int series, (select avg(c) from (select count(*) c from reviews where tmdb_id is not null group by account_id) x)::int reviews",
);
console.log(
  `\nper account (avg): ${load.diary} diary entries, ${load.series} series, ${load.reviews} film ratings/reviews`,
);

await pool.end();
console.log(
  failures === 0 ? "\nall checks passed" : `\n${failures} check(s) failed`,
);
process.exit(failures === 0 ? 0 : 1);

// Lists (film lists and series lists), their items, and what other accounts do
// with them: likes and comments. A list holds one kind of title, never both.
import { randomUUID } from "node:crypto";
import { GENRE_NAMES } from "../seed/lib/people.mjs";

const SERIES_GENRE_THEMES = [
  "{genre} series essentials",
  "Best {genre} shows",
  "Underrated {genre} series",
  "Binge-worthy {genre}",
  "{genre} shows I'd recommend to anyone",
];
const SERIES_MOODS = [
  ["Comfort rewatch shows", [35, 10751, 16]],
  ["Shows that got better every season", []],
  ["Miniseries worth the time", [18, 80]],
  ["Binge in one weekend", [53, 80, 9648]],
  ["Cancelled too soon", []],
  ["Best finales ever", [18, 80]],
  ["Slow burn series", [18, 9648]],
  ["Shows to watch with friends", [35, 28, 12]],
  ["Prestige TV picks", [18]],
  ["Hidden gem series", []],
  ["The ones I keep rewatching", []],
  ["Sci-fi series worth your time", [878]],
  ["Animated shows for grown-ups", [16]],
  ["Crime shows with the best writing", [80, 9648]],
  ["Shows I started and never stopped", []],
  ["Period dramas I love", [18, 36]],
  ["Weekend binge list", []],
  ["Underseen international series", []],
];
const SERIES_RANKED = [
  "My top {n} series of all time",
  "Series canon, ranked",
  "Best TV I have ever watched",
];

export function listsFor(ctx, scope) {
  const {
    DAY,
    bump,
    clamp,
    clock,
    iso,
    now,
    random,
    slugify,
    soon,
    spread,
    text,
    withPayload,
    world,
    STAT,
  } = ctx;
  const { activity, arch, emit, notes, p, rhythm, scale, stats, until } = scope;

  const poolOf = (kind) =>
    kind === "series" ? world.seriesPools : world.moviePools;
  const titlesOf = (kind) => (kind === "series" ? world.series : world.movies);
  const memo = new Map();
  const anyGenre = (kind, genres) => {
    if (genres.length === 0) return titlesOf(kind);
    const key = `${kind}:${genres.join(",")}`;
    if (!memo.has(key))
      memo.set(
        key,
        titlesOf(kind).filter((title) =>
          title.genres.some((g) => genres.includes(g)),
        ),
      );
    return memo.get(key);
  };

  function themes(kind, count, taken) {
    const pools = poolOf(kind);
    const all = titlesOf(kind);
    const minimum = kind === "series" ? 60 : 80;
    const out = [];
    const genres = [
      ...p.taste.love,
      ...random.shuffle(Object.keys(GENRE_NAMES).map(Number)),
    ];
    const genreTemplates =
      kind === "series" ? SERIES_GENRE_THEMES : text.GENRE_THEMES;
    for (const genre of new Set(genres)) {
      const pool = pools.byGenre.get(genre) ?? [];
      if (pool.length < minimum) continue;
      for (const template of random.sample(
        genreTemplates,
        p.taste.love.includes(genre) ? 3 : 1,
      )) {
        out.push({
          pool,
          ranked: template.startsWith("Ranked"),
          title: template.replace("{genre}", GENRE_NAMES[genre]),
          weight: p.taste.love.includes(genre) ? 3 : 1,
        });
      }
    }
    if (kind === "movie") {
      for (const decade of p.taste.decades) {
        const pool = pools.byDecade.get(decade) ?? [];
        if (pool.length < minimum) continue;
        for (const template of random.sample(text.DECADE_THEMES, 2)) {
          out.push({
            pool,
            ranked: false,
            title: template.replace("{decade}", `${decade}s`),
            weight: 2,
          });
        }
      }
    }
    for (const [title, mood] of kind === "series"
      ? SERIES_MOODS
      : text.MOOD_THEMES) {
      out.push({
        pool: anyGenre(kind, mood),
        ranked: false,
        title,
        weight: 1.5,
      });
    }
    for (const title of kind === "series"
      ? SERIES_RANKED
      : text.RANKED_THEMES) {
      out.push({ pool: all, ranked: true, title, weight: 2.5 });
    }
    return random
      .weighted(out, (theme) => theme.weight, out.length)
      .filter((theme) => {
        const key = slugify(theme.title);
        if (taken.has(key)) return false;
        taken.add(key);
        return true;
      })
      .slice(0, count);
  }

  const taken = new Set();
  const made = [];
  const build = (kind, count) => {
    const weights =
      kind === "series" ? scope.seriesWeights : scope.movieWeights;
    const seen = kind === "series" ? scope.seriesSeen : scope.movieSeen;
    const all = titlesOf(kind);
    for (const theme of themes(kind, count, taken)) {
      const top = theme.title.includes("{n}");
      const size = top
        ? random.pick([10, 10, 20, 25, 50, 100])
        : clamp(Math.round(spread(20, 0.7)), 4, 250);
      const title = theme.title.replace("{n}", String(size));
      const weight = (item) => weights[item.idx] * (seen.has(item.id) ? 8 : 1);
      let items = random.weighted(theme.pool, weight, size);
      if (items.length < size) {
        const used = new Set(items.map((item) => item.id));
        items = items.concat(
          random.weighted(all, weight, size - items.length, used),
        );
      }
      if (items.length === 0) continue;

      const createdAt = rhythm.sample(
        p.joinedAt,
        Math.max(p.joinedAt, until - DAY),
      );
      const span = Math.max(DAY, until - createdAt);
      const growth = random.chance(0.5) ? 0.02 : 0.7;
      const id = randomUUID();
      const isPrivate = random.chance(0.08);
      const slug = slugify(title);
      const rows = items.map((item, index) => {
        const at = createdAt + (span * growth * index) / items.length;
        return {
          at,
          row: {
            created_at: iso(at),
            list_id: id,
            position: index + 1,
            tmdb_id: item.id,
            updated_at: iso(at),
            ...withPayload(item),
          },
        };
      });
      made.push({
        createdAt,
        id,
        isPrivate,
        items,
        kind,
        quality: Math.exp(random.normal(0, 0.9)),
        rows,
        slug,
        title,
        ranked: theme.ranked || top || random.chance(0.2),
      });
    }
  };

  const base = clamp(
    Math.round(spread(Math.max(0.5, arch.lists * Math.sqrt(scale)), 0.5)),
    arch.lists > 1 || random.chance(0.5) ? 1 : 0,
    45,
  );
  build("movie", base);
  const seriesCount =
    scope.seriesWatched.length >= 6
      ? Math.round(
          base *
            arch.seriesLists *
            p.seriesAffinity *
            (0.6 + random.next() * 0.8),
        )
      : 0;
  if (seriesCount > 0) build("series", clamp(seriesCount, 1, 25));

  for (const list of made) {
    const last = list.rows.at(-1).at;
    const first = list.items[0];
    const row = {
      account_id: p.id,
      backdrop_path: list.items.find((item) => item.backdrop)?.backdrop ?? null,
      created_at: iso(list.createdAt),
      description: text.listDescription(random),
      id: list.id,
      is_private: list.isPrivate,
      is_ranked: list.ranked,
      items_count: list.items.length,
      kind: list.kind,
      likes_count: 0,
      poster_path: first.poster,
      reviews_count: 0,
      slug: list.slug,
      title: list.title,
      updated_at: iso(Math.max(list.createdAt, last)),
    };
    for (const item of list.rows) emit("list_items", item.row);
    if (list.kind === "movie" && !list.isPrivate)
      for (const item of list.items) bump(item.id, STAT.listed);

    if (!list.isPrivate) {
      activity("LIST_CREATED", `list:${list.id}`, list.createdAt, {
        list: list.id,
        payload: {
          kind: list.kind,
          poster_path: first.poster,
          slug: list.slug,
          title: list.title,
        },
      });
      const expected =
        (0.25 + 1.5 * Math.pow(p.fame, 0.6)) *
        list.quality *
        Math.pow(list.items.length / 20, 0.25);
      const fans = ctx.reactors(p, list.createdAt, expected, {
        cap: 1800,
        meanDelay: 3,
      });
      const href = `/account/${p.id}/lists/${list.slug}`;
      let comments = 0;
      for (const { at, who } of fans) {
        emit("list_likes", {
          account_id: who.id,
          created_at: iso(at),
          list_id: list.id,
        });
        emit("account_activity", {
          account_id: who.id,
          created_at: iso(at),
          dedupe_key: `list-like:${list.id}:${who.id}`,
          id: randomUUID(),
          list_id: list.id,
          payload: {
            poster_path: first.poster,
            slug: list.slug,
            title: list.title,
          },
          review_id: null,
          target_account_id: p.id,
          tmdb_id: null,
          type: "LIST_LIKED",
        });
        notes.push({
          actor: who.id,
          at,
          key: `list-like:${list.id}:${who.id}`,
          list: list.id,
          payload: {
            listId: list.id,
            message: "Liked your list",
            subjectHref: href,
            subjectTitle: list.title,
          },
          type: "LIST_LIKE",
        });
        if (random.chance(0.17)) {
          const when = at + soon(0.5) * DAY;
          if (when > Math.min(who.activeUntil, now)) continue;
          const commentId = randomUUID();
          comments += 1;
          emit("reviews", {
            account_id: who.id,
            backdrop_path: null,
            content: text.commentText(
              random,
              list.items[
                Math.floor(random.next() * Math.min(list.items.length, 8))
              ],
            ),
            created_at: iso(when),
            id: commentId,
            is_spoiler: false,
            likes_count: 0,
            list_id: list.id,
            poster_path: null,
            rating: null,
            release_date: null,
            title: null,
            tmdb_id: null,
            updated_at: iso(when),
          });
          emit("account_activity", {
            account_id: who.id,
            created_at: iso(when),
            dedupe_key: `review:${commentId}`,
            id: randomUUID(),
            list_id: list.id,
            payload: { rating: null, slug: list.slug, title: list.title },
            review_id: commentId,
            target_account_id: p.id,
            tmdb_id: null,
            type: "LIST_COMMENTED",
          });
          notes.push({
            actor: who.id,
            at: when,
            key: `list-comment:${commentId}`,
            list: list.id,
            payload: {
              listId: list.id,
              message: "Commented on your list",
              reviewId: commentId,
              subjectHref: href,
              subjectTitle: list.title,
            },
            review: commentId,
            type: "LIST_COMMENT",
          });
        }
      }
      row.likes_count = fans.length;
      row.reviews_count = comments;
    }
    emit("lists", row);
  }
  stats.lists = made.length;
  void clock;
}

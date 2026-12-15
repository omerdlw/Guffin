// One account's whole library, generated in a single pass: films, series,
// reviews, lists, favourites, watchlists, the reactions other accounts leave on
// its reviews and lists, its notifications, and an activity row for every one of
// those moments. The database triggers that normally derive all this are off
// during a bulk load, so this file is also where their rules live (watched rows
// implied by diary/likes/reviews, activity dedupe keys and payloads, counters).
import { randomUUID } from "node:crypto";
import { GENRE_NAMES, filmWeight } from "../seed/lib/people.mjs";
import * as text from "../seed/lib/text.mjs";
import { scaleFor } from "./people.mjs";
import { DAY, createRhythm } from "./time.mjs";
import { listsFor } from "./lists.mjs";
import { seriesLibrary } from "./series.mjs";

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function createEngine({
  random,
  clock,
  world,
  people,
  follows,
  volume = 1,
  social = 1,
}) {
  const now = clock.now;
  const iso = (time) => new Date(Math.min(time, now)).toISOString();
  const day = (time) => iso(time).slice(0, 10);
  const spread = (median, sigma) => median * Math.exp(random.normal(0, sigma));
  const soon = (mean) => -Math.log(1 - random.next()) * mean;
  const later = (from, gap, until) =>
    from + gap <= until
      ? from + gap
      : from + random.next() * Math.max(0, until - from);

  const filmStats = new Map();
  const bump = (id, slot, by = 1) => {
    let row = filmStats.get(id);
    if (!row) filmStats.set(id, (row = new Int32Array(15)));
    row[slot] += by;
  };
  const STAT = {
    listed: 2,
    liked: 1,
    ratings: 5,
    reviews: 4,
    watched: 0,
    watchlist: 3,
  };

  const snapshot = (film) => ({
    backdrop_path: film.backdrop,
    poster_path: film.poster,
    release_date: film.release,
    title: film.title,
  });
  const withPayload = (film) => ({
    ...snapshot(film),
    payload: {
      genre_ids: film.rawGenres ?? film.genres,
      vote_average: film.voteAverage,
    },
  });

  const slugify = (title) =>
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/ı/g, "i")
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 60)
      .replace(/^-+|-+$/g, "") || "list";

  const ctx = {
    DAY,
    STAT,
    bump,
    clamp,
    clock,
    day,
    filmStats,
    follows,
    iso,
    later,
    now,
    people,
    random,
    slugify,
    snapshot,
    soon,
    spread,
    text,
    volume,
    social,
    withPayload,
    world,
  };

  function scoreTitle(p, title, base) {
    let score = (title.voteAverage ?? base) / 2 - 0.3 + p.taste.bias;
    for (const genre of title.genres) {
      if (p.taste.love.includes(genre)) score += 0.35;
      if (p.taste.dislike.includes(genre)) score -= 0.5;
    }
    return score;
  }
  ctx.rate = (p, title, base = 6.4) =>
    clamp(
      Math.round((scoreTitle(p, title, base) + random.normal(0, 0.6)) * 2) / 2,
      0.5,
      5,
    );

  /** When an account first sees a title: near release for new ones, anytime for old. */
  ctx.watchMoment = (p, rhythm, title, until) => {
    const release = title.releasedMs;
    const from = Math.max(p.joinedAt, release);
    if (release > p.joinedAt - 45 * DAY) {
      const horizon = release + (2 + soon(35)) * DAY;
      if (horizon <= until) return rhythm.sample(from, horizon);
    }
    return rhythm.sample(from, until);
  };

  // ---- reactions -------------------------------------------------------------------
  const reactivity = people.map(
    (person) => person.archetype.react * Math.sqrt(person.mass) + 0.01,
  );
  let reactTotal = 0;
  const reactCdf = Float64Array.from(
    reactivity,
    (value) => (reactTotal += value),
  );
  const drawStranger = () => {
    const target = random.next() * reactTotal;
    let low = 0;
    let high = reactCdf.length - 1;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (reactCdf[mid] < target) low = mid + 1;
      else high = mid;
    }
    return people[low];
  };

  /** Accounts that react to something an author made at `createdAt`. */
  ctx.reactors = (
    author,
    createdAt,
    expected,
    { cap = 2500, meanDelay = 1.4 } = {},
  ) => {
    const age = (now - createdAt) / DAY;
    const matured = 0.18 + 0.82 * (1 - Math.exp(-age / 40));
    // A bigger community has more people to like the same review.
    const crowd = Math.pow(people.length / 10000, 0.7);
    let count = Math.round(
      expected * social * crowd * matured * Math.exp(random.normal(0, 0.55)),
    );
    count = clamp(count, 0, Math.min(cap, people.length - 1));
    if (count === 0) return [];
    const fans = follows.inbound[author.index].filter(
      (edge) => edge.status === "accepted",
    );
    const chosen = new Map();
    for (
      let tries = 0;
      chosen.size < count && tries < count * 4 + 8;
      tries += 1
    ) {
      let who;
      if (fans.length > 0 && (author.isPrivate || random.chance(0.55))) {
        who = fans[Math.floor(random.next() * fans.length)].from;
      } else if (!author.isPrivate) {
        who = drawStranger();
      } else {
        continue;
      }
      if (who === author || chosen.has(who.index)) continue;
      const from = Math.max(createdAt, who.joinedAt);
      const until = Math.min(who.activeUntil, now);
      const at = from + soon(meanDelay) * DAY;
      if (at > until) continue;
      chosen.set(who.index, { at, who });
    }
    return [...chosen.values()];
  };

  ctx.heat = (title) => 1 + 1.4 * Math.exp(-title.idx / 140);

  // ---- the generator ---------------------------------------------------------------
  function generate(p) {
    const arch = p.archetype;
    const until = Math.min(p.activeUntil, now);
    const rhythm = createRhythm(random, clock, {
      from: p.joinedAt,
      locale: p.locale,
      restlessness: random.next(),
      until,
    });
    const scale = scaleFor(p) * volume;
    const out = {};
    const emit = (table, row) => (out[table] ??= []).push(row);
    const activity = (type, key, at, extra = {}) =>
      emit("account_activity", {
        account_id: p.id,
        created_at: iso(at),
        dedupe_key: key,
        id: randomUUID(),
        list_id: extra.list ?? null,
        payload: extra.payload ?? {},
        review_id: extra.review ?? null,
        target_account_id: extra.target ?? null,
        tmdb_id: extra.tmdb ?? null,
        type,
      });
    const notes = [];
    const stats = {
      diary: 0,
      likes: 0,
      lists: 0,
      reviews: 0,
      watched: 0,
      watchlist: 0,
    };
    const scope = {
      activity,
      arch,
      emit,
      notes,
      out,
      p,
      rhythm,
      scale,
      stats,
      until,
    };

    movieLibrary(scope);
    seriesLibrary(ctx, scope);
    listsFor(ctx, scope);
    notifications(scope);

    const inbound = follows.inbound[p.index].filter(
      (edge) => edge.status === "accepted",
    ).length;
    const outbound = follows.outbound[p.index].filter(
      (edge) => edge.status === "accepted",
    ).length;
    emit("account_stats", {
      account_id: p.id,
      diary_count: stats.diary,
      followers_count: inbound,
      following_count: outbound,
      likes_count: stats.likes,
      lists_count: stats.lists,
      reviews_count: stats.reviews,
      updated_at: iso(until),
      watched_count: stats.watched,
      watchlist_count: stats.watchlist,
    });
    return out;
  }

  // ---- films -----------------------------------------------------------------------
  function movieLibrary(scope) {
    const { activity, arch, emit, notes, p, rhythm, scale, stats, until } =
      scope;
    const { movies, moviesById } = world;

    const weights = new Float64Array(movies.length);
    for (const film of movies) {
      let weight = filmWeight(p.taste, film, film.idx);
      if (film.releasedMs > until - DAY) weight = 0;
      else if (film.releasedMs >= p.joinedAt - 60 * DAY) weight *= 1.8;
      weights[film.idx] = weight;
    }
    scope.movieWeights = weights;

    const wanted = clamp(
      Math.round(spread(arch.movies * scale, arch.sigma)),
      6,
      Math.floor(movies.length * 0.4),
    );
    const watched = random.weighted(
      movies,
      (film) => weights[film.idx],
      wanted,
    );
    const seen = new Set(watched.map((film) => film.id));
    for (const fav of p.favourites) {
      const film = moviesById.get(fav.tmdb_id);
      if (film && !seen.has(film.id) && film.releasedMs < until) {
        seen.add(film.id);
        watched.push(film);
      }
    }
    scope.movieSeen = seen;

    // A fresh account backfills what it has already seen at once; a dated diary
    // entry is something it actually did that day.
    const diaryShare = clamp(
      arch.diary * (0.7 + random.next() * 0.6),
      0.04,
      0.97,
    );
    const entries = [];
    const firstWatch = new Map();
    for (const film of watched) {
      const dated = random.chance(diaryShare);
      let at;
      if (dated) {
        at = ctx.watchMoment(p, rhythm, film, until);
      } else if (film.releasedMs < p.joinedAt - 10 * DAY) {
        at = random.chance(0.35)
          ? rhythm.sample(p.joinedAt, until)
          : later(p.joinedAt, soon(3) * DAY, until);
      } else {
        at = ctx.watchMoment(p, rhythm, film, until);
      }
      firstWatch.set(film.id, at);
      entries.push({ at, dated, film, last: at });
    }

    // Diary rows (a watch date is never earlier than the previous one for a film)
    const logLag = () =>
      random.chance(0.07) ? soon(18) * DAY : soon(0.3) * DAY;
    const diaryRows = [];
    const addDiary = (entry, at, rewatch) => {
      const created = later(at, logLag(), until);
      const id = randomUUID();
      const row = {
        account_id: p.id,
        created_at: iso(created),
        id,
        is_rewatch: rewatch,
        tmdb_id: entry.film.id,
        updated_at: iso(created),
        watched_at: iso(at),
        watched_on: day(at),
        ...snapshot(entry.film),
      };
      diaryRows.push(row);
      entry.last = Math.max(entry.last, at);
      activity(
        rewatch ? "WATCH_DIARY_REWATCHED" : "WATCH_DIARY_LOGGED",
        `diary:${id}`,
        created,
        {
          payload: {
            is_rewatch: rewatch,
            poster_path: entry.film.poster,
            release_date: entry.film.release,
            title: entry.film.title,
            watched_on: row.watched_on,
          },
          tmdb: entry.film.id,
        },
      );
      emit("account_diary", row);
    };
    const dated = entries.filter((entry) => entry.dated);
    for (const entry of dated) addDiary(entry, entry.at, false);
    const rewatches = dated.length
      ? Math.round(dated.length * p.rewatchShare)
      : 0;
    for (let i = 0; i < rewatches; i += 1) {
      const entry = random.pick(dated);
      if (entry.last >= until - DAY) continue;
      addDiary(entry, rhythm.sample(entry.last + DAY, until), true);
    }
    stats.diary = diaryRows.length;

    // Ratings and reviews
    const writeFor = (film, rating, other) =>
      text.reviewText(random, film, rating, p.style, p.voice, other);
    const byGenre = new Map();
    for (const film of watched) {
      const genre = film.genres[0];
      if (!byGenre.has(genre)) byGenre.set(genre, []);
      byGenre.get(genre).push(film.title);
    }
    const otherFor = (film) => {
      const titles = byGenre.get(film.genres[0]);
      if (!titles || titles.length < 2) return null;
      for (let i = 0; i < 3; i += 1) {
        const title = random.pick(titles);
        if (title !== film.title) return title;
      }
      return null;
    };

    const reviews = [];
    const ratingOf = new Map();
    for (const entry of entries) {
      const { film } = entry;
      const boost = entry.dated ? 1.15 : 0.85;
      const rated = random.chance(clamp(p.rateShare * boost, 0, 0.99));
      const writes = random.chance(rated ? p.writeShare : p.writeShare * 0.3);
      if (!rated && !writes) continue;
      const felt = ctx.rate(p, film);
      const rating = rated ? felt : null;
      const body = writes
        ? writeFor(film, felt, otherFor(film))
        : { content: "", spoiler: false };
      const createdAt = later(firstWatch.get(film.id), soon(0.6) * DAY, until);
      const id = randomUUID();
      const edited = random.chance(0.1);
      const review = {
        createdAt,
        film,
        id,
        quality: Math.exp(random.normal(0, 0.9)),
        row: {
          account_id: p.id,
          content: body.content,
          created_at: iso(createdAt),
          id,
          is_spoiler: body.spoiler,
          likes_count: 0,
          rating,
          tmdb_id: film.id,
          updated_at: iso(
            edited ? later(createdAt, soon(20) * DAY, until) : createdAt,
          ),
          ...snapshot(film),
        },
      };
      reviews.push(review);
      ratingOf.set(film.id, rating);
    }

    // Likes: mostly of what they rated well, a few of things they only know of
    const loved = watched.filter((film) => {
      const rating = ratingOf.get(film.id);
      return rating == null ? random.chance(0.22) : rating >= 3.5;
    });
    const likedAt = new Map();
    for (const film of loved) {
      const rating = ratingOf.get(film.id);
      if (random.chance(p.likeShare * (rating >= 4.5 ? 1.5 : 1))) {
        likedAt.set(
          film.id,
          later(firstWatch.get(film.id), soon(0.5) * DAY, until),
        );
      }
    }
    for (const fav of p.favourites) {
      if (seen.has(fav.tmdb_id) && !likedAt.has(fav.tmdb_id)) {
        likedAt.set(
          fav.tmdb_id,
          later(firstWatch.get(fav.tmdb_id), soon(2) * DAY, until),
        );
      }
    }
    const unseenLikes = random.weighted(
      movies,
      (film) => weights[film.idx],
      Math.round(entries.length * 0.025),
      seen,
    );
    for (const film of unseenLikes) {
      const at = rhythm.sample(p.joinedAt, until);
      likedAt.set(film.id, at);
      firstWatch.set(film.id, at);
      entries.push({ at, dated: false, film, implied: true, last: at });
      seen.add(film.id);
    }

    // account_watched: every watched title, whatever implied it
    const likedIds = new Set(likedAt.keys());
    const reviewedIds = new Set(reviews.map((review) => review.film.id));
    for (const entry of entries) {
      const { film } = entry;
      const first = firstWatch.get(film.id);
      const row = {
        account_id: p.id,
        created_at: iso(first),
        first_watched_at: iso(first),
        last_watched_at: iso(entry.last),
        tmdb_id: film.id,
        updated_at: iso(entry.last),
        ...withPayload(film),
      };
      emit("account_watched", row);
      bump(film.id, STAT.watched);
      if (!entry.dated && !likedIds.has(film.id) && !reviewedIds.has(film.id)) {
        activity("WATCHED_ADDED", `watched:${film.id}`, first, {
          payload: {
            poster_path: film.poster,
            release_date: film.release,
            title: film.title,
          },
          tmdb: film.id,
        });
      }
    }
    stats.watched = entries.length;

    for (const review of reviews) {
      const { film, row } = review;
      const written = row.content.trim().length > 0;
      emit("reviews", row);
      activity(
        written ? "REVIEW_PUBLISHED" : "RATING_LOGGED",
        `review:${row.id}`,
        review.createdAt,
        {
          payload: {
            poster_path: film.poster,
            rating: row.rating,
            release_date: film.release,
            title: film.title,
          },
          review: row.id,
          tmdb: film.id,
        },
      );
      if (written) bump(film.id, STAT.reviews);
      if (row.rating !== null)
        bump(film.id, STAT.ratings + Math.round(row.rating * 2) - 1);
    }
    stats.reviews = reviews.length;
    scope.reviews = reviews;

    for (const [id, at] of likedAt) {
      const film = moviesById.get(id);
      emit("account_likes", {
        account_id: p.id,
        created_at: iso(at),
        tmdb_id: id,
        updated_at: iso(at),
        ...withPayload(film),
      });
      activity("LIKED_ADDED", `like:${id}`, at, {
        payload: {
          poster_path: film.poster,
          release_date: film.release,
          title: film.title,
        },
        tmdb: id,
      });
      bump(id, STAT.liked);
    }
    stats.likes = likedAt.size;

    // Favourites
    const favourites = p.favourites.filter((fav) => seen.has(fav.tmdb_id));
    favourites.forEach((fav, position) => {
      emit("account_favorites", {
        account_id: p.id,
        created_at: iso(
          later(firstWatch.get(fav.tmdb_id), soon(5) * DAY, until),
        ),
        position: position + 1,
        tmdb_id: fav.tmdb_id,
      });
    });

    // Watchlist: unseen titles that caught their eye, plus a share of what they
    // later watched (those left the list but stay in the feed as history)
    const size = clamp(Math.round(spread(entries.length * 0.38, 0.3)), 4, 3500);
    const wanted2 = random.weighted(
      movies,
      (film) => weights[film.idx],
      size,
      seen,
    );
    for (const film of wanted2) {
      const at = rhythm.sample(p.joinedAt, until);
      emit("account_watchlist", {
        account_id: p.id,
        created_at: iso(at),
        tmdb_id: film.id,
        updated_at: iso(at),
        ...withPayload(film),
      });
      activity("WATCHLIST_ADDED", `watchlist:${film.id}`, at, {
        payload: {
          poster_path: film.poster,
          release_date: film.release,
          title: film.title,
        },
        tmdb: film.id,
      });
      bump(film.id, STAT.watchlist);
    }
    stats.watchlist = wanted2.length;
    for (const entry of entries) {
      if (entry.implied || !random.chance(0.05)) continue;
      const first = firstWatch.get(entry.film.id);
      const at = first - (1 + soon(25)) * DAY;
      if (at < Math.max(p.joinedAt, clock.start)) continue;
      activity("WATCHLIST_ADDED", `watchlist:${entry.film.id}`, at, {
        payload: {
          poster_path: entry.film.poster,
          release_date: entry.film.release,
          title: entry.film.title,
        },
        tmdb: entry.film.id,
      });
    }

    // Reactions to written reviews, from other accounts
    for (const review of reviews) {
      const { film, row } = review;
      if (!row.content.trim()) continue;
      const expected =
        (0.25 + 1.6 * Math.pow(p.fame, 0.6)) *
        review.quality *
        ctx.heat(film) *
        (row.content.length > 220 ? 1.4 : 1);
      const fans = ctx.reactors(p, review.createdAt, expected);
      row.likes_count = fans.length;
      for (const { at, who } of fans) {
        emit("review_likes", {
          account_id: who.id,
          created_at: iso(at),
          review_id: row.id,
        });
        emit("account_activity", {
          account_id: who.id,
          created_at: iso(at),
          dedupe_key: `review-like:${row.id}:${who.id}`,
          id: randomUUID(),
          list_id: null,
          payload: { poster_path: film.poster, title: film.title },
          review_id: row.id,
          target_account_id: p.id,
          tmdb_id: film.id,
          type: "REVIEW_LIKED",
        });
        notes.push({
          actor: who.id,
          at,
          key: `review-like:${row.id}:${who.id}`,
          payload: {
            message: "Liked your review",
            reviewId: row.id,
            subjectHref: `/movie/${film.id}`,
            subjectTitle: film.title,
          },
          review: row.id,
          type: "REVIEW_LIKE",
        });
      }
    }
  }

  // ---- notifications -----------------------------------------------------------------
  function notifications(scope) {
    const { emit, notes, p } = scope;
    for (const edge of follows.inbound[p.index]) {
      if (edge.status === "pending") {
        notes.push({
          actor: edge.from.id,
          at: edge.at,
          key: `follow-request:${edge.from.id}`,
          payload: { status: "pending" },
          type: "FOLLOW_REQUEST",
        });
      } else if (edge.respondedAt === null) {
        notes.push({
          actor: edge.from.id,
          at: edge.at,
          key: `new-follower:${edge.from.id}`,
          payload: { status: "accepted" },
          type: "NEW_FOLLOWER",
        });
      }
    }
    for (const edge of follows.outbound[p.index]) {
      if (edge.respondedAt !== null && edge.status === "accepted") {
        notes.push({
          actor: edge.to.id,
          at: edge.respondedAt,
          key: `follow-accepted:${edge.to.id}`,
          payload: { status: "accepted" },
          type: "FOLLOW_ACCEPTED",
        });
      }
    }
    // The latest hundred are all anybody keeps.
    notes.sort((a, b) => b.at - a.at);
    for (const note of notes.slice(0, 100)) {
      const old = note.at < now - 2 * DAY;
      const read = old && random.chance(0.85);
      emit("notifications", {
        actor_id: note.actor,
        created_at: iso(note.at),
        dedupe_key: note.key,
        id: randomUUID(),
        list_id: note.list ?? null,
        payload: note.payload,
        read,
        read_at: read ? iso(note.at + random.next() * 36 * 3_600_000) : null,
        review_id: note.review ?? null,
        type: note.type,
        user_id: p.id,
      });
    }
  }

  return { ctx, filmStats, generate };
}

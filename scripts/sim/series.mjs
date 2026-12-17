// Series logging for one account. A series is a cursor ("watched up to S·E")
// plus a diary entry for every sitting, season and episode scores, an optional
// review, likes and a watchlist. The cursor is walked honestly: nobody watches
// an episode before it aired, binges and weekly follows look different, some
// shows are finished, some dropped, and finished ones are sometimes rewatched.
import { randomUUID } from "node:crypto";
import { filmWeight } from "../seed/lib/people.mjs";

const HOUR = 3_600_000;

function planOf(ctx, show) {
  if (show.plan) return show.plan;
  const stream = Number(show.release.slice(0, 4)) >= 2014;
  const seasons = [];
  let total = 0;
  for (const season of show.seasons) {
    const airMs = Date.parse(`${season.air}T12:00:00Z`);
    const gap = stream ? 0.12 * ctx.DAY : 7 * ctx.DAY;
    let eps = 0;
    while (eps < season.episodes && airMs + eps * gap <= ctx.now) eps += 1;
    if (eps === 0) continue;
    seasons.push({ airMs, eps, gap, number: season.number, start: total });
    total += eps;
  }
  show.plan = { seasons, total };
  return show.plan;
}

function locate(plan, index) {
  let s = plan.seasons.length - 1;
  while (s > 0 && plan.seasons[s].start > index) s -= 1;
  const season = plan.seasons[s];
  return { episode: index - season.start + 1, season };
}

export function seriesLibrary(ctx, scope) {
  const {
    DAY,
    bump,
    clamp,
    clock,
    iso,
    later,
    now,
    random,
    soon,
    spread,
    text,
    world,
  } = ctx;
  const { activity, arch, emit, p, rhythm, scale, stats, until } = scope;
  const { series } = world;

  const weights = new Float64Array(series.length);
  for (const show of series) {
    let weight = filmWeight(p.taste, show, show.idx);
    if (show.releasedMs > until - DAY || planOf(ctx, show).total === 0)
      weight = 0;
    else if (show.releasedMs >= p.joinedAt - 60 * DAY) weight *= 1.6;
    weights[show.idx] = weight;
  }
  scope.seriesWeights = weights;

  const wanted = clamp(
    Math.round(spread(arch.series * scale * p.seriesAffinity, arch.sigma)),
    0,
    Math.floor(series.length * 0.35),
  );
  const picked = random.weighted(series, (show) => weights[show.idx], wanted);
  const seen = new Set(picked.map((show) => show.id));
  scope.seriesSeen = seen;
  scope.seriesWatched = picked;

  const snap = (show) => ({
    backdrop_path: show.backdrop,
    first_air_date: show.release,
    poster_path: show.poster,
    title: show.title,
  });
  const payloadOf = (show) => ({
    genre_ids: show.rawGenres ?? show.genres,
    vote_average: show.voteAverage,
  });
  const named = (show) => ({
    first_air_date: show.release,
    poster_path: show.poster,
    series_id: show.id,
    title: show.title,
  });

  // Put an instant on a day while keeping the account's hour-of-day habits.
  const habit = (at, floor) => {
    const start = Math.floor(at / DAY) * DAY;
    const hour = rhythm.sample(start, start + DAY - 1);
    return Math.max(floor, Math.min(until, hour));
  };

  const pacing = (show, plan) => {
    const lastAir =
      plan.seasons.at(-1).airMs +
      (plan.seasons.at(-1).eps - 1) * plan.seasons.at(-1).gap;
    const airing =
      !show.ended &&
      now - lastAir < 150 * DAY &&
      show.releasedMs > clock.start - 400 * DAY;
    const roll = random.next();
    if (airing && roll < 0.5) return "weekly";
    return roll < 0.58 ? "binge" : roll < 0.93 ? "steady" : "weekly";
  };
  const step = {
    binge: () => ({
      gap:
        (random.chance(0.04)
          ? soon(40)
          : random.chance(0.62)
            ? soon(0.35)
            : soon(2.2)) * DAY,
      k: 1 + Math.floor(random.next() * 4),
    }),
    steady: () => ({
      gap: (random.chance(0.05) ? soon(30) : soon(2.8)) * DAY,
      k: random.chance(0.7) ? 1 : 2,
    }),
    weekly: () => ({
      gap: (random.chance(0.03) ? soon(25) : 6.3 + random.next() * 1.5) * DAY,
      k: 1,
    }),
  };

  function walk(show, plan, startAt, from, target, style) {
    const marks = [];
    let index = from;
    let at = startAt;
    while (index < target) {
      const { gap, k } = step[style]();
      index = Math.min(target, index + k);
      const landed = locate(plan, index - 1);
      const air =
        landed.season.airMs + (landed.episode - 1) * landed.season.gap;
      const candidate = Math.max(at, air + soon(0.3) * DAY);
      if (candidate > until) break;
      const floor = marks.length ? marks.at(-1).at + 15 * 60_000 : 0;
      let when = habit(candidate, floor);
      if (when < air) when = air + random.next() * 6 * HOUR;
      if (when > until) break;
      marks.push({ at: when, index });
      at = when + gap;
    }
    return marks;
  }

  const timeAt = (marks, index) => {
    let low = 0;
    let high = marks.length - 1;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (marks[mid].index < index) low = mid + 1;
      else high = mid;
    }
    return marks[low].index >= index ? marks[low].at : marks.at(-1).at;
  };

  const halves = (value) => clamp(Math.round(value * 2) / 2, 0.5, 5);

  for (const show of picked) {
    const plan = planOf(ctx, show);
    const long = plan.total > 90;
    const roll = random.next();
    let target;
    if (roll < (long ? 0.3 : 0.52)) target = plan.total;
    else if (roll < (long ? 0.6 : 0.77))
      target = Math.max(
        2,
        Math.round(plan.total * (0.25 + random.next() * 0.65)),
      );
    else
      target = clamp(
        Math.round(plan.total * random.next() * 0.28) + 1,
        1,
        plan.seasons[0].eps + 3,
      );
    target = Math.min(target, plan.total);

    const style = pacing(show, plan);
    const startAt = ctx.watchMoment(p, rhythm, show, until);
    const marks = walk(show, plan, startAt, 0, target, style);
    if (marks.length === 0) continue;
    const reached = marks.at(-1).index;
    const finished = reached >= plan.total;

    // Rewatch a finished run now and then
    const rewatchMarks = [];
    if (
      finished &&
      marks.at(-1).at < until - 30 * DAY &&
      random.chance(0.02 + p.rewatchShare * 0.9)
    ) {
      const again = Math.max(
        3,
        Math.round(plan.total * (0.2 + random.next() * 0.8)),
      );
      const begin = rhythm.sample(marks.at(-1).at + 20 * DAY, until);
      rewatchMarks.push(
        ...walk(
          show,
          plan,
          begin,
          0,
          Math.min(again, 60),
          random.chance(0.6) ? "binge" : "steady",
        ),
      );
    }
    const everything = [
      ...marks.map((mark) => ({ ...mark, rewatch: false })),
      ...rewatchMarks.map((mark) => ({ ...mark, rewatch: true })),
    ];

    for (const mark of everything) {
      const landed = locate(plan, mark.index - 1);
      const id = randomUUID();
      const created = later(mark.at, soon(0.2) * DAY, until);
      emit("account_series_diary", {
        account_id: p.id,
        created_at: iso(created),
        episode_number: landed.episode,
        id,
        is_rewatch: mark.rewatch,
        season_number: landed.season.number,
        tmdb_id: show.id,
        watched_at: iso(mark.at),
        watched_on: iso(mark.at).slice(0, 10),
        ...snap(show),
      });
      activity(
        mark.rewatch ? "SERIES_DIARY_REWATCHED" : "SERIES_DIARY_LOGGED",
        `series-diary:${id}`,
        created,
        {
          payload: {
            ...named(show),
            episode: landed.episode,
            is_rewatch: mark.rewatch,
            season: landed.season.number,
            watched_on: iso(mark.at).slice(0, 10),
          },
        },
      );
    }

    const end = locate(plan, reached - 1);
    const lastAt = everything.at(-1).at;
    const completedAt = finished ? timeAt(marks, plan.total) : null;
    emit("account_series", {
      account_id: p.id,
      aired_total: plan.total,
      completed_at: completedAt === null ? null : iso(completedAt),
      created_at: iso(marks[0].at),
      cursor_episode: end.episode,
      cursor_season: end.season.number,
      last_watched_at: iso(lastAt),
      payload: payloadOf(show),
      rewatch_count: rewatchMarks.length > 0 ? 1 : 0,
      started_at: iso(marks[0].at),
      tmdb_id: show.id,
      updated_at: iso(lastAt),
      watched_count: reached,
      ...snap(show),
    });
    if (finished) {
      activity(
        "SERIES_COMPLETED",
        `series-done:${show.id}`,
        completedAt + 60_000,
        {
          payload: {
            ...named(show),
            episodes: plan.total,
            seasons: plan.seasons.length,
          },
        },
      );
    }

    // Scores
    const base = ctx.rate(p, show, 7);
    const engaged = clamp(reached / plan.total, 0.05, 1);
    const rated = random.chance(
      clamp(p.rateShare * (finished ? 1.05 : 0.7), 0, 0.98),
    );
    const writes = random.chance(p.writeShare * (finished ? 0.85 : 0.45));
    const drift = random.normal(-0.05, 0.14);
    const seasonScore = (season) =>
      halves(
        base +
          (season.number === 1 ? 0.15 : 0) +
          drift * (season.number - 1) +
          random.normal(0, 0.5),
      );
    const raters = random.chance(clamp(p.rateShare * 0.9, 0.05, 0.95));
    if (raters) {
      for (const season of plan.seasons) {
        const seasonEnd = season.start + season.eps;
        if (season.start >= reached) break;
        const complete = reached >= seasonEnd;
        const score = seasonScore(season);
        if (complete && random.chance(0.78)) {
          const at = later(timeAt(marks, seasonEnd), soon(0.5) * DAY, until);
          emit("account_series_ratings", {
            account_id: p.id,
            created_at: iso(at),
            episode_number: null,
            rating: score,
            season_number: season.number,
            tmdb_id: show.id,
            updated_at: iso(at),
          });
          activity(
            "SERIES_SEASON_RATED",
            `series-rating:${show.id}:${season.number}:0`,
            at,
            {
              payload: {
                ...named(show),
                episode: null,
                rating: score,
                season: season.number,
              },
            },
          );
        }
        const upTo = Math.min(reached, seasonEnd);
        const special = new Set();
        if (random.chance(0.16)) special.add(season.start);
        if (complete && random.chance(0.22)) special.add(seasonEnd - 1);
        for (let i = season.start; i < upTo; i += 1) {
          if (random.chance(0.011 * engaged + 0.004)) special.add(i);
        }
        for (const i of special) {
          const episode = i - season.start + 1;
          const edge = episode === 1 || i === seasonEnd - 1;
          const rating = halves(score + random.normal(edge ? 0.25 : 0, 0.8));
          const at = later(timeAt(marks, i + 1), soon(0.3) * DAY, until);
          emit("account_series_ratings", {
            account_id: p.id,
            created_at: iso(at),
            episode_number: episode,
            rating,
            season_number: season.number,
            tmdb_id: show.id,
            updated_at: iso(at),
          });
          activity(
            "SERIES_SEASON_RATED",
            `series-rating:${show.id}:${season.number}:${episode}`,
            at,
            {
              payload: {
                ...named(show),
                episode,
                rating,
                season: season.number,
              },
            },
          );
        }
      }
    }

    const anchor = completedAt ?? lastAt;
    if ((rated || writes) && reached >= Math.min(3, plan.total)) {
      const body = writes
        ? text.reviewText(random, show, base, p.style, p.voice, null)
        : { content: "", spoiler: false };
      const at = later(anchor, soon(0.8) * DAY, until);
      const rating = rated ? base : null;
      const edited = random.chance(0.08);
      emit("account_series_reviews", {
        account_id: p.id,
        content: body.content,
        created_at: iso(at),
        is_spoiler: body.spoiler,
        rating,
        tmdb_id: show.id,
        updated_at: iso(edited ? later(at, soon(25) * DAY, until) : at),
        ...snap(show),
      });
      activity(
        body.content ? "SERIES_REVIEW_PUBLISHED" : "SERIES_RATING_LOGGED",
        `series-review:${show.id}`,
        at,
        {
          payload: { ...named(show), rating },
        },
      );
    }

    if (
      random.chance(
        p.likeShare * (finished && base >= 3.5 ? 1.5 : base >= 4 ? 0.7 : 0.12),
      )
    ) {
      const at = later(anchor, soon(1) * DAY, until);
      emit("account_series_likes", {
        account_id: p.id,
        created_at: iso(at),
        payload: payloadOf(show),
        tmdb_id: show.id,
        updated_at: iso(at),
        ...snap(show),
      });
      activity("SERIES_LIKED_ADDED", `series-like:${show.id}`, at, {
        payload: named(show),
      });
    }
  }

  // Watchlist: shows they have not started
  const size = clamp(
    Math.round(spread(Math.max(3, picked.length * 0.5), 0.3)),
    2,
    900,
  );
  const wishes = random.weighted(
    series,
    (show) => weights[show.idx],
    size,
    seen,
  );
  for (const show of wishes) {
    const at = rhythm.sample(p.joinedAt, until);
    emit("account_series_watchlist", {
      account_id: p.id,
      created_at: iso(at),
      payload: payloadOf(show),
      tmdb_id: show.id,
      updated_at: iso(at),
      ...snap(show),
    });
    activity("SERIES_WATCHLIST_ADDED", `series-watchlist:${show.id}`, at, {
      payload: named(show),
    });
  }
  void bump;
  void stats;
}

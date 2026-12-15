// The account pool: who the simulated people are, how heavily they use the
// app, who follows whom. Everything here depends only on the roster, never on
// what anyone watches, so every account (and the social graph) exists before
// the first library is written and references never dangle.
import { randomUUID } from "node:crypto";
import {
  PEOPLE,
  drawTaste,
  filmWeight,
  localeLanguage,
} from "../seed/lib/people.mjs";
import { drawProfile } from "../seed/lib/profile.mjs";
import { drawVoice } from "../seed/lib/text.mjs";
import { DAY, drawJoin, recentMoment } from "./time.mjs";

export const EMAIL_DOMAIN = "guffin.test";

// Quantities are for an account that has been around, and active, for all
// three years. Later joiners get a share of them (see `scaleFor`).
export const ARCHETYPES = {
  lurker: {
    share: 0.1,
    movies: 95,
    series: 7,
    sigma: 0.35,
    diary: 0.3,
    rate: [0.1, 0.28],
    react: 0.3,
    follows: 9,
    fame: 0.15,
    lists: 1,
    seriesLists: 0.3,
    rewatch: 0.02,
    churn: 0.3,
    polish: 0.5,
    watched: 95,
  },
  casual: {
    share: 0.26,
    movies: 230,
    series: 13,
    sigma: 0.3,
    diary: 0.36,
    rate: [0.35, 0.6],
    react: 0.6,
    follows: 28,
    fame: 0.4,
    lists: 3,
    seriesLists: 0.35,
    rewatch: 0.04,
    churn: 0.2,
    polish: 0.9,
    watched: 230,
  },
  regular: {
    share: 0.32,
    movies: 500,
    series: 30,
    sigma: 0.3,
    diary: 0.52,
    rate: [0.5, 0.8],
    react: 1,
    follows: 60,
    fame: 0.8,
    lists: 6,
    seriesLists: 0.4,
    rewatch: 0.06,
    churn: 0.13,
    polish: 1,
    watched: 500,
  },
  enthusiast: {
    share: 0.19,
    movies: 950,
    series: 58,
    sigma: 0.3,
    diary: 0.66,
    rate: [0.6, 0.9],
    react: 1.7,
    follows: 110,
    fame: 1.4,
    lists: 10,
    seriesLists: 0.45,
    rewatch: 0.09,
    churn: 0.07,
    polish: 1,
    watched: 950,
  },
  cinephile: {
    share: 0.1,
    movies: 1600,
    series: 95,
    sigma: 0.32,
    diary: 0.8,
    rate: [0.7, 0.95],
    react: 2.5,
    follows: 180,
    fame: 2.4,
    lists: 16,
    seriesLists: 0.5,
    rewatch: 0.11,
    churn: 0.03,
    polish: 1,
    watched: 1600,
  },
  power: {
    share: 0.03,
    movies: 2700,
    series: 170,
    sigma: 0.35,
    diary: 0.86,
    rate: [0.75, 0.97],
    react: 3.2,
    follows: 300,
    fame: 4,
    lists: 26,
    seriesLists: 0.55,
    rewatch: 0.13,
    churn: 0.01,
    polish: 1,
    watched: 2700,
  },
};
const KINDS = Object.keys(ARCHETYPES);

/** Weighted draw of one index from a cumulative array. */
export function cumulative(weights) {
  const total = new Float64Array(weights.length);
  let sum = 0;
  for (let i = 0; i < weights.length; i += 1) {
    sum += weights[i];
    total[i] = sum;
  }
  return {
    sum,
    draw(random) {
      const target = random.next() * sum;
      let low = 0;
      let high = total.length - 1;
      while (low < high) {
        const mid = (low + high) >> 1;
        if (total[mid] < target) low = mid + 1;
        else high = mid;
      }
      return low;
    },
  };
}

const spread = (random, median, sigma) =>
  median * Math.exp(random.normal(0, sigma));
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function drawPeople({ random, clock, count, world }) {
  const topMovies = world.movies.slice(0, 1500);
  const people = [];
  for (let index = 0; index < Math.min(count, PEOPLE.length); index += 1) {
    const identity = PEOPLE[index];
    const [kind] = random.weighted(KINDS, (k) => ARCHETYPES[k].share, 1);
    const archetype = ARCHETYPES[kind];
    const joinedAt = drawJoin(random, clock);
    const churned = random.chance(
      archetype.churn * (0.4 + clock.mass(joinedAt, clock.now) * 1.2),
    );
    const activeUntil = churned
      ? Math.min(
          clock.now,
          joinedAt + Math.max(90, spread(random, 330, 0.7)) * DAY,
        )
      : clock.now;
    const mass = clock.mass(joinedAt, activeUntil);
    const taste = drawTaste(random, localeLanguage(identity.locale));
    const person = {
      ...identity,
      activeUntil,
      archetype,
      churned,
      email: `${identity.emailLocal}@${EMAIL_DOMAIN}`,
      id: randomUUID(),
      index,
      isPrivate: random.chance(0.07),
      joinedAt,
      kind,
      likeShare: 0.12 + random.next() * 0.5,
      mass,
      rateShare:
        archetype.rate[0] +
        random.next() * (archetype.rate[1] - archetype.rate[0]),
      rewatchShare: archetype.rewatch * (0.5 + random.next()),
      seriesAffinity: clamp(0.4 + random.next() * 1.3, 0.3, 1.8),
      style: random.pick(["casual", "critic", "critic", "terse"]),
      taste,
      voice: drawVoice(random),
      writeShare: clamp(
        taste.writes * (0.5 + archetype.polish * 0.6),
        0.05,
        0.95,
      ),
    };
    // Favourites come first: the profile (avatar, bio, background) leans on them,
    // and accounts are written before any library exists.
    const favourites = random
      .weighted(topMovies, (film) => filmWeight(taste, film, film.idx), 5)
      .map((film) => ({ tmdb_id: film.id }));
    person.favourites = favourites;
    person.profile = drawProfile(
      random,
      { ...person, library: { favourites } },
      {
        byId: world.moviesById,
        catalog: world.movies,
        isoDate: (time) => new Date(Math.min(time, clock.now)).toISOString(),
        joinedAt,
      },
    );
    people.push(person);
  }
  return people;
}

/** Share of the full three-year quantities an account of this age produces. */
export const scaleFor = (person) => Math.pow(person.mass, 0.6);

export function drawFame(random, people) {
  for (const person of people) {
    const pareto = Math.pow(1 - random.next(), -1 / 1.25);
    person.fame = Math.min(
      80,
      pareto * person.archetype.fame * (0.35 + Math.sqrt(person.mass)),
    );
  }
}

/**
 * Who follows whom. Targets are drawn by fame, so a few accounts collect most
 * followers; a share of follows are returned, and private accounts leave some
 * requests pending. Returns the rows and, per account, its inbound and outbound
 * edges (the reaction and notification passes read those).
 */
export function buildFollows({ random, clock, people }) {
  const fame = cumulative(
    people.map((person) => Math.pow(person.fame, 1.1) + 0.02),
  );
  const inbound = people.map(() => []);
  const outbound = people.map(() => []);
  const seen = new Set();
  const rows = [];

  const add = (from, to, notBefore) => {
    if (from === to) return false;
    const key = from.index * 1_000_000 + to.index;
    if (seen.has(key)) return false;
    const base = Math.max(from.joinedAt, to.joinedAt, notBefore ?? 0) + 60_000;
    const until = Math.min(from.activeUntil, clock.now - 60_000);
    if (base >= until) return false;
    const early = random.chance(0.45);
    const at = early
      ? Math.min(until, base + -Math.log(1 - random.next()) * 5 * DAY)
      : recentMoment(random, clock, base, until);
    let status = "accepted";
    let respondedAt = null;
    if (to.isPrivate) {
      if (random.chance(0.22)) {
        status = "pending";
      } else {
        respondedAt = Math.min(
          clock.now,
          at + -Math.log(1 - random.next()) * 1.5 * DAY,
        );
      }
    }
    seen.add(key);
    const edge = { at, from, respondedAt, status, to };
    inbound[to.index].push(edge);
    outbound[from.index].push(edge);
    rows.push({
      created_at: new Date(at).toISOString(),
      follower_id: from.id,
      following_id: to.id,
      id: randomUUID(),
      responded_at:
        respondedAt === null ? null : new Date(respondedAt).toISOString(),
      status,
      updated_at: new Date(respondedAt ?? at).toISOString(),
    });
    return true;
  };

  for (const person of people) {
    const wanted = clamp(
      Math.round(
        spread(
          random,
          person.archetype.follows * (0.35 + 0.65 * Math.sqrt(person.mass)),
          0.5,
        ),
      ),
      0,
      people.length - 1,
    );
    let made = 0;
    for (let tries = 0; made < wanted && tries < wanted * 5; tries += 1) {
      const target = people[fame.draw(random)];
      if (add(person, target)) {
        made += 1;
        if (
          random.chance(0.28 + Math.min(0.3, target.archetype.react * 0.05))
        ) {
          add(target, person, Math.max(person.joinedAt, target.joinedAt));
        }
      }
    }
  }
  return { inbound, outbound, rows };
}

// The simulation's clock. It spans three years and leans hard on the present:
// accounts join and act far more in the last months than in the first, so the
// feed, the diary and the home pulse all look alive today while the older years
// stay thinner. Everything is a distribution over "days ago", never a flat spread.
import { HOUR_WEIGHTS, WEEKDAY_WEIGHTS } from "../seed/lib/rhythm.mjs";

export const DAY = 86_400_000;
const HOUR = 3_600_000;

export function createClock({ days = 1095, tau = 380, now = Date.now() } = {}) {
  const start = now - days * DAY;
  // Share of all activity mass that lies in [from, to], by integrating e^(-age/tau).
  const mass = (from, to) => {
    const a = Math.max(0, (now - Math.min(to, now)) / DAY);
    const b = Math.min(days, (now - Math.max(from, start)) / DAY);
    if (b <= a) return 0;
    return (
      (Math.exp(-a / tau) - Math.exp(-b / tau)) / (1 - Math.exp(-days / tau))
    );
  };
  return { days, mass, now, start, tau };
}

/** A join date: growth is steep, so most accounts are recent. */
export function drawJoin(random, clock, lean = 2.1) {
  const span = clock.now - clock.start - 2 * DAY;
  return clock.start + span * (1 - Math.pow(random.next(), lean));
}

const ZONES = {
  ar: [3, 3, 2, 4],
  de: [1],
  en: [-8, -6, -5, -5, 0, 0, 0, 10],
  es: [1, 1, -3, -5, -6],
  fr: [1],
  hi: [5.5],
  it: [1],
  ja: [9],
  ko: [9],
  nl: [1],
  nordic: [1, 2],
  pl: [1],
  pt: [0, -3, -3],
  tr: [3],
  zh: [8],
};
const ANY_ZONE = [-8, -5, 0, 1, 3, 5.5, 8, 9];

const dayStart = (time) => Math.floor(time / DAY) * DAY;
const bisect = (array, target) => {
  let low = 0;
  let high = array.length - 1;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (array[mid] < target) low = mid + 1;
    else high = mid;
  }
  return low;
};

/**
 * Per-account sampler of "when does this account do something". Like the old
 * seed's rhythm (weekday and hour habits, breaks, binge weeks, a burst after
 * joining) plus the recency lean, so an account's own last year outweighs the
 * rest. `intensity` rescales the whole curve for busier or quieter accounts.
 */
export function createRhythm(
  random,
  clock,
  { from, until, locale, restlessness, bias = 1 },
) {
  const first = dayStart(Math.max(from, clock.start));
  const last = Math.min(until, clock.now);
  const days = Math.max(1, Math.floor((last - first) / DAY) + 1);
  const cdf = new Float64Array(days);
  const breakHazard = (1 / 220) * (0.5 + restlessness * 1.5);
  const marathonHazard = (1 / 120) * (0.4 + restlessness);
  let level = 0;
  let breakLeft = 0;
  let marathonLeft = 0;
  let total = 0;
  for (let d = 0; d < days; d += 1) {
    if (d % 30 === 0) level = level * 0.6 + random.normal(0, 0.4);
    if (breakLeft === 0 && marathonLeft === 0) {
      if (random.chance(breakHazard)) breakLeft = random.int(10, 90);
      else if (random.chance(marathonHazard)) marathonLeft = random.int(2, 6);
    }
    let weight = Math.exp(level);
    if (breakLeft > 0) {
      weight *= 0.05;
      breakLeft -= 1;
    } else if (marathonLeft > 0) {
      weight *= 2.4;
      marathonLeft -= 1;
    }
    const at = first + d * DAY;
    weight *= WEEKDAY_WEIGHTS[new Date(at).getUTCDay()];
    weight *= 1 + 2.4 * Math.exp(-d / 18);
    weight *= Math.exp((-(clock.now - at) / DAY / clock.tau) * bias);
    total += weight;
    cdf[d] = total;
  }

  const offset =
    random.pick(ZONES[locale] ?? ANY_ZONE) +
    random.pick([-2, -1, 0, 0, 0, 1, 1, 2, 3]);
  const hourCdf = new Float64Array(24);
  let hourTotal = 0;
  for (let utc = 0; utc < 24; utc += 1) {
    const local = (((utc + offset) % 24) + 24) % 24;
    hourTotal += HOUR_WEIGHTS[Math.floor(local)];
    hourCdf[utc] = hourTotal;
  }

  const clampDay = (index) => Math.min(days - 1, Math.max(0, index));
  const before = (index) => (index <= 0 ? 0 : cdf[index - 1]);

  return {
    first,
    /** Share of this account's own activity that falls between two moments. */
    share(after, to) {
      const lo = clampDay(Math.floor((after - first) / DAY));
      const hi = clampDay(Math.floor((to - first) / DAY));
      return (cdf[hi] - before(lo)) / total;
    },
    sample(after, to) {
      const ceiling = Math.min(to, clock.now);
      if (ceiling <= after) return Math.min(after, clock.now);
      const lo = clampDay(Math.floor((after - first) / DAY));
      const hi = clampDay(Math.floor((ceiling - first) / DAY));
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const low = before(lo);
        const target = low + random.next() * (cdf[hi] - low);
        const d = bisect(cdf, target);
        const hour = bisect(hourCdf, random.next() * hourTotal);
        const at = first + d * DAY + hour * HOUR + random.next() * HOUR;
        if (at >= after && at <= ceiling) return at;
      }
      return after + random.next() * (ceiling - after);
    },
  };
}

/** A moment between two times whose density falls off with age (recency lean). */
export function recentMoment(random, clock, from, to) {
  const hi = Math.min(to, clock.now);
  const lo = Math.max(from, clock.start);
  if (hi <= lo) return Math.min(Math.max(from, clock.start), clock.now);
  const youngest = (clock.now - hi) / DAY;
  const oldest = (clock.now - lo) / DAY;
  const near = Math.exp(-youngest / clock.tau);
  const far = Math.exp(-oldest / clock.tau);
  const age = -clock.tau * Math.log(near - random.next() * (near - far));
  return clock.now - age * DAY;
}

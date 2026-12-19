"use client";

import { type JSX, type ReactNode, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { usePages } from "@omerdlw/base-framework/notification";
import { cn, RADIUS, TONES } from "@/design/tokens";
import {
  ACTIVITY_GROUPS,
  ACTIVITY_PARAM,
  type ActivityDays,
  type ActivityGroup,
  type ActivityItem,
  type ActivityMedia,
  type ActivityPage,
  formatCompactAge,
  LOAD_MORE_FAILED,
} from "@/social/account/model";
import { DAY_MS, formatShortDate, pluralize } from "@/lib/format";
import { RatingStars } from "@/social/reviews/rating";
import { REVIEW_ICON } from "@/social/reviews/model";
import { tmdbImageSrcSet, tmdbImageUrl } from "@/lib/tmdb";
import {
  accountHref,
  listHref,
  movieHref,
  movieReviewsHref,
  reviewHref,
  seriesHref,
} from "@/lib/site";
import { createStore } from "@/lib/store";
import { useStore } from "@/lib/use-store";
import { loadActivityPage } from "@/social/account/actions";
import { ShowMore } from "@/social/pagination";
import { accountTip, tipProps } from "@/design/primitives/tip";
import { DockLink } from "@/design/dock/link";
import { Icon } from "@/design/primitives/icon";
import { MediaCard } from "@/design/primitives/media-card";
import { Toggle } from "@/design/primitives/toggle";

const CHIP =
  "liquid-touch center h-control-sm rounded-full px-3 text-body font-medium whitespace-nowrap";

export function ActivityFilters({
  base,
  group,
  keep,
  media,
}: {
  base: string;
  group: ActivityGroup;
  keep?: string;
  media: ActivityMedia;
}): JSX.Element {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [chosen, setChosen] = useState(group);
  const [served, setServed] = useState(group);
  if (group !== served) {
    setServed(group);
    setChosen(group);
  }

  const choose = (key: ActivityGroup) => {
    if (key === chosen) return;
    setChosen(key);
    const params = new URLSearchParams(keep);
    if (key !== "all") params.set(ACTIVITY_PARAM, key);
    const search = params.toString();
    const href = search ? `${base}?${search}` : base;
    startTransition(() => router.replace(href, { scroll: false }));
  };

  return (
    <nav
      aria-label="Kinds of activity"
      className="flex flex-wrap gap-1"
      data-part="filters"
    >
      {Object.keys(ACTIVITY_GROUPS[media]).map((key) => (
        <Toggle
          pressed={key === chosen}
          className={cn(
            CHIP,
            key === chosen
              ? TONES.accent
              : "text-content-tertiary hover:bg-fill hover:text-content",
          )}
          key={key}
          onClick={() => choose(key)}
        >
          {ACTIVITY_GROUPS[media][key]?.label}
        </Toggle>
      ))}
    </nav>
  );
}

const NARROW_WEEKS = 26;

const LEVELS = [
  "bg-fill",
  "bg-accent/25",
  "bg-accent/40",
  "bg-accent/60",
  "bg-accent",
];

const CELL = "aspect-square w-full rounded-mark";

const WEEKDAYS = ["Mon", "", "Wed", "", "Fri", "", ""];

const MONTH = new Intl.DateTimeFormat("en-US", {
  month: "short",
  timeZone: "UTC",
});

const DATE = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  weekday: "short",
});

interface Day {
  count: number;
  date: Date;
  level: number;
}

interface Week {
  days: (Day | null)[];
  month: string | null;
}

function leveller(counts: readonly number[]): (count: number) => number {
  const active = counts.filter(Boolean).sort((a, b) => a - b);
  const at = (share: number) =>
    active[Math.floor(share * (active.length - 1))] ?? 0;
  const steps = [at(0.25), at(0.5), at(0.75)];
  return (count) =>
    count === 0 ? 0 : 1 + steps.filter((step) => count > step).length;
}

function streaks(counts: readonly number[]): {
  current: number;
  longest: number;
} {
  let longest = 0;
  let run = 0;
  for (const count of counts) {
    run = count > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  let end = counts.length - 1;
  if (counts[end] === 0) end -= 1;
  let current = 0;
  while (end >= 0 && counts[end] > 0) {
    current += 1;
    end -= 1;
  }
  return { current, longest };
}

function build(days: ActivityDays) {
  const level = leveller(days.counts);
  const from = Date.parse(`${days.from}T00:00:00Z`);
  const weeks: Week[] = [];
  let lastMonth = -1;

  days.counts.forEach((count, index) => {
    const date = new Date(from + index * DAY_MS);
    if (index % 7 === 0) {
      const month = date.getUTCMonth();
      weeks.push({
        days: [],
        month: month !== lastMonth && index > 0 ? MONTH.format(date) : null,
      });
      lastMonth = month;
    }
    weeks[weeks.length - 1].days.push({ count, date, level: level(count) });
  });
  const last = weeks[weeks.length - 1];
  while (last && last.days.length < 7) last.days.push(null);

  return {
    total: days.counts.reduce((sum, count) => sum + count, 0),
    weeks,
    ...streaks(days.counts),
  };
}

function Legend(): JSX.Element {
  return (
    <span aria-hidden="true" className="flex items-center gap-1 max-sm:hidden">
      <span className="mr-1">Less</span>
      {LEVELS.map((level) => (
        <span className={cn("size-2.5 rounded-mark", level)} key={level} />
      ))}
      <span className="ml-1">More</span>
    </span>
  );
}

export function ActivityCalendar({
  days,
  heading,
}: {
  days: ActivityDays;
  heading?: ReactNode;
}): JSX.Element {
  const { current, longest, weeks } = build(days);
  const narrowFrom = weeks.length - NARROW_WEEKS;
  return (
    <section className="flex flex-col gap-5" data-section="activity">
      {heading}

      <div>
        <div
          className="grid grid-cols-[auto_repeat(26,minmax(0,1fr))] gap-0.75 sm:grid-cols-[auto_repeat(53,minmax(0,1fr))]"
          data-part="week"
        >
          <div
            aria-hidden="true"
            className="flex flex-col gap-0.75 pr-1 text-caption text-content-tertiary"
          >
            <span className="h-3" />
            {WEEKDAYS.map((label, index) => (
              <span className="flex flex-1 items-center" key={index}>
                {label}
              </span>
            ))}
          </div>
          {weeks.map((week, index) => (
            <div
              className={cn(
                "flex min-w-0 flex-col gap-0.75",
                index < narrowFrom && "max-sm:hidden",
              )}
              key={index}
            >
              <span className="relative h-3">
                {week.month ? (
                  <span className="absolute top-0 left-0 text-caption whitespace-nowrap text-content-tertiary">
                    {week.month}
                  </span>
                ) : null}
              </span>
              {week.days.map((day, weekday) =>
                day ? (
                  <span
                    className={cn(CELL, LEVELS[day.level], "hover:bg-content")}
                    key={weekday}
                    {...tipProps(
                      day.count
                        ? pluralize(day.count, "activity", "activities")
                        : "No activity",
                      { sub: DATE.format(day.date) },
                    )}
                  />
                ) : (
                  <span className={CELL} key={weekday} />
                ),
              )}
            </div>
          ))}
        </div>
      </div>

      <footer className="flex items-center justify-between gap-3 text-caption text-content-tertiary tabular-nums">
        <span className="flex gap-5 tabular-nums">
          <span>
            Longest streak{" "}
            <span className="text-content">{pluralize(longest, "day")}</span>
          </span>
          <span>
            Current{" "}
            <span className="text-content">{pluralize(current, "day")}</span>
          </span>
        </span>
        <Legend />
      </footer>
    </section>
  );
}

const STRONG =
  "font-medium text-content underline decoration-transparent underline-offset-2 hover:decoration-current";

const KINDS: Record<string, { icon: string; label: string; tone: string }> = {
  LIKED_ADDED: { icon: "solar:heart-bold", label: "Like", tone: "text-liked" },
  LIST_COMMENTED: {
    icon: "solar:chat-round-bold",
    label: "Comment",
    tone: "text-content-secondary",
  },
  LIST_CREATED: { icon: "solar:list-bold", label: "List", tone: "text-listed" },
  LIST_LIKED: {
    icon: "solar:heart-bold",
    label: "List like",
    tone: "text-liked",
  },
  RATING_LOGGED: {
    icon: "solar:star-bold",
    label: "Rating",
    tone: "text-rated",
  },
  REVIEW_LIKED: {
    icon: "solar:heart-bold",
    label: "Review like",
    tone: "text-liked",
  },
  REVIEW_PUBLISHED: {
    icon: REVIEW_ICON,
    label: "Review",
    tone: "text-rated",
  },
  WATCH_DIARY_LOGGED: {
    icon: "solar:calendar-mark-bold",
    label: "Diary",
    tone: "text-watched",
  },
  WATCH_DIARY_REWATCHED: {
    icon: "solar:restart-bold",
    label: "Rewatch",
    tone: "text-watched",
  },
  WATCHED_ADDED: {
    icon: "solar:eye-bold",
    label: "Watched",
    tone: "text-watched",
  },
  WATCHLIST_ADDED: {
    icon: "solar:bookmark-bold",
    label: "Watchlist",
    tone: "text-listed",
  },
};

const SERIES_KINDS: Record<
  string,
  { icon: string; label: string; tone: string }
> = {
  SERIES_COMPLETED: {
    icon: "solar:cup-star-bold",
    label: "Completed",
    tone: "text-watched",
  },
  SERIES_DIARY_LOGGED: KINDS.WATCH_DIARY_LOGGED,
  SERIES_DIARY_REWATCHED: KINDS.WATCH_DIARY_REWATCHED,
  SERIES_LIKED_ADDED: KINDS.LIKED_ADDED,
  SERIES_RATING_LOGGED: KINDS.RATING_LOGGED,
  SERIES_REVIEW_PUBLISHED: KINDS.REVIEW_PUBLISHED,
  SERIES_SEASON_RATED: {
    ...KINDS.RATING_LOGGED,
    label: "Season rating",
  },
  SERIES_WATCHLIST_ADDED: KINDS.WATCHLIST_ADDED,
};

const FALLBACK_KIND = {
  icon: "solar:bolt-bold",
  label: "Activity",
  tone: "text-content-secondary",
};

function kindOf(item: ActivityItem) {
  if (item.type === "REVIEW_LIKED" && !item.tmdbId) {
    return { ...KINDS.REVIEW_LIKED, label: "Comment like" };
  }
  return KINDS[item.type] ?? SERIES_KINDS[item.type] ?? FALLBACK_KIND;
}

function titleHref(item: ActivityItem, actor: string): string | null {
  if (item.series) return seriesHref(item.series.id);
  if (!item.tmdbId) return null;
  if (item.type === "REVIEW_PUBLISHED") {
    return reviewHref(item.tmdbId, actor);
  }
  if (item.type === "REVIEW_LIKED") {
    return item.target
      ? reviewHref(item.tmdbId, item.target.username)
      : movieReviewsHref(item.tmdbId);
  }
  return movieHref(item.tmdbId);
}

function describe(item: ActivityItem, actor: string): ReactNode {
  const href = titleHref(item, actor);
  const fallback = item.series ? "a series" : "a film";
  const where = item.series?.season
    ? item.series.episode
      ? ` · S${item.series.season}·E${item.series.episode}`
      : ` · Season ${item.series.season}`
    : "";
  const title = href ? (
    <DockLink className={STRONG} href={href}>
      {item.title ?? fallback}
    </DockLink>
  ) : (
    <span className="font-medium text-content">{item.title ?? fallback}</span>
  );
  const list =
    item.list && item.listOwner ? (
      <DockLink
        className={STRONG}
        href={listHref(item.listOwner, item.list.slug)}
      >
        {item.list.title}
      </DockLink>
    ) : (
      <span className="font-medium text-content">
        {item.list?.title ?? "a list"}
      </span>
    );
  const target = item.target ? (
    <DockLink
      className={STRONG}
      href={accountHref(item.target.username)}
      {...accountTip(item.target.username)}
    >
      {item.target.displayName}
    </DockLink>
  ) : (
    "someone"
  );
  const stars = item.rating ? (
    <RatingStars className="ml-1 inline-flex" rating={item.rating} />
  ) : null;
  const edited = item.edited ? (
    <span className="text-content-tertiary"> · edited</span>
  ) : null;

  switch (item.type) {
    case "SERIES_DIARY_LOGGED":
      return (
        <>
          watched {title}
          {where}
        </>
      );
    case "SERIES_DIARY_REWATCHED":
      return (
        <>
          rewatched {title}
          {where}
        </>
      );
    case "SERIES_COMPLETED":
      return <>finished {title}</>;
    case "SERIES_LIKED_ADDED":
      return <>liked {title}</>;
    case "SERIES_WATCHLIST_ADDED":
      return <>added {title} to the watchlist</>;
    case "SERIES_REVIEW_PUBLISHED":
      return (
        <>
          reviewed {title}
          {stars}
          {edited}
        </>
      );
    case "SERIES_RATING_LOGGED":
      return (
        <>
          rated {title}
          {stars}
          {edited}
        </>
      );
    case "SERIES_SEASON_RATED":
      return (
        <>
          rated {title}
          {where}
          {stars}
          {edited}
        </>
      );
    case "WATCH_DIARY_LOGGED":
      return <>logged {title}</>;
    case "WATCH_DIARY_REWATCHED":
      return <>rewatched {title}</>;
    case "WATCHED_ADDED":
      return <>marked {title} as watched</>;
    case "WATCHLIST_ADDED":
      return <>added {title} to the watchlist</>;
    case "LIKED_ADDED":
      return <>liked {title}</>;
    case "REVIEW_PUBLISHED":
      return (
        <>
          reviewed {title}
          {stars}
          {edited}
        </>
      );
    case "RATING_LOGGED":
      return (
        <>
          rated {title}
          {stars}
          {edited}
        </>
      );
    case "REVIEW_LIKED":
      return item.tmdbId ? (
        <>
          liked {target}’s review of {title}
        </>
      ) : (
        <>
          liked {target}’s comment on {list}
        </>
      );
    case "LIST_CREATED":
      return <>created the list {list}</>;
    case "LIST_LIKED":
      return (
        <>
          liked the list {list} by {target}
        </>
      );
    case "LIST_COMMENTED":
      return (
        <>
          commented on {list} by {target}
          {edited}
        </>
      );
    default:
      return <>did something</>;
  }
}

const WEEKDAY = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "long",
});
const MONTH_DAY = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const FULL_DATE = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
  year: "numeric",
});

const clock = createStore<number | null>(() => Date.now(), {
  server: null,
  watch: (store) => {
    store.set(Date.now());
    const timer = window.setInterval(() => store.set(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  },
});

const useNow = (): number | null => useStore(clock);

function Age({ value }: { value: string }): string {
  const now = useNow();
  return now === null ? formatShortDate(value) : formatCompactAge(value, now);
}

function DayLabel({ day }: { day: string }): string {
  const now = useNow();
  const date = Date.parse(day);
  if (now === null) return FULL_DATE.format(date);
  const ago = Math.round((now - (now % DAY_MS) - date) / DAY_MS);
  if (ago === 0) return "Today";
  if (ago === 1) return "Yesterday";
  if (ago > 1 && ago < 7) return WEEKDAY.format(date);
  const sameYear =
    new Date(date).getUTCFullYear() === new Date(now).getUTCFullYear();
  return (sameYear ? MONTH_DAY : FULL_DATE).format(date);
}

function byDay(items: readonly ActivityItem[]) {
  const days: { items: ActivityItem[]; key: string }[] = [];
  for (const item of items) {
    const key = item.createdAt.slice(0, 10);
    const last = days[days.length - 1];
    if (last?.key === key) last.items.push(item);
    else days.push({ items: [item], key });
  }
  return days;
}

function Row({
  actor,
  item,
}: {
  actor: { displayName: string; username: string };
  item: ActivityItem;
}): JSX.Element {
  const kind = kindOf(item);
  const href = titleHref(item, actor.username);

  return (
    <li className="relative flex items-center gap-3 py-2" data-part="row">
      <span
        aria-hidden="true"
        className={cn(
          "center relative size-8 shrink-0 rounded-full bg-surface-raised ring-1 ring-border-strong ring-inset",
          kind.tone,
        )}
      >
        <Icon icon={kind.icon} size={14} />
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-body text-content-secondary">
          <span className="font-medium text-content">{actor.displayName}</span>{" "}
          {describe(item, actor.username)}
        </p>
        <p className="text-footnote text-content-tertiary tabular-nums">
          {kind.label}
          <span aria-hidden="true" className="mx-1">
            ·
          </span>
          <time className="tabular-nums" dateTime={item.createdAt}>
            <Age value={item.createdAt} />
          </time>
        </p>
      </div>

      {(item.tmdbId || item.series) && item.posterPath ? (
        <MediaCard
          className="w-8 shrink-0"
          fallbackIcon={
            item.series ? "solar:tv-bold" : "solar:clapperboard-play-bold"
          }
          fallbackIconSize={14}
          href={href ?? undefined}
          image={{
            sizes: "34px",
            src: tmdbImageUrl("poster", item.posterPath, "w92"),
            srcSet:
              tmdbImageSrcSet("poster", item.posterPath, ["w92", "w185"]) ??
              undefined,
          }}
          label={item.title ?? "Poster"}
          radius={RADIUS.thumb}
        />
      ) : null}
    </li>
  );
}

export function ActivityTimeline({
  actor,
  group,
  media,
  page,
}: {
  actor: { displayName: string; username: string };
  group: ActivityGroup;
  media: ActivityMedia;
  page: ActivityPage;
}): JSX.Element {
  const { hasMore, items, more, pending } = usePages({
    fallback: LOAD_MORE_FAILED,
    initial: page,
    load: (offset) =>
      loadActivityPage({
        group,
        media,
        offset: offset ?? 0,
        username: actor.username,
      }),
    name: "Profile page load",
  });

  return (
    <div className="flex flex-col gap-8">
      {byDay(items).map((day) => (
        <section className="flex flex-col gap-2" key={day.key}>
          <h3 className="text-caption tracking-label text-content-tertiary uppercase">
            <DayLabel day={day.key} />
          </h3>
          <ul className="relative before:absolute before:inset-y-3 before:left-[calc(--spacing(8)/2)] before:w-px before:bg-border-strong">
            {day.items.map((item) => (
              <Row actor={actor} item={item} key={item.id} />
            ))}
          </ul>
        </section>
      ))}

      {hasMore ? <ShowMore onClick={more} pending={pending} /> : null}
    </div>
  );
}

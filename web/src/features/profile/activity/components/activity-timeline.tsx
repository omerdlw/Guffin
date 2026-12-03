"use client";

import type { JSX, ReactNode } from "react";
import { accountTip, cn, DockLink, Icon, MediaCard } from "@/ui";
import { RADIUS } from "@/ui/tokens";
import { formatCompactAge, formatShortDate } from "@/features/account/model";
import { RatingStars } from "@/features/reviews/components/rating";
import { REVIEW_ICON } from "@/features/reviews/model";
import { tmdbImageSrcSet, tmdbImageUrl } from "@/infrastructure/tmdb/model";
import { DAY_MS } from "@/shared/format";
import { usePages } from "@/shared/pages";
import {
  accountHref,
  listHref,
  movieHref,
  movieReviewsHref,
  reviewHref,
} from "@/shared/site";
import { createStore } from "@/shared/store";
import { useStore } from "@/shared/use-store";
import { ShowMore } from "../../components/show-more";
import { LOAD_MORE_FAILED } from "../../model";
import { loadActivityPage } from "../actions";
import type { ActivityGroup, ActivityItem, ActivityPage } from "../model";

const STRONG =
  "font-medium text-ink underline decoration-transparent underline-offset-2 hover:decoration-current";

const KINDS: Record<string, { icon: string; label: string; tone: string }> = {
  LIKED_ADDED: { icon: "solar:heart-bold", label: "Like", tone: "text-liked" },
  LIST_COMMENTED: {
    icon: "solar:chat-round-bold",
    label: "Comment",
    tone: "text-ink-body",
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

const FALLBACK_KIND = {
  icon: "solar:bolt-bold",
  label: "Activity",
  tone: "text-ink-body",
};

function kindOf(item: ActivityItem) {
  if (item.type === "REVIEW_LIKED" && !item.tmdbId) {
    return { ...KINDS.REVIEW_LIKED, label: "Comment like" };
  }
  return KINDS[item.type] ?? FALLBACK_KIND;
}

function titleHref(item: ActivityItem, actor: string): string | null {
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
  const fallback = "a film";
  const title = href ? (
    <DockLink className={STRONG} href={href}>
      {item.title ?? fallback}
    </DockLink>
  ) : (
    <span className="font-medium text-ink">{item.title ?? fallback}</span>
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
      <span className="font-medium text-ink">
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
    <RatingStars className="ml-fib-1 inline-flex" rating={item.rating} />
  ) : null;
  const edited = item.edited ? (
    <span className="text-ink-muted"> · edited</span>
  ) : null;

  switch (item.type) {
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
    <li
      className="relative flex items-center gap-fib-3 py-fib-2"
      data-part="row"
    >
      <span
        aria-hidden="true"
        className={cn(
          "center relative size-fib-5 shrink-0 rounded-full bg-plate ring-1 ring-edge-hover ring-inset",
          kind.tone,
        )}
      >
        <Icon icon={kind.icon} size={14} />
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-fib-1">
        <p className="type-body text-ink-body">
          <span className="font-medium text-ink">{actor.displayName}</span>{" "}
          {describe(item, actor.username)}
        </p>
        <p className="type-meta text-ink-muted">
          {kind.label}
          <span aria-hidden="true" className="mx-fib-1">
            ·
          </span>
          <time className="tabular-nums" dateTime={item.createdAt}>
            <Age value={item.createdAt} />
          </time>
        </p>
      </div>

      {item.tmdbId && item.posterPath ? (
        <MediaCard
          className="w-fib-5 shrink-0"
          fallbackIcon="solar:clapperboard-play-bold"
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
          radius={RADIUS.mark}
        />
      ) : null}
    </li>
  );
}

export function ActivityTimeline({
  actor,
  group,
  page,
}: {
  actor: { displayName: string; username: string };
  group: ActivityGroup;
  page: ActivityPage;
}): JSX.Element {
  const { hasMore, items, more, pending } = usePages({
    fallback: LOAD_MORE_FAILED,
    initial: page,
    load: (offset) =>
      loadActivityPage({
        group,
        offset: offset ?? 0,
        username: actor.username,
      }),
    name: "Profile page load",
  });

  return (
    <div className="flex flex-col gap-fib-5">
      {byDay(items).map((day) => (
        <section className="flex flex-col gap-fib-2" key={day.key}>
          <h3 className="type-label tracking-label text-ink-muted uppercase">
            <DayLabel day={day.key} />
          </h3>
          <ul className="relative before:absolute before:inset-y-fib-3 before:left-[calc(var(--spacing-fib-5)/2)] before:w-px before:bg-line">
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

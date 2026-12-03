import type { CSSProperties, JSX, ReactNode } from "react";
import { Carousel, cn, DockLink, Icon, MediaCard } from "@/ui";
import { DEAL_ITEM, FLOAT, PROFILE_HERO, RADIUS, TONE } from "@/ui/tokens";
import { FAVORITES_MAX, type PublicAccount } from "@/features/account/model";
import { MoviePosterLink } from "@/features/movie/components/stage";
import { RatingStars, Star } from "@/features/reviews/components/rating";
import { isRated, REVIEW_ICON } from "@/features/reviews/model";
import { tmdbImageSrcSet, tmdbImageUrl } from "@/infrastructure/tmdb/model";
import { formatWhole, pluralize } from "@/shared/format";
import { accountHref, movieHref, reviewHref } from "@/shared/site";
import { ActivityCalendar } from "../../activity/components/activity-calendar";
import { ListsShelf } from "../../lists/components/lists-shelf";
import { ProfileHeader, ProfilePart } from "../../motion";
import type { ProfileNumbers } from "../../queries";
import { ReviewsList } from "../../reviews/components/reviews-list";
import type { ReviewSummary } from "../../reviews/model";
import type { OverviewTitle, ProfileOverview, RecentTitle } from "../queries";

const POSTER_SIZES = "(min-width: 768px) 22vw, 30vw";

function Section({
  children,
  className,
  name,
}: {
  children: ReactNode;
  className?: string;
  name: string;
}): JSX.Element {
  return (
    <section
      className={cn("flex w-full min-w-0 flex-col", className)}
      data-section={name}
    >
      {children}
    </section>
  );
}

function asMovie(item: OverviewTitle) {
  return {
    id: item.tmdbId,
    posterPath: item.posterPath,
    title: item.title,
    year: item.year ? Number(item.year) : null,
  };
}

function Favorites({
  href,
  isOwner,
  items,
}: {
  href: string;
  isOwner: boolean;
  items: OverviewTitle[];
}): JSX.Element | null {
  if (items.length === 0 && !isOwner) return null;
  const open = isOwner ? FAVORITES_MAX - items.length : 0;

  return (
    <Section name="favorites">
      <ProfileHeading
        href={isOwner ? href : undefined}
        more="Edit"
        title="Favorite films"
      />
      <ol className={PROFILE_HERO.favorites}>
        {items.map((item, index) => (
          <ProfilePart
            as="li"
            className="min-w-0"
            index={index}
            key={item.tmdbId}
            name="favorite"
          >
            <MoviePosterLink
              movie={asMovie(item)}
              radius={RADIUS.card}
              sizes="(min-width: 1024px) 190px, 20vw"
            />
          </ProfilePart>
        ))}
        {Array.from({ length: open }, (_, slot) => (
          <ProfilePart
            as="li"
            className="min-w-0"
            index={items.length + slot}
            key={`open-${slot}`}
            name="favorite"
          >
            <DockLink
              aria-label="Pin a favorite from your likes"
              className="center aspect-poster rounded-card border border-dashed border-edge-hover text-ink-faint hover:border-edge-focus hover:text-ink-muted"
              href={href}
            >
              <Icon icon="solar:add-bold" size={20} />
            </DockLink>
          </ProfilePart>
        ))}
      </ol>
    </Section>
  );
}

function RecentTile({
  item,
  username,
}: {
  item: RecentTitle;
  username: string;
}): JSX.Element {
  const label = item.year ? `${item.title} (${item.year})` : item.title;
  const marks = isRated(item.rating) || item.liked || item.hasReview;

  return (
    <li className="min-w-0" data-part="tile">
      <MediaCard
        fallbackIcon="solar:clapperboard-play-bold"
        fallbackIconSize={20}
        href={
          item.hasReview
            ? reviewHref(item.tmdbId, username)
            : movieHref(item.tmdbId)
        }
        image={{
          sizes: "(min-width: 1024px) 160px, 30vw",
          src: tmdbImageUrl("poster", item.posterPath, "w342"),
          srcSet:
            tmdbImageSrcSet("poster", item.posterPath, ["w185", "w342"]) ??
            undefined,
        }}
        label={label}
        overlay={
          marks ? (
            <span
              className={cn(
                FLOAT,
                "liquid-clear pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center px-fib-3 py-fib-3 [--rated-off:var(--rated-off-glass)]",
                item.tint
                  ? "liquid-poster"
                  : "[--liquid-tint:var(--liquid-tint-pure)]",
              )}
              style={
                {
                  "--poster": item.tint ?? undefined,
                  borderRadius: RADIUS.card,
                } as CSSProperties
              }
            >
              <span className="flex items-center gap-fib-2 text-ink-muted">
                {isRated(item.rating) ? (
                  <RatingStars rating={item.rating} size={14} />
                ) : null}
                {item.liked ? (
                  <Icon
                    aria-label="Liked"
                    className="text-liked"
                    icon="solar:heart-bold"
                    size={14}
                  />
                ) : null}
                {item.hasReview ? (
                  <Icon aria-label="Reviewed" icon={REVIEW_ICON} size={14} />
                ) : null}
              </span>
            </span>
          ) : undefined
        }
        radius={RADIUS.card}
        tooltip={label}
      />
    </li>
  );
}

function Recent({
  href,
  items,
  username,
}: {
  href: string;
  items: RecentTitle[];
  username: string;
}): JSX.Element | null {
  if (items.length === 0) return null;
  return (
    <Section name="recent">
      <ProfileHeading href={href} more="All" title="Recently watched" />
      <ul className="grid grid-cols-3 gap-fib-2 sm:grid-cols-6 sm:gap-fib-3">
        {items.map((item) => (
          <RecentTile item={item} key={item.tmdbId} username={username} />
        ))}
      </ul>
    </Section>
  );
}

function Watchlist({
  href,
  items,
  total,
}: {
  href: string;
  items: OverviewTitle[];
  total: number;
}): JSX.Element | null {
  if (items.length === 0) return null;
  return (
    <Section name="watchlist">
      <ProfileHeading
        href={href}
        more={total > items.length ? `All ${formatWhole(total)}` : "All"}
        title="Watchlist"
      />
      <Carousel
        arrowClassName={TONE.arrows}
        deal="poster"
        itemClassName={DEAL_ITEM}
        label="Watchlist"
        part="slide"
      >
        {items.map((item) => (
          <MoviePosterLink
            key={item.tmdbId}
            movie={asMovie(item)}
            radius={RADIUS.card}
            sizes={POSTER_SIZES}
          />
        ))}
      </Carousel>
    </Section>
  );
}

function Ratings({
  className,
  href,
  summary,
}: {
  className?: string;
  href: string;
  summary: ReviewSummary;
}): JSX.Element {
  const peak = Math.max(1, ...summary.distribution);
  const average = summary.average ?? 0;

  return (
    <Section className={className} name="ratings">
      <ProfileHeading href={href} more="All" title="Ratings" />
      <div className="flex flex-col gap-fib-4">
        <div className="flex items-end justify-between gap-fib-3">
          <span className="font-zuume type-display-sm leading-none font-bold text-ink tabular-nums">
            {average.toFixed(1)}
          </span>
          <span className="flex flex-col items-end gap-fib-1 pb-1">
            <RatingStars rating={Math.round(average * 2) / 2} size={12} />
            <span className="type-meta text-ink-muted tabular-nums">
              {pluralize(summary.rated, "rating")}
            </span>
          </span>
        </div>
        <figure
          aria-label="How the ratings spread, half a star to five"
          className="flex flex-col gap-fib-2"
        >
          <ol className="flex h-fib-7 items-end gap-0.5">
            {summary.distribution.map((total, step) => (
              <li
                className={cn(
                  "flex-1 rounded-t-mark",
                  total > 0 ? "bg-rated" : "bg-fill",
                )}
                data-part="bar"
                key={step}
                style={{ height: `${Math.max(6, (total / peak) * 100)}%` }}
                title={`${(step + 1) / 2} stars: ${total}`}
              />
            ))}
          </ol>
          <span className="flex items-center justify-between">
            <Star fill={0.5} size={10} />
            <RatingStars rating={5} size={8} />
          </span>
        </figure>
      </div>
    </Section>
  );
}

export function ProfileOverviewView({
  account,
  isOwner,
  numbers,
  overview,
  signedIn,
}: {
  account: PublicAccount;
  isOwner: boolean;
  numbers: ProfileNumbers;
  overview: ProfileOverview;
  signedIn: boolean;
}): JSX.Element {
  const base = accountHref(account.username);
  const link = (path: string) => `${base}/${path}`;
  const { favorites, lists, recent, reviews, summary, watchlist } = overview;
  const rated = summary.rated > 0;
  const { thisYear } = numbers.stats;

  return (
    <div className="flex flex-col gap-fib-6">
      <Favorites href={link("likes")} isOwner={isOwner} items={favorites} />

      <ActivityCalendar
        days={numbers.activity}
        heading={
          <ProfileHeading
            aside={
              thisYear > 0
                ? `${pluralize(thisYear, "film")} this year`
                : undefined
            }
            title="The year"
          />
        }
      />

      <Recent
        href={link("activity")}
        items={recent}
        username={account.username}
      />

      <Watchlist
        href={link("watchlist")}
        items={watchlist}
        total={numbers.stats.watchlist}
      />

      {reviews.length > 0 || rated ? (
        <div
          className={cn(
            "grid gap-fib-6",
            reviews.length > 0 && rated && "md:grid-cols-[minmax(0,1fr)_15rem]",
          )}
        >
          {reviews.length > 0 ? (
            <Section name="reviews">
              <ProfileHeading
                href={link("reviews?kind=written")}
                more={
                  summary.written > reviews.length
                    ? `All ${formatWhole(summary.written)}`
                    : "All"
                }
                title="Recent reviews"
              />
              <ReviewsList
                isOwner={isOwner}
                kind="written"
                page={{ items: reviews, next: null }}
                signedIn={signedIn}
                sort="newest"
                username={account.username}
              />
            </Section>
          ) : null}
          {rated ? (
            <Ratings
              className={reviews.length > 0 ? undefined : "sm:max-w-sm"}
              href={link("reviews?kind=ratings")}
              summary={summary}
            />
          ) : null}
        </div>
      ) : null}

      {lists.length > 0 ? (
        <Section name="lists">
          <ProfileHeading
            href={link("lists")}
            more={
              numbers.stats.lists > lists.length
                ? `All ${formatWhole(numbers.stats.lists)}`
                : "All"
            }
            title="Lists"
          />
          <ListsShelf
            empty={null}
            isOwner={false}
            page={{ items: lists, next: null }}
            query=""
            sort="updated"
            username={account.username}
          />
        </Section>
      ) : null}
    </div>
  );
}

const MORE = cn(
  TONE.label,
  "inline-flex items-center gap-1 text-ink-muted tabular-nums hover:text-ink",
);

const ASIDE = cn(TONE.label, "text-ink-muted tabular-nums");

function ProfileHeading({
  aside,
  href,
  more,
  title,
}: {
  aside?: ReactNode;
  href?: string;
  more?: string;
  title: string;
}): JSX.Element {
  return (
    <ProfileHeader
      actions={
        href && more ? (
          <DockLink className={MORE} href={href}>
            {more}
            <Icon icon="solar:alt-arrow-right-linear" size={12} />
          </DockLink>
        ) : aside ? (
          <span className={ASIDE}>{aside}</span>
        ) : undefined
      }
      nameClassName={`min-w-0 ${TONE.label} text-ink-body`}
      part="header"
      title={title}
    />
  );
}

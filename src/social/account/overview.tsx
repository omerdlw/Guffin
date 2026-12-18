import type { CSSProperties, JSX, ReactNode } from "react";
import { cn, POSTER_TINT, RADIUS, TONE } from "@/design/tokens";
import { ACCOUNT_HERO } from "@/social/account/classes";
import { FAVORITES_MAX, type PublicAccount } from "@/social/account/model";
import { RatingStars, Star } from "@/social/reviews/rating";
import { isRated, REVIEW_ICON } from "@/social/reviews/model";
import { tmdbImageSrcSet, tmdbImageUrl } from "@/lib/tmdb";
import { formatWhole, pluralize } from "@/lib/format";
import { accountHref, movieHref, reviewHref } from "@/lib/site";
import { ActivityCalendar } from "./activity";
import { ListsShelf } from "@/social/lists/shelf";
import { AccountHeader, AccountPart } from "./theme";
import type {
  OverviewTitle,
  AccountNumbers,
  AccountOverview,
  RecentTitle,
} from "./queries";
import { ReviewsList } from "@/social/reviews/feed";
import type { ReviewSummary } from "@/social/reviews/model";
import { DockLink } from "@/design/dock/link";
import { Icon } from "@/design/primitives/icon";
import { MediaCard, MoviePosterLink } from "@/design/primitives/media-card";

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
      <AccountHeading
        href={isOwner ? href : undefined}
        more="Edit"
        title="Favorite films"
      />
      <ol className={ACCOUNT_HERO.favorites}>
        {items.map((item, index) => (
          <AccountPart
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
          </AccountPart>
        ))}
        {Array.from({ length: open }, (_, slot) => (
          <AccountPart
            as="li"
            className="min-w-0"
            index={items.length + slot}
            key={`open-${slot}`}
            name="favorite"
          >
            <DockLink
              aria-label="Pin a favorite from your likes"
              className="center aspect-poster rounded-card border border-dashed border-border-strong text-content-quaternary hover:text-content-tertiary"
              href={href}
            >
              <Icon icon="solar:add-bold" size={20} />
            </DockLink>
          </AccountPart>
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
                "glass-lens [--glass-shadow:0_0_transparent] pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center px-3 py-3",
                item.tint ? POSTER_TINT : "[--glass-tint:transparent]",
              )}
              data-glass-text=""
              style={
                {
                  "--poster": item.tint ?? undefined,
                  borderRadius: RADIUS.card,
                } as CSSProperties
              }
            >
              <span className="flex items-center gap-2 text-content-tertiary">
                {isRated(item.rating) ? (
                  <RatingStars
                    offClassName="bg-content/30"
                    rating={item.rating}
                    size={14}
                  />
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
      <AccountHeading href={href} more="All" title="Recently watched" />
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3">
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
      <AccountHeading
        href={href}
        more={total > items.length ? `All ${formatWhole(total)}` : "All"}
        title="Watchlist"
      />
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3">
        {items.map((item) => (
          <li className="min-w-0" key={item.tmdbId}>
            <MoviePosterLink
              movie={asMovie(item)}
              radius={RADIUS.card}
              sizes={POSTER_SIZES}
            />
          </li>
        ))}
      </ul>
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
      <AccountHeading href={href} more="All" title="Ratings" />
      <div className="flex flex-col gap-5">
        <div className="flex items-end justify-between gap-3">
          <span className="font-zuume text-figure text-content tabular-nums">
            {average.toFixed(1)}
          </span>
          <span className="flex flex-col items-end gap-1 pb-1">
            <RatingStars rating={Math.round(average * 2) / 2} size={12} />
            <span className="text-footnote text-content-tertiary tabular-nums">
              {pluralize(summary.rated, "rating")}
            </span>
          </span>
        </div>
        <figure
          aria-label="How the ratings spread, half a star to five"
          className="flex flex-col gap-2"
        >
          <ol className="flex h-22 items-end gap-0.5">
            {summary.distribution.map((total, step) => (
              <li
                className={cn(
                  "flex-1 origin-bottom rounded-t-mark",
                  total > 0 ? "bg-rated" : "bg-fill",
                )}
                data-part="bar"
                key={step}
                style={
                  {
                    "--i": step,
                    height: `${Math.max(6, (total / peak) * 100)}%`,
                  } as CSSProperties
                }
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

export function AccountOverviewView({
  account,
  isOwner,
  numbers,
  overview,
  signedIn,
}: {
  account: PublicAccount;
  isOwner: boolean;
  numbers: AccountNumbers;
  overview: AccountOverview;
  signedIn: boolean;
}): JSX.Element {
  const base = accountHref(account.username);
  const link = (path: string) => `${base}/${path}`;
  const { favorites, lists, recent, reviews, summary, watchlist } = overview;
  const rated = summary.rated > 0;
  const { thisYear } = numbers.stats;

  return (
    <div className="flex flex-col gap-14">
      <Favorites href={link("likes")} isOwner={isOwner} items={favorites} />

      <ActivityCalendar
        days={numbers.activity}
        heading={
          <AccountHeading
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
            "grid gap-14",
            reviews.length > 0 && rated && "md:grid-cols-[minmax(0,1fr)_15rem]",
          )}
        >
          {reviews.length > 0 ? (
            <Section name="reviews">
              <AccountHeading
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
          <AccountHeading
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
            kind="movie"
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
  "inline-flex items-center gap-1 text-content-tertiary tabular-nums hover:text-content",
);

const ASIDE = cn(TONE.label, "text-content-tertiary tabular-nums");

export function AccountHeading({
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
    <AccountHeader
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
      nameClassName={`min-w-0 ${TONE.label} text-content-secondary`}
      part="header"
      title={title}
    />
  );
}

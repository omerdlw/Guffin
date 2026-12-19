"use client";

import { type CSSProperties, type JSX, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { usePages } from "@omerdlw/base-framework/notification";
import {
  ACCOUNT_SHELF,
  ACCOUNT_SHELF_SIZES,
  cn,
  POSTER_TINT,
  RADIUS,
  TONES,
} from "@/design/tokens";
import { Icon } from "@/design/primitives/icon";
import { RatingStars, Star } from "@/social/reviews/rating";
import { REVIEW_ROW, ReviewCard, ReviewMeta } from "@/social/reviews/card";
import { ReviewActions } from "@/social/reviews/controls";
import { isRated } from "@/social/reviews/model";
import { tmdbImageSrcSet, tmdbImageUrl } from "@/lib/tmdb";
import { Figure } from "@/motion/choreography/stage";
import { reviewHref } from "@/lib/site";
import { LOAD_MORE_FAILED, SORT_PARAM } from "@/social/account/model";
import { loadReviewsPage } from "./actions";
import {
  KIND_PARAM,
  type AccountReview,
  REVIEW_KINDS,
  REVIEW_SORTS,
  type ReviewKind,
  type ReviewSort,
  type ReviewsPage,
  type ReviewSummary,
} from "./model";
import { ShowMore } from "@/social/pagination";
import { MediaCard } from "@/design/primitives/media-card";
import { Select } from "@/design/primitives/select";
import { Toggle } from "@/design/primitives/toggle";

const CHIP =
  "liquid-touch center h-control-sm rounded-full px-3 text-body font-medium whitespace-nowrap";

const SORT_OPTIONS = (Object.keys(REVIEW_SORTS) as ReviewSort[]).map(
  (value) => ({ label: REVIEW_SORTS[value], value }),
);

export function ReviewsSummary({
  summary,
}: {
  summary: ReviewSummary;
}): JSX.Element {
  const peak = Math.max(1, ...summary.distribution);
  const parts = [
    { count: summary.written, noun: "review" },
    { count: summary.rated, noun: "rating" },
  ];

  return (
    <header
      className="flex flex-wrap items-end justify-between gap-5"
      data-part="header"
    >
      <p className="flex flex-wrap items-center gap-x-2 text-footnote text-content-tertiary tabular-nums">
        {parts.map((part, index) => (
          <span key={part.noun}>
            {index > 0 ? (
              <span aria-hidden="true" className="mr-2 text-content-quaternary">
                ·
              </span>
            ) : null}
            <Figure text={part.count.toLocaleString("en-US")} />{" "}
            {part.count === 1 ? part.noun : `${part.noun}s`}
          </span>
        ))}
        {summary.average !== null ? (
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="mr-1 text-content-quaternary">
              ·
            </span>
            <Star fill={1} size={11} />
            <Figure text={summary.average.toFixed(1)} /> average
          </span>
        ) : null}
      </p>
      {summary.rated > 0 ? (
        <figure
          aria-label="How the ratings spread, half a star to five"
          className="flex items-end gap-2"
          data-part="spread"
        >
          <Star fill={0.5} size={10} />
          <ol className="flex h-14 items-end gap-0.5">
            {summary.distribution.map((total, step) => (
              <li
                className={cn(
                  "w-2 origin-bottom rounded-t-mark",
                  total > 0 ? "bg-rated" : "bg-fill",
                )}
                data-part="bar"
                key={step}
                style={
                  {
                    "--i": step,
                    height: `${Math.max(8, (total / peak) * 100)}%`,
                  } as CSSProperties
                }
                title={`${(step + 1) / 2} stars: ${total}`}
              />
            ))}
          </ol>
          <RatingStars rating={5} size={10} />
        </figure>
      ) : null}
    </header>
  );
}

export function ReviewsFilters({
  base,
  kind,
  sort,
}: {
  base: string;
  kind: ReviewKind;
  sort: ReviewSort;
}): JSX.Element {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [chosen, setChosen] = useState({ kind, sort });
  const [served, setServed] = useState({ kind, sort });
  if (served.kind !== kind || served.sort !== sort) {
    setServed({ kind, sort });
    setChosen({ kind, sort });
  }

  const go = (next: { kind: ReviewKind; sort: ReviewSort }) => {
    if (next.kind === chosen.kind && next.sort === chosen.sort) return;
    setChosen(next);
    const query = new URLSearchParams();
    if (next.kind !== "all") query.set(KIND_PARAM, next.kind);
    if (next.sort !== "newest") query.set(SORT_PARAM, next.sort);
    const search = query.toString();
    const href = search ? `${base}?${search}` : base;
    startTransition(() => router.replace(href, { scroll: false }));
  };

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3"
      data-part="filters"
    >
      <nav aria-label="Kinds of review" className="flex flex-wrap gap-1">
        {(Object.keys(REVIEW_KINDS) as ReviewKind[]).map((key) => (
          <Toggle
            pressed={key === chosen.kind}
            className={cn(
              CHIP,
              key === chosen.kind
                ? TONES.accent
                : "text-content-tertiary hover:bg-fill hover:text-content",
            )}
            key={key}
            onClick={() => go({ ...chosen, kind: key })}
          >
            {REVIEW_KINDS[key]}
          </Toggle>
        ))}
      </nav>
      <Select
        ariaLabel="Order"
        className="w-40"
        onChange={(value) => go({ ...chosen, sort: value as ReviewSort })}
        options={SORT_OPTIONS}
        shape="pill"
        size="sm"
        value={chosen.sort}
      />
    </div>
  );
}

function RatingTile({
  review,
  username,
}: {
  review: AccountReview;
  username: string;
}): JSX.Element {
  const label = review.title;

  return (
    <li data-part="tile">
      <MediaCard
        fallbackIcon="solar:clapperboard-play-bold"
        fallbackIconSize={20}
        href={reviewHref(review.tmdbId, username)}
        image={{
          sizes: ACCOUNT_SHELF_SIZES,
          src: tmdbImageUrl("poster", review.posterPath, "w342"),
          srcSet:
            tmdbImageSrcSet("poster", review.posterPath, ["w185", "w342"]) ??
            undefined,
        }}
        label={review.year ? `${label} (${review.year})` : label}
        overlay={
          <span
            className={cn(
              "glass-lens [--glass-shadow:0_0_transparent] pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 px-3 py-3 text-center",
              review.tint ? POSTER_TINT : "[--glass-tint:transparent]",
            )}
            data-glass-text=""
            style={
              {
                "--poster": review.tint ?? undefined,
                borderRadius: RADIUS.thumb,
              } as CSSProperties
            }
          >
            <span className="w-full truncate text-body font-semibold text-content">
              {label}
            </span>
            <span className="flex items-center gap-2">
              {isRated(review.rating) ? (
                <RatingStars
                  offClassName="bg-content/30"
                  rating={review.rating}
                  size={16}
                />
              ) : null}
              {review.filmLiked ? (
                <Icon
                  aria-label="Liked"
                  className="text-liked"
                  icon="solar:heart-bold"
                  size={14}
                />
              ) : null}
            </span>
          </span>
        }
        radius={RADIUS.thumb}
      />
    </li>
  );
}

function Row({
  isOwner,
  review,
  signedIn,
  username,
}: {
  isOwner: boolean;
  review: AccountReview;
  signedIn: boolean;
  username: string;
}): JSX.Element {
  const href = reviewHref(review.tmdbId, username);

  return (
    <li className={REVIEW_ROW} data-part="review">
      <ReviewCard
        actions={
          <ReviewActions
            id={review.id}
            isOwner={isOwner}
            liked={review.liked}
            likesCount={review.likesCount}
            quietZero
            signedIn={signedIn}
          />
        }
        content={review.content}
        date={review.updatedAt}
        href={href}
        isSpoiler={review.isSpoiler}
        lead={
          <MediaCard
            fallbackIcon="solar:clapperboard-play-bold"
            fallbackIconSize={16}
            href={href}
            image={{
              sizes: "72px",
              src: tmdbImageUrl("poster", review.posterPath, "w185"),
              srcSet:
                tmdbImageSrcSet("poster", review.posterPath, ["w92", "w185"]) ??
                undefined,
            }}
            label={
              review.year ? `${review.title} (${review.year})` : review.title
            }
            radius={RADIUS.thumb}
          />
        }
        meta={
          <>
            {review.year ? <ReviewMeta meta>{review.year}</ReviewMeta> : null}
          </>
        }
        rating={review.rating}
        stars={
          isRated(review.rating) || review.filmLiked ? (
            <span
              className="inline-flex shrink-0 items-center gap-2"
              data-part="star"
            >
              {isRated(review.rating) ? (
                <RatingStars rating={review.rating} size={14} />
              ) : null}
              {review.filmLiked ? (
                <Icon
                  aria-label="Liked"
                  className="text-liked"
                  icon="solar:heart-bold"
                  size={14}
                />
              ) : null}
            </span>
          ) : null
        }
        title={review.title}
      />
    </li>
  );
}

export function ReviewsList({
  isOwner,
  kind,
  page,
  signedIn,
  sort,
  username,
}: {
  isOwner: boolean;
  kind: ReviewKind;
  page: ReviewsPage;
  signedIn: boolean;
  sort: ReviewSort;
  username: string;
}): JSX.Element {
  const { hasMore, items, more, pending } = usePages({
    fallback: LOAD_MORE_FAILED,
    initial: page,
    load: (offset) =>
      loadReviewsPage({
        kind,
        offset: offset ?? 0,
        sort,
        username,
      }),
    name: "Profile page load",
  });

  return (
    <div className="flex flex-col gap-8">
      {kind === "ratings" ? (
        <ul className={ACCOUNT_SHELF}>
          {items.map((review) => (
            <RatingTile key={review.id} review={review} username={username} />
          ))}
        </ul>
      ) : (
        <ul className="flex flex-col">
          {items.map((review) => (
            <Row
              isOwner={isOwner}
              key={review.id}
              review={review}
              signedIn={signedIn}
              username={username}
            />
          ))}
        </ul>
      )}
      {hasMore ? <ShowMore onClick={more} pending={pending} /> : null}
    </div>
  );
}

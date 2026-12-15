"use client";

import type { JSX } from "react";
import { RADIUS, TONE } from "@/design/tokens";
import { RatingStars } from "@/social/reviews/rating";
import { REVIEW_ROW, ReviewCard, ReviewMeta } from "@/social/reviews/card";
import { tmdbImageSrcSet, tmdbImageUrl } from "@/lib/tmdb";
import { formatCompact, formatRelativeTime } from "@/lib/format";
import { reviewHref, seriesHref, titleHref } from "@/lib/site";
import { type HomeReview, TEXT_LINK_CLASS } from "./model";
import { HomePart, HomeSection, HomeText } from "./theme";
import { Chapter, MemberLink, TitleName, TitlePoster } from "./parts";
import { DockLink } from "@/design/dock/link";
import { Icon } from "@/design/primitives/icon";
import { Image } from "@/design/primitives/image";

const LEAD_REVIEW_LENGTH = 320;

/** A film review opens in place on its film; a series review opens the series. */
const reviewLink = (review: HomeReview) =>
  review.subject.media === "movie"
    ? reviewHref(review.subject.id, review.author.username)
    : seriesHref(review.subject.id);

function Byline({ review }: { review: HomeReview }): JSX.Element {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 text-body">
      <MemberLink member={review.author} />
      {review.rating ? (
        <span className="flex shrink-0">
          <RatingStars rating={review.rating} size={12} />
        </span>
      ) : null}
      <time
        className="shrink-0 text-footnote text-content-tertiary"
        dateTime={review.createdAt}
      >
        {formatRelativeTime(review.createdAt)}
      </time>
    </div>
  );
}

function Likes({ count }: { count: number }): JSX.Element | null {
  if (count <= 0) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-footnote text-content-tertiary tabular-nums">
      <HomePart className="inline-flex" name="heart">
        <Icon className="text-liked" icon="solar:heart-bold" size={13} />
      </HomePart>
      {formatCompact(count)}
    </span>
  );
}

/* The sizes below pick the still; without a set they had nothing to pick. */
const LEAD_WIDTHS = ["w780", "w1280"] as const;

function Lead({ review }: { review: HomeReview }): JSX.Element {
  const { subject } = review;
  const still = tmdbImageUrl("backdrop", subject.backdropPath, "w1280");
  const stills = tmdbImageSrcSet("backdrop", subject.backdropPath, LEAD_WIDTHS);

  return (
    <article className="flex min-w-0 flex-col gap-8">
      <HomePart className="on-media" name="cover">
        {still ? (
          <DockLink
            aria-label={subject.title}
            className="cine-card relative block aspect-video overflow-hidden rounded-panel bg-surface-raised cut-whole"
            href={titleHref(subject.media, subject.id)}
            data-slot="frame"
          >
            <Image
              alt=""
              className="object-cover"
              sizes="(min-width: 1024px) 640px, 100vw"
              src={still}
              srcSet={stills ?? undefined}
              wrapperClassName="absolute inset-0"
            />
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-linear-to-t from-surface/90 via-surface/20 to-transparent"
            />
            <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 sm:p-6">
              <span className="flex min-w-0 flex-col gap-1">
                <span className={`${TONE.label} text-content-tertiary`}>
                  Review of
                </span>
                <span className="truncate font-zuume text-figure text-content uppercase">
                  {subject.title}
                </span>
              </span>
              {subject.year ? (
                <span className="shrink-0 text-body text-content-tertiary tabular-nums">
                  {subject.year}
                </span>
              ) : null}
            </span>
          </DockLink>
        ) : (
          <div className="flex items-end gap-5">
            <div className="w-24 shrink-0">
              <TitlePoster radius={RADIUS.card} sizes="96px" title={subject} />
            </div>
            <TitleName className="text-title" title={subject} />
          </div>
        )}
      </HomePart>
      <blockquote className="flex flex-col gap-6">
        <HomeText
          as="p"
          className="line-clamp-8 max-w-measure-narrow font-serif text-heading font-normal text-pretty text-content sm:line-clamp-6"
          part="lead"
          text={`“${review.content}”`}
        />
        <HomePart
          className="flex flex-wrap items-center gap-x-6 gap-y-3"
          name="byline"
        >
          <Byline review={review} />
          <Likes count={review.likes} />
          <DockLink
            className={`text-footnote font-medium text-content-secondary hover:text-content ${TEXT_LINK_CLASS}`}
            href={reviewLink(review)}
          >
            Read review
          </DockLink>
        </HomePart>
      </blockquote>
    </article>
  );
}

function Brief({
  index,
  review,
}: {
  index: number;
  review: HomeReview;
}): JSX.Element {
  const { author, subject } = review;
  const href = reviewLink(review);
  return (
    <HomePart as="li" className={REVIEW_ROW} index={index} name="review">
      <ReviewCard
        actions={
          <span className="flex items-center gap-5">
            <Likes count={review.likes} />
            <DockLink
              className={`text-footnote font-medium text-content-tertiary hover:text-content ${TEXT_LINK_CLASS}`}
              href={href}
            >
              Read
            </DockLink>
          </span>
        }
        actionsInset={false}
        clamp
        content={review.content}
        date={review.createdAt}
        dateLabel={formatRelativeTime(review.createdAt)}
        href={titleHref(subject.media, subject.id)}
        lead={<TitlePoster radius={RADIUS.tile} sizes="72px" title={subject} />}
        byline={
          <MemberLink
            className="min-w-0 text-footnote font-medium"
            member={author}
            size={16}
          />
        }
        meta={
          subject.year ? <ReviewMeta meta>{subject.year}</ReviewMeta> : null
        }
        rating={review.rating}
        title={subject.title}
      />
    </HomePart>
  );
}

function pickLead(reviews: HomeReview[]): HomeReview {
  return (
    reviews.find(
      (review) =>
        review.subject.backdropPath &&
        review.content.length <= LEAD_REVIEW_LENGTH,
    ) ??
    reviews.find((review) => review.content.length <= LEAD_REVIEW_LENGTH) ??
    reviews[0]!
  );
}

export function HomeReviews({
  reviews,
}: {
  reviews: HomeReview[];
}): JSX.Element | null {
  if (reviews.length === 0) return null;
  const lead = pickLead(reviews);
  const rest = reviews.filter((review) => review !== lead).slice(0, 3);

  return (
    <HomeSection className="flex w-full flex-col" cue="reviews">
      <Chapter chapter="review" />
      <div className="grid grid-cols-1 gap-x-16 gap-y-14 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Lead review={lead} />
        {rest.length > 0 ? (
          <ul className="flex flex-col">
            {rest.map((review, index) => (
              <Brief index={index} key={review.id} review={review} />
            ))}
          </ul>
        ) : null}
      </div>
    </HomeSection>
  );
}

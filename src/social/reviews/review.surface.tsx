"use client";

import { type JSX, useState } from "react";
import { useDockActions } from "@omerdlw/base-framework/dock";
import { globalEvents } from "@omerdlw/base-framework/events";
import { useGlobalEvent } from "@omerdlw/base-framework/hooks";
import { cn } from "@/design/tokens";
import { SOCIAL_EVENTS } from "@/social/follows/model";
import { tmdbImageUrl } from "@/lib/tmdb";
import { formatShortDate } from "@/lib/format";
import { useLoad } from "@/lib/hooks";
import { accountHref, movieHref, movieReviewsHref } from "@/lib/site";
import { safetySurface } from "@/social/surfaces";
import { getMemberReviewAction } from "./actions";
import { RatingStars } from "./rating";
import { ReviewReplies } from "./replies";
import { ReviewActions, ReviewBody } from "./controls";
import { isRated, type MovieReview, REVIEW_EVENTS, REVIEW_ICON } from "./model";
import { Avatar } from "@/design/primitives/avatar";
import { defineSurface } from "@/design/dock/define";
import { DockLink } from "@/design/dock/link";
import { SurfaceHeader, SurfaceHeaderAction } from "@/design/dock/header";
import { Icon } from "@/design/primitives/icon";
import { Image } from "@/design/primitives/image";
import {
  rowVariants,
  SURFACE_META,
  SURFACE_PANEL,
  SURFACE_POSTER,
  SURFACE_SCROLL,
  SURFACE_STACK,
  SURFACE_TEXT,
  SURFACE_TILE_INNER,
  SURFACE_TITLE,
  SurfaceLoading,
  SurfaceNote,
  SurfacePart,
  SurfaceStage,
  SurfaceSwap,
} from "@/design/dock/surface";

export interface ReviewTarget {
  tmdbId: number;
  username: string;
}

interface Film {
  posterPath: string | null;
  title: string;
  year: number | null;
}

const REVIEW_SURFACE_WIDTH = 560;

export const reviewSurface = defineSurface<{ target: ReviewTarget }>({
  component: ReviewSurface,
  description: ({ target }) => `@${target.username}`,
  icon: REVIEW_ICON,
  title: "Review",
  width: REVIEW_SURFACE_WIDTH,
});

function useMemberReview({ tmdbId, username }: ReviewTarget) {
  const [version, setVersion] = useState(0);
  useGlobalEvent<{ reason?: string }>(REVIEW_EVENTS.CHANGE, (payload) => {
    if (payload?.reason !== "like") setVersion((current) => current + 1);
  });
  return useLoad(
    `${tmdbId}:${username}:${version}`,
    () => getMemberReviewAction(tmdbId, username),
    {
      fallback: "Couldn't load this review. Please try again",
      name: "Review surface",
      stale: true,
    },
  );
}

function Note(props: {
  description?: string;
  icon: string;
  title: string;
}): JSX.Element {
  return (
    <SurfacePart name="note">
      <SurfaceNote {...props} />
    </SurfacePart>
  );
}

function FilmRow({ film, id }: { film: Film; id: number }): JSX.Element {
  const poster = tmdbImageUrl("poster", film.posterPath, "w154");
  return (
    <DockLink
      className={rowVariants({ className: "pr-6" })}
      href={movieHref(id)}
    >
      <span
        className={cn(
          SURFACE_POSTER,
          SURFACE_TILE_INNER,
          "relative bg-surface-raised",
        )}
      >
        {poster ? (
          <Image alt="" className="object-cover" sizes="40px" src={poster} />
        ) : null}
      </span>
      <span className={SURFACE_TEXT}>
        <span className={SURFACE_TITLE}>{film.title}</span>
        {film.year ? (
          <span className={cn(SURFACE_META, "tabular-nums")}>{film.year}</span>
        ) : null}
      </span>
      <Icon
        className="shrink-0 text-content-tertiary group-hover:text-content"
        icon="solar:alt-arrow-right-linear"
        size={18}
      />
    </DockLink>
  );
}

function ReviewSheet({
  film,
  review,
  target,
  viewerId,
}: {
  film: Film;
  review: MovieReview;
  target: ReviewTarget;
  viewerId: string | null;
}): JSX.Element {
  const profile = accountHref(review.author.username);
  const isOwner = review.author.id === viewerId;
  const edited = review.updatedAt !== review.createdAt;

  const edit = () =>
    globalEvents.emit(SOCIAL_EVENTS.OPEN_MOVIE_LOG, {
      movieId: target.tmdbId,
      title: film.title,
    });

  return (
    <article className={cn(SURFACE_PANEL, "flex flex-col")}>
      <header className="flex items-center gap-3 p-4 pb-0">
        <DockLink className="flex shrink-0" href={profile}>
          <Avatar
            className="rounded-full"
            name={review.author.displayName}
            size={40}
            src={review.author.avatarUrl ?? undefined}
          />
        </DockLink>
        <span className="flex min-w-0 flex-1 flex-col">
          <DockLink className={SURFACE_TITLE} href={profile} variant="reveal">
            {review.author.displayName}
          </DockLink>
          <time
            className="text-footnote text-content-tertiary tabular-nums"
            dateTime={review.updatedAt}
          >
            {formatShortDate(review.createdAt)}
            {edited ? ` · edited ${formatShortDate(review.updatedAt)}` : ""}
          </time>
        </span>
        <span className="mr-1 flex shrink-0 items-center gap-2">
          {isRated(review.rating) ? (
            <RatingStars rating={review.rating} size={16} />
          ) : null}
          {review.authorLiked ? (
            <Icon
              aria-label={`${review.author.displayName} liked this`}
              className="text-liked"
              icon="solar:heart-bold"
              size={16}
            />
          ) : null}
        </span>
      </header>

      {review.content ? (
        <div
          className={cn(
            SURFACE_SCROLL,
            "mt-4 max-h-scroll-sm px-4 select-text [overflow-wrap:anywhere]",
          )}
        >
          <div className="border-l-2 border-accent/40 pl-4 text-pretty [&_p]:text-callout [&_p]:leading-7 [&_p]:text-content">
            <ReviewBody
              content={review.content}
              isSpoiler={review.isSpoiler}
              revealShape="pill"
            />
          </div>
        </div>
      ) : null}

      <footer className="mt-2 flex items-center px-2 pb-2">
        <ReviewActions
          id={review.id}
          isOwner={isOwner}
          liked={review.liked}
          likesCount={review.likesCount}
          onEdit={edit}
          quietZero
          signedIn={viewerId !== null}
        />
      </footer>
    </article>
  );
}

function ReviewSurface({ target }: { target: ReviewTarget }): JSX.Element {
  const { openSurface } = useDockActions();
  const source = useMemberReview(target);
  const status =
    source.status === "ready" && !source.data.review
      ? "missing"
      : source.status;
  const review = source.status === "ready" ? source.data.review : null;
  const viewerId = source.status === "ready" ? source.data.viewerId : null;
  const reportTarget =
    review && viewerId && review.author.id !== viewerId
      ? {
          displayName: review.author.displayName,
          id: review.author.id,
          reviewId: review.id,
          username: review.author.username,
        }
      : null;

  return (
    <SurfaceStage>
      <SurfaceHeader>
        <SurfaceHeaderAction
          href={movieReviewsHref(target.tmdbId)}
          icon="solar:chat-round-line-bold"
          label="All reviews"
          text
        />
        {reportTarget ? (
          <SurfaceHeaderAction
            icon="solar:danger-triangle-bold"
            label="Report review"
            onClick={() =>
              void safetySurface.open(openSurface, { target: reportTarget })
            }
          />
        ) : null}
      </SurfaceHeader>
      <SurfaceSwap className={SURFACE_STACK} cue="items" id={status}>
        {source.status === "error" ? (
          <Note
            description={source.error}
            icon="solar:danger-bold"
            title="Couldn't load this review"
          />
        ) : source.status === "loading" ? (
          <SurfaceLoading />
        ) : (
          <>
            <SurfacePart name="item">
              <FilmRow film={source.data.film} id={target.tmdbId} />
            </SurfacePart>
            {source.data.review ? (
              <>
                <SurfacePart name="item">
                  <ReviewSheet
                    film={source.data.film}
                    review={source.data.review}
                    target={target}
                    viewerId={source.data.viewerId}
                  />
                </SurfacePart>
                <SurfacePart name="item">
                  <ReviewReplies
                    reviewAuthorId={source.data.review.author.id}
                    reviewId={source.data.review.id}
                    viewerId={source.data.viewerId}
                  />
                </SurfacePart>
              </>
            ) : (
              <Note
                description="Its author may have taken it down"
                icon={REVIEW_ICON}
                title="This review isn't here anymore"
              />
            )}
          </>
        )}
      </SurfaceSwap>
    </SurfaceStage>
  );
}

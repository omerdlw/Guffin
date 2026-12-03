"use client";

import { type JSX, useState } from "react";
import { useDockActions } from "@omerdlw/base-framework/dock";
import { useGlobalEvent } from "@omerdlw/base-framework/hooks";
import {
  Avatar,
  cn,
  defineSurface,
  DockLink,
  Icon,
  Image,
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
  SurfacePart,
  SurfaceStage,
  SurfaceSwap,
  useSurfacePreload,
} from "@/ui";
import { TONE } from "@/ui/tokens";
import { formatShortDate } from "@/features/account/model";
import { tmdbImageUrl } from "@/infrastructure/tmdb/model";
import { useLoad } from "@/shared/load";
import { accountHref, movieHref, movieReviewsHref } from "@/shared/site";
import { getMemberReviewAction } from "../actions";
import { RatingStars } from "../components/rating";
import { ReviewActions, ReviewBody } from "../components/review-controls";
import {
  isRated,
  type MovieReview,
  REVIEW_EVENTS,
  REVIEW_ICON,
} from "../model";
import { movieLogSurface } from "./";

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

function Note({ children }: { children: JSX.Element }): JSX.Element {
  return (
    <SurfacePart className="center min-h-40 flex-col text-center" name="note">
      {children}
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
        className={cn(SURFACE_POSTER, SURFACE_TILE_INNER, "relative bg-plate")}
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
        className="shrink-0 text-ink-muted group-hover:text-ink"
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
  const { openSurface } = useDockActions();
  useSurfacePreload(movieLogSurface);
  const profile = accountHref(review.author.username);
  const isOwner = review.author.id === viewerId;
  const edited = review.updatedAt !== review.createdAt;

  const edit = () =>
    void movieLogSurface.open(openSurface, {
      data: { movieId: target.tmdbId, title: film.title },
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
            className="type-meta text-ink-muted tabular-nums"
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
            "mt-4 max-h-scroll-xs px-4 select-text [overflow-wrap:anywhere]",
          )}
          data-scroll-native
        >
          <div className="border-l-2 border-grade/40 pl-4 text-pretty [&_p]:type-base [&_p]:leading-7 [&_p]:text-ink">
            <ReviewBody
              content={review.content}
              isSpoiler={review.isSpoiler}
              revealShape="pill"
            />
          </div>
        </div>
      ) : null}

      <footer className="mt-2 flex items-center justify-between gap-3 px-2 pb-2">
        <ReviewActions
          id={review.id}
          isOwner={isOwner}
          liked={review.liked}
          likesCount={review.likesCount}
          onEdit={edit}
          quietZero
          signedIn={viewerId !== null}
        />
        <DockLink
          className={cn(TONE.link, "pr-2")}
          href={movieReviewsHref(target.tmdbId)}
        >
          All reviews
        </DockLink>
      </footer>
    </article>
  );
}

function ReviewSurface({ target }: { target: ReviewTarget }): JSX.Element {
  const source = useMemberReview(target);
  const status =
    source.status === "ready" && !source.data.review
      ? "missing"
      : source.status;

  return (
    <SurfaceStage>
      <SurfaceSwap className={SURFACE_STACK} cue="items" id={status} now>
        {source.status === "error" ? (
          <Note>
            <p className="type-body text-ink-body">{source.error}</p>
          </Note>
        ) : source.status === "loading" ? (
          <SurfaceLoading />
        ) : (
          <>
            <SurfacePart name="item">
              <FilmRow film={source.data.film} id={target.tmdbId} />
            </SurfacePart>
            {source.data.review ? (
              <SurfacePart name="item">
                <ReviewSheet
                  film={source.data.film}
                  review={source.data.review}
                  target={target}
                  viewerId={source.data.viewerId}
                />
              </SurfacePart>
            ) : (
              <Note>
                <p className="type-body text-ink-body">
                  This review isn&apos;t here anymore
                </p>
              </Note>
            )}
          </>
        )}
      </SurfaceSwap>
    </SurfaceStage>
  );
}

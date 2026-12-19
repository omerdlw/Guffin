"use client";

import type { JSX } from "react";
import { cn } from "@/design/tokens";
import { Icon } from "@/design/primitives/icon";
import { Toggle } from "@/design/primitives/toggle";
import { useLikeToggle } from "@/social/reviews/controls";
import { setSeriesReviewLikeAction } from "./actions";

export function SeriesReviewLike({
  authorId,
  isOwner,
  liked: initialLiked,
  likes: initialLikes,
  signedIn,
  tmdbId,
}: {
  authorId: string;
  isOwner: boolean;
  liked: boolean;
  likes: number;
  signedIn: boolean;
  tmdbId: number;
}): JSX.Element {
  const { busy, count, liked, toggle } = useLikeToggle({
    count: initialLikes,
    liked: initialLiked,
    name: "SeriesReviewLike",
    refusal: isOwner ? "You can't like your own review" : undefined,
    save: (next) => setSeriesReviewLikeAction(authorId, tmdbId, next),
    signedIn,
  });
  const silent = count === 0;

  return (
    <Toggle
      aria-label={liked ? "Unlike this review" : "Like this review"}
      className={cn(
        !silent && "px-2",
        "font-semibold",
        liked ? "text-accent" : "text-content-tertiary",
      )}
      disabled={busy}
      icon={silent}
      intent="ghost"
      onClick={toggle}
      pressed={liked}
      size="sm"
    >
      <Icon
        icon={liked ? "solar:heart-bold" : "solar:heart-linear"}
        size={14}
      />
      {silent ? null : count}
    </Toggle>
  );
}

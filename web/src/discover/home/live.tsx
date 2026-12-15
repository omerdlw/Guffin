"use client";

import type { JSX } from "react";
import { RatingStars } from "@/social/reviews/rating";
import { formatRelativeTime } from "@/lib/format";
import { type Action, type ActivityEntry, CAPTION_CLASS } from "./model";
import { Avatar } from "@/design/primitives/avatar";

export const VERB: Record<Action, string> = {
  finished: "finished",
  liked: "liked",
  rated: "rated",
  reviewed: "reviewed",
  wants: "wants to see",
  watched: "watched",
  watching: "is watching",
};

const firstName = (entry: ActivityEntry) =>
  entry.author.displayName.split(/\s+/)[0] ?? entry.author.username;

export function ActivityCaption({
  entry,
}: {
  entry: ActivityEntry;
}): JSX.Element {
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className={CAPTION_CLASS}>
        <Avatar
          className="shrink-0 rounded-full"
          name={entry.author.displayName}
          size={18}
          src={entry.author.avatarUrl ?? undefined}
        />
        <span className="min-w-0 truncate">
          <span className="text-content-tertiary">{firstName(entry)}</span>{" "}
          {VERB[entry.action]}
        </span>
      </span>
      <span className={CAPTION_CLASS}>
        {entry.rating ? (
          <span className="flex shrink-0">
            <RatingStars rating={entry.rating} size={10} />
          </span>
        ) : null}
        <time className="truncate" dateTime={entry.at}>
          {formatRelativeTime(entry.at)}
        </time>
      </span>
    </span>
  );
}

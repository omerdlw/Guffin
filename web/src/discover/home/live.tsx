"use client";

import type { JSX } from "react";
import { Avatar } from "@/design";
import { RatingStars } from "@/social/reviews/rating";
import { formatRelativeTime } from "@/lib/format";
import {
  type Action,
  type ActivityEntry,
  CAPTION_CLASS,
  CHAPTERS,
} from "./model";
import { Shelf, TitlePoster } from "./parts";

const VERB: Record<Action, string> = {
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

function ActivityCaption({ entry }: { entry: ActivityEntry }): JSX.Element {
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

/** What members just did with a film or a series, newest first. */
export function HomeLive({
  entries,
  following,
}: {
  entries: ActivityEntry[];
  following: boolean;
}): JSX.Element | null {
  if (entries.length === 0) return null;
  return (
    <Shelf
      text={following ? undefined : CHAPTERS.live.text}
      title={following ? "From people you follow" : CHAPTERS.live.title}
    >
      {entries.map((entry) => (
        <TitlePoster
          caption={<ActivityCaption entry={entry} />}
          detail={`${entry.author.displayName} ${VERB[entry.action]}`}
          key={entry.id}
          title={entry.subject}
        />
      ))}
    </Shelf>
  );
}

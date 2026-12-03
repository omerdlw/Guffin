"use client";

import type { JSX } from "react";
import { Avatar, cn, Icon } from "@/ui";
import { HOME, RADIUS, TONE } from "@/ui/tokens";
import { MoviePosterLink } from "@/features/movie/components/stage";
import { RatingStars } from "@/features/reviews/components/rating";
import { REVIEW_ICON } from "@/features/reviews/model";
import { formatDiaryDay } from "@/shared/format";
import {
  CAPTION_CLASS,
  type Circle,
  DIARY_LIMIT,
  type FriendLog,
  POSTER_SIZES,
  type RecentLog,
} from "../model";
import { HomePart, HomeSection } from "../motion";
import { Chapter, FilmTitle, MemberLink, Shelf } from "./primitives";

function FriendCaption({ log }: { log: FriendLog }): JSX.Element {
  const marks = [
    log.liked && { icon: "solar:heart-bold", tone: "text-liked" },
    log.reviewed && { icon: REVIEW_ICON, tone: "" },
    log.rewatch && { icon: "solar:restart-bold", tone: "" },
  ].filter((mark) => mark !== false);

  return (
    <span className={CAPTION_CLASS}>
      <Avatar
        className="shrink-0 rounded-full"
        name={log.author.displayName}
        size={18}
        src={log.author.avatarUrl ?? undefined}
      />
      <span className="min-w-0 truncate">
        {log.author.displayName.split(/\s+/)[0]}
      </span>
      {log.rating ? (
        <span className="flex shrink-0">
          <RatingStars rating={log.rating} size={10} />
        </span>
      ) : null}
      {marks.map((mark) => (
        <Icon
          className={cn("shrink-0", mark.tone)}
          icon={mark.icon}
          key={mark.icon}
          size={12}
        />
      ))}
    </span>
  );
}

export function HomeCircle({ circle }: { circle: Circle }): JSX.Element {
  return (
    <>
      {circle.friends.length > 0 ? (
        <Shelf title="New from friends">
          {circle.friends.map((log) => (
            <MoviePosterLink
              caption={<FriendCaption log={log} />}
              detail={`logged by ${log.author.displayName}`}
              key={log.id}
              movie={log.film}
              radius={RADIUS.card}
              sizes={POSTER_SIZES}
            />
          ))}
        </Shelf>
      ) : null}
      {circle.picks ? (
        <Shelf title={`Because you liked ${circle.picks.because}`}>
          {circle.picks.films.map((film) => (
            <MoviePosterLink
              key={film.id}
              movie={film}
              radius={RADIUS.card}
              sizes={POSTER_SIZES}
            />
          ))}
        </Shelf>
      ) : null}
    </>
  );
}

function Entry({
  index,
  log,
  repeat,
}: {
  index: number;
  log: RecentLog;
  repeat: boolean;
}): JSX.Element {
  const date = formatDiaryDay(log.watchedAt);
  return (
    <HomePart
      as="li"
      className={`grid ${HOME.diaryRow} items-center gap-x-4 py-3.5 sm:gap-x-5`}
      index={index}
      name="entry"
    >
      <time
        className="flex flex-col items-center gap-1"
        dateTime={log.watchedAt}
      >
        <span
          className={cn(
            "font-zuume type-display-xs leading-none font-bold tabular-nums",
            repeat ? "text-ink-faint" : "text-ink",
          )}
        >
          {date?.day ?? "·"}
        </span>
        <span className="type-micro font-medium tracking-label text-ink-faint uppercase">
          {date?.month ?? ""}
        </span>
      </time>
      <MoviePosterLink
        detail={`logged by ${log.author.displayName}`}
        movie={log.film}
        radius={RADIUS.thumb}
        sizes="48px"
      />
      <div className="flex min-w-0 flex-col gap-1.5">
        <FilmTitle className="type-copy" film={log.film} />
        <span className={CAPTION_CLASS}>
          <MemberLink
            className="font-medium text-ink-muted"
            member={log.author}
            size={16}
          />
          {log.rewatch ? (
            <Icon className="shrink-0" icon="solar:restart-bold" size={12} />
          ) : null}
        </span>
      </div>
    </HomePart>
  );
}

function Live(): JSX.Element {
  return (
    <HomePart
      as="span"
      className={`${TONE.label} inline-flex items-center gap-2 text-ink-muted`}
      name="live"
    >
      <span aria-hidden="true" className="relative flex size-2">
        <span className="absolute inset-0 rounded-full bg-watched opacity-60 motion-reduce:hidden" />
        <span className="relative size-2 rounded-full bg-watched" />
      </span>
      Live
    </HomePart>
  );
}

const sameDay = (a: RecentLog | undefined, b: RecentLog) =>
  a !== undefined && a.watchedAt.slice(0, 10) === b.watchedAt.slice(0, 10);

export function HomeDiary({ logs }: { logs: RecentLog[] }): JSX.Element | null {
  if (logs.length === 0) return null;
  const shown = logs.slice(0, DIARY_LIMIT);
  const half = Math.ceil(shown.length / 2);
  const columns = [shown.slice(0, half), shown.slice(half)];

  return (
    <HomeSection className="flex w-full flex-col" cue="diary">
      <Chapter actions={<Live />} chapter="log" />
      <div className="grid grid-cols-1 gap-x-12 lg:grid-cols-2">
        {columns.map((column, side) =>
          column.length > 0 ? (
            <ol
              className={`flex flex-col divide-y ${TONE.rules} border-y border-rule max-lg:not-first:border-t-0`}
              key={side}
            >
              {column.map((log, index) => (
                <Entry
                  index={side * half + index}
                  key={log.id}
                  log={log}
                  repeat={sameDay(column[index - 1], log)}
                />
              ))}
            </ol>
          ) : null,
        )}
      </div>
    </HomeSection>
  );
}

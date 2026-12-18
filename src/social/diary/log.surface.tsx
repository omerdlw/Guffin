"use client";

import { type FormEvent, type JSX, useEffect, useState } from "react";
import { useDockActions } from "@omerdlw/base-framework/dock";
import { globalEvents } from "@omerdlw/base-framework/events";
import { useToast } from "@omerdlw/base-framework/notification";
import { report } from "@omerdlw/base-framework/utils";
import { useConfirm } from "@/social/confirm";
import {
  getReviewValidationError,
  REVIEW_EVENTS,
  REVIEW_MAX_LENGTH,
  type ReviewInput,
} from "@/social/reviews/model";
import { formatDay, isReleased, localDiaryDate } from "@/lib/format";
import { useTask } from "@/lib/hooks";
import {
  getMovieLogAction,
  removeMovieLogAction,
  saveMovieLogAction,
} from "./actions";
import {
  type MovieLog,
  WATCHED_DAYS,
  type WatchedDay,
  watchCount,
  watchedOnFor,
} from "./model";
import { Button } from "@/design/primitives/button";
import { defineSurface } from "@/design/dock/define";
import { Icon } from "@/design/primitives/icon";
import { Input, Textarea } from "@/design/primitives/input";
import { Select } from "@/design/primitives/select";
import {
  SURFACE_ROW,
  SURFACE_ROW_LABEL,
  SURFACE_ROWS,
  SurfaceActions,
  SurfacePart,
  SurfaceStage,
} from "@/design/dock/surface";
import { Switch } from "@/design/primitives/switch";
import { Rating } from "@/design/primitives/rating";
import { cn } from "@/design/tokens";

export interface MovieLogData {
  log?: MovieLog | null;
  movieId: number;
  releaseDate?: string | null;
  title: string;
}

interface MovieLogChange {
  log: MovieLog;
  rating: number | null;
  reason: "save";
  tmdbId: number;
}

const LOG_SURFACE_WIDTH = 560;

const LOG_ICON = "solar:clapperboard-play-bold";

const LOG_STACK = "flex w-full flex-col gap-4";

const LOG_TEXT_FIELD =
  "h-control-sm min-w-0 flex-1 pr-2 text-right text-body text-content placeholder:text-content-tertiary";

interface Draft {
  chosen: string;
  day: WatchedDay;
  liked: boolean;
  rewatch: boolean;
  review: ReviewInput;
  tags: string;
  watchedWith: string;
}

const REWATCH_DAYS = WATCHED_DAYS.filter((day) => day.key !== "none");

function draftOf(log: MovieLog | null, today: string): Draft {
  return {
    chosen: today,
    day: "now",
    liked: log?.library.liked ?? false,
    rewatch: false,
    review: {
      content: log?.review?.content ?? "",
      isSpoiler: log?.review?.isSpoiler ?? false,
      rating: log?.review?.rating ?? null,
    },
    tags: "",
    watchedWith: "",
  };
}

export const movieLogSurface = defineSurface<{ data: MovieLogData }>({
  component: MovieLogSurface,
  description: ({ data }) => data.title,
  icon: LOG_ICON,
  title: ({ data }) => {
    const times = data.log ? watchCount(data.log) : 0;
    return times > 1 ? `${times}x Watched` : times ? "Watched" : "Log";
  },
  width: LOG_SURFACE_WIDTH,
});

function MovieLogSurface({ data }: { data: MovieLogData }): JSX.Element {
  const toast = useToast();
  const confirm = useConfirm();
  const { closeSurface } = useDockActions();
  const [today] = useState(() => localDiaryDate());
  const releaseDate = data.releaseDate ?? null;
  const released = isReleased(releaseDate, today);
  const [log, setLog] = useState<MovieLog | null>(data.log ?? null);
  const [draft, setDraft] = useState<Draft>(() =>
    draftOf(data.log ?? null, today),
  );
  const task = useTask({
    fallback: "Couldn't save your log. Please try again",
    name: "MovieLogSurface save",
  });

  useEffect(() => {
    if (data.log) return;
    let cancelled = false;
    getMovieLogAction(data.movieId)
      .then((result) => {
        if (cancelled) return;
        if (!result.success) {
          report("MovieLogSurface load", result.error);
          return;
        }
        setLog(result.log);
        setDraft(draftOf(result.log, today));
      })
      .catch((error) => report("MovieLogSurface load", error));
    return () => {
      cancelled = true;
    };
  }, [data.log, data.movieId, today]);

  const loaded = log !== null;
  const watched = log?.library.watched ?? false;
  const dated = !watched || draft.rewatch;
  const earliest =
    [releaseDate, watched ? (log?.lastWatchedOn ?? null) : null]
      .filter((day): day is string => Boolean(day))
      .sort()
      .at(-1) ?? undefined;
  const { content, isSpoiler, rating } = draft.review;
  const text = content.trim();
  const problem =
    text || rating !== null
      ? getReviewValidationError({ content, rating })
      : null;
  const locked = !loaded || task.pending;
  const disabled = locked || !released;

  const update = (patch: Partial<Draft>) =>
    setDraft((current) => ({ ...current, ...patch }));
  const updateReview = (patch: Partial<ReviewInput>) =>
    setDraft((current) => ({
      ...current,
      review: { ...current.review, ...patch },
    }));

  const announce = (next: MovieLog) =>
    globalEvents.emit(REVIEW_EVENTS.CHANGE, {
      log: next,
      rating: next.review?.rating ?? null,
      reason: "save",
      tmdbId: data.movieId,
    } satisfies MovieLogChange);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (disabled) return;
    if (problem) {
      toast(problem);
      return;
    }
    const result = await task.run(
      () =>
        saveMovieLogAction(data.movieId, {
          liked: draft.liked,
          review: {
            content: text,
            isSpoiler: text ? isSpoiler : false,
            rating,
          },
          tags: dated ? draft.tags : "",
          watchedOn: dated
            ? watchedOnFor(draft.day, {
                chosen: draft.chosen,
                releaseDate,
                today,
              })
            : null,
          watchedWith: dated ? draft.watchedWith : "",
        }),
      { key: "save" },
    );
    if (!result) return;
    announce(result.log);
    closeSurface?.();
  }

  async function remove() {
    if (locked || !watched) return;
    const yes = await confirm({
      action: "Remove",
      description: log?.review
        ? "Your review, diary days and like go with it"
        : "Its diary days and like go with it",
      title: `Remove ${data.title} from Watched?`,
    });
    if (!yes) return;
    const result = await task.run(() => removeMovieLogAction(data.movieId), {
      fallback: "Couldn't remove this movie. Please try again",
      key: "remove",
      name: "MovieLogSurface remove",
    });
    if (!result) return;
    announce(result.log);
    closeSurface?.();
  }

  return (
    <SurfaceStage>
      <form onSubmit={submit}>
        <div className={LOG_STACK}>
          <SurfacePart className="flex w-full justify-center py-2" name="item">
            <Rating
              disabled={disabled}
              onChange={(next) => updateReview({ rating: next })}
              value={rating}
            />
          </SurfacePart>

          {log && watchCount(log) > 1 ? (
            <SurfacePart className={SURFACE_ROWS} name="item">
              {log.watches.map((watch) => (
                <div className={SURFACE_ROW} key={watch.id}>
                  <span className={SURFACE_ROW_LABEL}>
                    <Icon
                      className="text-content-tertiary"
                      icon={
                        watch.isRewatch
                          ? "solar:restart-linear"
                          : "solar:eye-linear"
                      }
                      size={18}
                    />
                    {watch.isRewatch ? "Rewatched" : "Watched"}
                  </span>
                  <span className="pr-2 text-body text-content-secondary tabular-nums">
                    {formatDay(watch.watchedOn) ?? watch.watchedOn}
                  </span>
                </div>
              ))}
            </SurfacePart>
          ) : null}

          <SurfacePart className={SURFACE_ROWS} name="item">
            {watched ? (
              <div className={SURFACE_ROW}>
                <span className={SURFACE_ROW_LABEL}>
                  <Icon
                    className={
                      draft.rewatch ? "text-content" : "text-content-tertiary"
                    }
                    icon="solar:restart-linear"
                    size={18}
                  />
                  Rewatch
                </span>
                <Switch
                  aria-label="Rewatch"
                  checked={draft.rewatch}
                  disabled={disabled}
                  onCheckedChange={(rewatch) => update({ rewatch })}
                />
              </div>
            ) : null}
            {dated ? (
              <div className={SURFACE_ROW}>
                <span className={SURFACE_ROW_LABEL}>
                  <Icon
                    className="text-content-tertiary"
                    icon="solar:calendar-linear"
                    size={18}
                  />
                  Date
                </span>
                <Select
                  ariaLabel="Watched on"
                  className="w-auto shrink-0"
                  classNames={{ content: "w-44" }}
                  disabled={disabled}
                  onChange={(day) => update({ day })}
                  options={(watched ? REWATCH_DAYS : WATCHED_DAYS).map(
                    (day) => ({ label: day.label, value: day.key }),
                  )}
                  shape="pill"
                  size="sm"
                  value={draft.day}
                />
              </div>
            ) : null}
            {dated && draft.day === "choose" ? (
              <label className={SURFACE_ROW}>
                <span className={SURFACE_ROW_LABEL}>
                  <Icon
                    className="text-content-tertiary"
                    icon="solar:calendar-mark-linear"
                    size={18}
                  />
                  Day
                </span>
                <Input
                  appearance="bare"
                  aria-label="Day watched"
                  className="h-control-sm w-auto pr-2 text-right text-body text-content tabular-nums"
                  disabled={disabled}
                  max={today}
                  min={earliest}
                  onChange={(event) => update({ chosen: event.target.value })}
                  type="date"
                  value={draft.chosen}
                />
              </label>
            ) : null}
            {dated ? (
              <label className={SURFACE_ROW}>
                <span className={SURFACE_ROW_LABEL}>
                  <Icon
                    className="text-content-tertiary"
                    icon="solar:notebook-linear"
                    size={18}
                  />
                  Tags
                </span>
                <Input
                  appearance="bare"
                  aria-label="Tags, separated by commas"
                  className={LOG_TEXT_FIELD}
                  disabled={disabled}
                  maxLength={400}
                  onChange={(event) => update({ tags: event.target.value })}
                  placeholder="cinema, halloween"
                  value={draft.tags}
                />
              </label>
            ) : null}
            {dated ? (
              <label className={SURFACE_ROW}>
                <span className={SURFACE_ROW_LABEL}>
                  <Icon
                    className="text-content-tertiary"
                    icon="solar:user-id-linear"
                    size={18}
                  />
                  Watched with
                </span>
                <Input
                  appearance="bare"
                  aria-label="Watched with, separated by commas"
                  className={LOG_TEXT_FIELD}
                  disabled={disabled}
                  maxLength={500}
                  onChange={(event) =>
                    update({ watchedWith: event.target.value })
                  }
                  placeholder="Names"
                  value={draft.watchedWith}
                />
              </label>
            ) : null}
            <div className={SURFACE_ROW}>
              <span className={SURFACE_ROW_LABEL}>
                <Icon
                  className={
                    draft.liked ? "text-liked" : "text-content-tertiary"
                  }
                  icon={draft.liked ? "solar:heart-bold" : "solar:heart-linear"}
                  size={18}
                />
                Like
              </span>
              <Switch
                aria-label="Like"
                checked={draft.liked}
                disabled={disabled}
                onCheckedChange={(liked) => update({ liked })}
              />
            </div>
          </SurfacePart>

          <SurfacePart className={SURFACE_ROWS} name="item">
            <label className="flex w-full cursor-text flex-col">
              <Textarea
                appearance="bare"
                aria-label="Review"
                className="field-sizing-content resize-none bg-transparent px-4 pt-4 pb-2 text-content scrollbar-none placeholder:text-content-tertiary"
                disabled={disabled}
                maxHeight={240}
                maxLength={REVIEW_MAX_LENGTH}
                minHeight={112}
                onChange={(event) =>
                  updateReview({
                    content: event.target.value,
                    ...(event.target.value.trim() ? {} : { isSpoiler: false }),
                  })
                }
                placeholder="Write a review…"
                value={content}
              />
              {problem || text ? (
                <span className="flex h-7 items-center justify-end px-4 pb-2 text-caption text-content-tertiary tabular-nums select-none">
                  {problem ? (
                    <span className="font-semibold text-danger">{problem}</span>
                  ) : (
                    `${text.length} / ${REVIEW_MAX_LENGTH}`
                  )}
                </span>
              ) : null}
            </label>
            <div className={SURFACE_ROW}>
              <span
                className={cn(
                  SURFACE_ROW_LABEL,
                  !text && "text-content-tertiary",
                )}
              >
                <Icon
                  className="text-content-tertiary"
                  icon="solar:eye-closed-linear"
                  size={18}
                />
                Contains spoilers
              </span>
              <Switch
                aria-label="Contains spoilers"
                checked={isSpoiler && Boolean(text)}
                disabled={!text || disabled}
                onCheckedChange={(next) => updateReview({ isSpoiler: next })}
              />
            </div>
          </SurfacePart>

          <SurfaceActions>
            {watched ? (
              <Button
                disabled={locked}
                intent="neutral"
                loading={task.busy("remove")}
                onClick={() => void remove()}
              >
                <Icon icon="solar:trash-bin-minimalistic-bold" size={16} />
                Remove
              </Button>
            ) : null}
            <Button
              disabled={disabled || Boolean(problem)}
              intent="primary"
              loading={task.busy("save")}
              type="submit"
            >
              {!released
                ? `Out ${formatDay(releaseDate) ?? releaseDate}`
                : !watched
                  ? "Mark as Watched"
                  : draft.rewatch
                    ? "Log Rewatch"
                    : "Save"}
            </Button>
          </SurfaceActions>
        </div>
      </form>
    </SurfaceStage>
  );
}

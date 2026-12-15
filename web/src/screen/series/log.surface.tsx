"use client";

import { type FormEvent, type JSX, useEffect, useState } from "react";
import { useDockActions } from "@omerdlw/base-framework/dock";
import { globalEvents } from "@omerdlw/base-framework/events";
import { useToast } from "@omerdlw/base-framework/notification";
import { report } from "@omerdlw/base-framework/utils";
import { useConfirm } from "@/social/confirm";
import {
  getReviewValidationError,
  REVIEW_MAX_LENGTH,
  type ReviewInput,
} from "@/social/reviews/model";
import {
  WATCHED_DAYS,
  type WatchedDay,
  watchedOnFor,
} from "@/social/diary/model";
import { localDiaryDate } from "@/lib/format";
import type { ActionResult } from "@/lib/result";
import { useTask } from "@/lib/hooks";
import {
  getAiredSeasonsAction,
  getSeriesLogAction,
  removeSeriesLogAction,
  restartSeriesAction,
  saveSeriesLogAction,
  setSeriesProgressAction,
  setSeriesRatingAction,
} from "./actions";
import {
  episodeKey,
  heroLabel,
  type ProgressRequest,
  type SeasonCard,
  type SeriesLog,
} from "./log-model";
import { SERIES_LOG_CHANGE, type SeriesLogChange } from "./log-state";
import { isWatched } from "./progress";
import { ProgressPicker } from "./progress-picker";
import { ProgressRing } from "@/design/primitives/progress-ring";
import { Button } from "@/design/primitives/button";
import { defineSurface } from "@/design/dock/define";
import { Icon } from "@/design/primitives/icon";
import { Input, Textarea } from "@/design/primitives/input";
import { Select } from "@/design/primitives/select";
import {
  SURFACE_ROW,
  SURFACE_ROW_LABEL,
  SURFACE_ROWS,
  SurfacePart,
  SurfaceStage,
} from "@/design/dock/surface";
import { Switch } from "@/design/primitives/switch";
import { Rating } from "@/design/primitives/rating";
import { cn } from "@/design/tokens";

export interface SeriesLogData {
  hasAired: boolean;
  log?: SeriesLog | null;
  /** Set on a season page: the same surface with that season's content. */
  season?: number;
  seriesId: number;
  title: string;
}

const SURFACE_WIDTH = 560;
const STACK = "flex w-full flex-col gap-4";
const CAPTION = "text-caption text-content-tertiary tabular-nums";

interface Draft {
  chosen: string;
  day: WatchedDay;
  episodeRating: number | null;
  liked: boolean;
  review: ReviewInput;
  seasonRating: number | null;
  selection: ProgressRequest | null;
}

function draftOf(
  log: SeriesLog | null,
  today: string,
  season: number | null,
): Draft {
  return {
    chosen: today,
    day: "now",
    episodeRating: null,
    liked: log?.liked ?? false,
    review: {
      content: log?.review?.content ?? "",
      isSpoiler: log?.review?.isSpoiler ?? false,
      rating: log?.review?.rating ?? null,
    },
    seasonRating:
      season === null ? null : (log?.ratings.season[season] ?? null),
    selection: null,
  };
}

export const seriesLogSurface = defineSurface<{ data: SeriesLogData }>({
  component: SeriesLogSurface,
  description: ({ data }) => data.title,
  icon: "solar:tv-bold",
  title: ({ data }) =>
    data.season
      ? `Season ${data.season}`
      : data.log?.cursor
        ? "Watching"
        : "Log",
  width: SURFACE_WIDTH,
});

function SeriesLogSurface({ data }: { data: SeriesLogData }): JSX.Element {
  const toast = useToast();
  const confirm = useConfirm();
  const { closeSurface } = useDockActions();
  const season = data.season ?? null;
  const [today] = useState(() => localDiaryDate());
  const [log, setLog] = useState<SeriesLog | null>(data.log ?? null);
  const [draft, setDraft] = useState<Draft>(() =>
    draftOf(data.log ?? null, today, season),
  );
  const [cards, setCards] = useState<SeasonCard[]>([]);
  const task = useTask({
    fallback: "Couldn't save your log. Please try again",
    name: "SeriesLogSurface save",
  });

  useEffect(() => {
    if (!data.hasAired) return;
    let cancelled = false;
    getAiredSeasonsAction(data.seriesId)
      .then((result) => {
        if (!cancelled && result.success) setCards(result.seasons);
      })
      .catch((error) => report("SeriesLogSurface episodes", error));
    return () => {
      cancelled = true;
    };
  }, [data.hasAired, data.seriesId]);

  useEffect(() => {
    if (data.log) return;
    let cancelled = false;
    getSeriesLogAction(data.seriesId)
      .then((result) => {
        if (cancelled) return;
        if (!result.success) {
          report("SeriesLogSurface load", result.error);
          return;
        }
        setLog(result.log);
        setDraft(draftOf(result.log, today, season));
      })
      .catch((error) => report("SeriesLogSurface load", error));
    return () => {
      cancelled = true;
    };
  }, [data.log, data.seriesId, season, today]);

  const loaded = log !== null;
  const locked = !loaded || task.pending;
  const disabled = locked || !data.hasAired;
  const shown =
    season === null ? cards : cards.filter((c) => c.season === season);
  const started = (log?.watchedCount ?? 0) > 0 || (log?.rewatchCount ?? 0) > 0;
  const complete = log?.completed ?? false;
  const anything = started || Boolean(log?.review) || Boolean(log?.liked);
  const { selection } = draft;
  const forward = selection !== null && selection.kind !== "unmark";
  // a series is rated, liked and reviewed once all of it has been seen
  const canReview =
    season === null && (complete || selection?.kind === "series");
  const picked = selection?.kind === "episode" ? selection.episode : null;
  const { content, isSpoiler, rating } = draft.review;
  const text = content.trim();
  const problem =
    canReview && (text || rating !== null)
      ? getReviewValidationError({ content, rating })
      : null;

  const update = (patch: Partial<Draft>) =>
    setDraft((current) => ({ ...current, ...patch }));
  const updateReview = (patch: Partial<ReviewInput>) =>
    setDraft((current) => ({
      ...current,
      review: { ...current.review, ...patch },
    }));
  const storedEpisode = (episode: number | null) =>
    season === null || episode === null
      ? null
      : (log?.ratings.episode[episodeKey(season, episode)] ?? null);
  const select = (next: ProgressRequest | null) =>
    update({
      episodeRating:
        next?.kind === "episode" ? storedEpisode(next.episode) : null,
      selection: next,
    });

  const watchedOn = () =>
    watchedOnFor(draft.day, { chosen: draft.chosen, releaseDate: null, today });

  const announce = (next: SeriesLog) => {
    setLog(next);
    globalEvents.emit(SERIES_LOG_CHANGE, {
      log: next,
      seriesId: data.seriesId,
    } satisfies SeriesLogChange);
  };

  async function saveSeries() {
    return saveSeriesLogAction(data.seriesId, {
      liked: canReview ? draft.liked : (log?.liked ?? false),
      progress: selection,
      review: canReview
        ? { content: text, isSpoiler: text ? isSpoiler : false, rating }
        : (log?.review ?? { content: "", isSpoiler: false, rating: null }),
      watchedOn: forward ? watchedOn() : null,
    });
  }

  async function saveSeason(): Promise<ActionResult<{ log: SeriesLog }>> {
    let last: ActionResult<{ log: SeriesLog }> | null = null;
    if (selection && season !== null) {
      last = await setSeriesProgressAction(
        data.seriesId,
        selection,
        forward ? watchedOn() : null,
      );
      if (!last.success) return last;
    }
    if (
      season !== null &&
      draft.seasonRating !== (log?.ratings.season[season] ?? null)
    ) {
      last = await setSeriesRatingAction(
        data.seriesId,
        { kind: "season", season },
        draft.seasonRating,
      );
      if (!last.success) return last;
    }
    if (
      season !== null &&
      picked !== null &&
      draft.episodeRating !== storedEpisode(picked)
    ) {
      last = await setSeriesRatingAction(
        data.seriesId,
        { episode: picked, kind: "episode", season },
        draft.episodeRating,
      );
      if (!last.success) return last;
    }
    return last ?? getSeriesLogAction(data.seriesId);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (disabled) return;
    if (problem) {
      toast(problem);
      return;
    }
    const result = await task.run(season === null ? saveSeries : saveSeason, {
      key: "save",
    });
    if (!result) return;
    announce(result.log);
    closeSurface?.();
  }

  async function again() {
    if (locked || !complete) return;
    const result = await task.run(() => restartSeriesAction(data.seriesId), {
      fallback: "Couldn't restart this series. Please try again",
      key: "again",
    });
    if (!result) return;
    announce(result.log);
    closeSurface?.();
  }

  async function remove() {
    if (locked || !anything) return;
    const yes = await confirm({
      action: "Remove",
      description:
        "Your progress, ratings, review, diary days and like go with it",
      title: `Remove ${data.title} from your log?`,
    });
    if (!yes) return;
    const result = await task.run(() => removeSeriesLogAction(data.seriesId), {
      fallback: "Couldn't remove this series. Please try again",
      key: "remove",
      name: "SeriesLogSurface remove",
    });
    if (!result) return;
    announce(result.log);
    closeSurface?.();
  }

  const summary = log ? heroLabel(log) : null;
  const here = shown[0];
  const watchedHere =
    here && log
      ? here.episodes.filter((e) =>
          isWatched(log.cursor, here.season, e.number),
        ).length
      : 0;

  return (
    <SurfaceStage>
      <form onSubmit={submit}>
        <div className={STACK}>
          {season === null && summary && started ? (
            <SurfacePart
              className="flex w-full items-center justify-center gap-2 py-1 text-content"
              name="item"
            >
              <ProgressRing value={summary.ring} />
              <span className="text-body font-medium tabular-nums">
                {summary.title}
                {summary.detail ? ` · ${summary.detail}` : ""}
              </span>
            </SurfacePart>
          ) : null}
          {season !== null && here && watchedHere > 0 ? (
            <SurfacePart
              className="flex w-full items-center justify-center gap-2 py-1 text-content"
              name="item"
            >
              <ProgressRing
                value={Math.floor((watchedHere / here.episodes.length) * 100)}
              />
              <span className="text-body font-medium tabular-nums">
                {watchedHere} of {here.episodes.length} watched
              </span>
            </SurfacePart>
          ) : null}

          {shown.length > 0 && log ? (
            <SurfacePart className={SURFACE_ROWS} name="item">
              <ProgressPicker
                cursor={log.cursor}
                onSelect={select}
                seasons={shown}
                selection={selection}
                start={season}
              />
            </SurfacePart>
          ) : null}

          {season !== null ? (
            <SurfacePart
              className="flex w-full flex-col items-center gap-1 py-2"
              name="item"
            >
              <span className={CAPTION}>Season rating</span>
              <Rating
                disabled={disabled}
                onChange={(seasonRating) => update({ seasonRating })}
                value={draft.seasonRating}
              />
            </SurfacePart>
          ) : null}
          {season !== null && picked !== null ? (
            <SurfacePart
              className="flex w-full flex-col items-center gap-1 py-2"
              name="item"
            >
              <span className={CAPTION}>Episode {picked} rating</span>
              <Rating
                disabled={disabled}
                onChange={(episodeRating) => update({ episodeRating })}
                value={draft.episodeRating}
              />
            </SurfacePart>
          ) : null}
          {canReview ? (
            <SurfacePart
              className="flex w-full justify-center py-2"
              name="item"
            >
              <Rating
                disabled={disabled}
                onChange={(next) => updateReview({ rating: next })}
                value={rating}
              />
            </SurfacePart>
          ) : null}

          {forward || canReview ? (
            <SurfacePart className={SURFACE_ROWS} name="item">
              {forward ? (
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
                    options={WATCHED_DAYS.map((day) => ({
                      label: day.label,
                      value: day.key,
                    }))}
                    shape="pill"
                    size="sm"
                    value={draft.day}
                  />
                </div>
              ) : null}
              {forward && draft.day === "choose" ? (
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
                    onChange={(event) => update({ chosen: event.target.value })}
                    type="date"
                    value={draft.chosen}
                  />
                </label>
              ) : null}
              {canReview ? (
                <div className={SURFACE_ROW}>
                  <span className={SURFACE_ROW_LABEL}>
                    <Icon
                      className={
                        draft.liked ? "text-liked" : "text-content-tertiary"
                      }
                      icon={
                        draft.liked ? "solar:heart-bold" : "solar:heart-linear"
                      }
                      size={18}
                    />
                    Like
                  </span>
                  <Switch
                    aria-label="Like"
                    checked={draft.liked}
                    disabled={locked}
                    onCheckedChange={(liked) => update({ liked })}
                  />
                </div>
              ) : null}
            </SurfacePart>
          ) : null}

          {canReview ? (
            <SurfacePart className={SURFACE_ROWS} name="item">
              <label className="flex w-full cursor-text flex-col">
                <Textarea
                  appearance="bare"
                  aria-label="Review"
                  className="field-sizing-content resize-none bg-transparent px-4 pt-4 pb-2 text-content scrollbar-none placeholder:text-content-tertiary"
                  disabled={locked}
                  maxHeight={240}
                  maxLength={REVIEW_MAX_LENGTH}
                  minHeight={112}
                  onChange={(event) =>
                    updateReview({
                      content: event.target.value,
                      ...(event.target.value.trim()
                        ? {}
                        : { isSpoiler: false }),
                    })
                  }
                  placeholder="Write a review…"
                  value={content}
                />
                {problem || text ? (
                  <span className="flex h-7 items-center justify-end px-4 pb-2 text-caption text-content-tertiary tabular-nums select-none">
                    {problem ? (
                      <span className="font-semibold text-danger">
                        {problem}
                      </span>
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
                  disabled={!text || locked}
                  onCheckedChange={(next) => updateReview({ isSpoiler: next })}
                />
              </div>
            </SurfacePart>
          ) : null}

          <SurfacePart className="flex w-full gap-2.5" name="item">
            {season === null && anything ? (
              <Button
                aria-label="Remove from your log"
                disabled={locked}
                icon
                intent="danger"
                loading={task.busy("remove")}
                onClick={() => void remove()}
              >
                <Icon icon="solar:trash-bin-minimalistic-linear" size={18} />
              </Button>
            ) : null}
            {season === null && complete ? (
              <Button
                disabled={locked}
                loading={task.busy("again")}
                onClick={() => void again()}
              >
                Watch Again
              </Button>
            ) : null}
            <Button
              disabled={disabled || Boolean(problem)}
              intent="primary"
              loading={task.busy("save")}
              type="submit"
              width="fill"
            >
              {data.hasAired ? "Save" : "Not out yet"}
            </Button>
          </SurfacePart>
        </div>
      </form>
    </SurfaceStage>
  );
}

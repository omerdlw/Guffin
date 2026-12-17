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
import { EpisodeGrid, SeasonGrid, watchedIn } from "./progress-picker";
import { ProgressRing } from "@/design/primitives/progress-ring";
import { Button } from "@/design/primitives/button";
import { defineSurface } from "@/design/dock/define";
import { SurfaceHeader, SurfaceHeaderAction } from "@/design/dock/header";
import { Icon } from "@/design/primitives/icon";
import { Input, Textarea } from "@/design/primitives/input";
import { Select } from "@/design/primitives/select";
import {
  SURFACE_ROW,
  SURFACE_ROW_LABEL,
  SURFACE_ROWS,
  SurfaceActions,
  SurfaceLoading,
  SurfaceNote,
  SurfacePart,
  SurfaceStage,
} from "@/design/dock/surface";
import { Switch } from "@/design/primitives/switch";
import { Rating } from "@/design/primitives/rating";
import { cn } from "@/design/tokens";

/*
 * Logging a series is three steps, each a surface the dock stacks with its
 * own way back: the seasons, one season's episodes, then what a pick means
 * (the day, a rating, the review) and Save. Every step shows one thing; the
 * last one alone writes, and closes them all.
 */

export interface SeriesLogData {
  hasAired: boolean;
  log?: SeriesLog | null;
  /** Set on a season page: the steps start at that season's episodes. */
  season?: number;
  seriesId: number;
  title: string;
}

/** What every step knows of the series it logs. */
interface SeriesContext {
  hasAired: boolean;
  /** The season page the steps were opened from, if any. */
  page: number | null;
  seriesId: number;
  title: string;
}

const SURFACE_WIDTH = 560;
const STACK = "flex w-full flex-col gap-4";
const CAPTION = "text-caption text-content-tertiary tabular-nums";

const announce = (seriesId: number, log: SeriesLog) =>
  globalEvents.emit(SERIES_LOG_CHANGE, {
    log,
    seriesId,
  } satisfies SeriesLogChange);

function useSeriesLog(data: SeriesLogData) {
  const [log, setLog] = useState<SeriesLog | null>(data.log ?? null);
  const [cards, setCards] = useState<SeasonCard[] | null>(
    data.hasAired ? null : [],
  );

  useEffect(() => {
    if (!data.hasAired) return;
    let cancelled = false;
    getAiredSeasonsAction(data.seriesId)
      .then((result) => {
        if (!cancelled) setCards(result.success ? result.seasons : []);
      })
      .catch((error) => {
        report("SeriesLogSurface episodes", error);
        if (!cancelled) setCards([]);
      });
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
        if (result.success) setLog(result.log);
        else report("SeriesLogSurface load", result.error);
      })
      .catch((error) => report("SeriesLogSurface load", error));
    return () => {
      cancelled = true;
    };
  }, [data.log, data.seriesId]);

  return { cards, log };
}

/** A centred ring and what it counts: the lead of the first two steps. */
/*
 * The lead: how far along, and, once given, your own score for what the step
 * shows (the series, or this season), beside it on the same line.
 */
function Progress({
  label,
  rating,
  value,
}: {
  label: string;
  rating: number | null | undefined;
  value: number | null;
}) {
  const score = rating == null ? null : rating.toFixed(1);
  return (
    <SurfacePart
      className="flex w-full flex-wrap items-center justify-center gap-x-4 gap-y-1 py-1 text-content"
      name="item"
    >
      {value === null ? null : (
        <span className="flex items-center gap-2">
          <ProgressRing value={value} />
          <span className="text-body font-medium tabular-nums">{label}</span>
        </span>
      )}
      {score === null ? null : (
        <span
          aria-label={`Your rating: ${score} of 5`}
          className="flex items-center gap-1.5 text-body font-medium tabular-nums"
          role="img"
        >
          <Icon
            className="shrink-0 text-rated"
            icon="solar:star-bold"
            size={18}
          />
          {score}
        </span>
      )}
    </SurfacePart>
  );
}

function useOpenDetails(context: SeriesContext, log: SeriesLog | null) {
  const { openSurface } = useDockActions();
  return (selection: ProgressRequest | null, season: number | null) => {
    if (!log) return;
    void seriesLogDetailsSurface.open(openSurface, {
      data: { context, log, season, selection },
    });
  };
}

/* ---- Step 1: the seasons ---------------------------------------------- */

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
  const { cards, log } = useSeriesLog(data);
  const context: SeriesContext = {
    hasAired: data.hasAired,
    page: data.season ?? null,
    seriesId: data.seriesId,
    title: data.title,
  };

  if (!data.hasAired) {
    return (
      <SurfaceStage>
        <SurfacePart name="note">
          <SurfaceNote
            description="You can log it once its first episode airs"
            icon="solar:tv-bold"
            title="Not out yet"
          />
        </SurfacePart>
      </SurfaceStage>
    );
  }

  if (!cards || !log) {
    return (
      <SurfaceStage>
        <SurfaceLoading />
      </SurfaceStage>
    );
  }

  if (context.page !== null) {
    const card = cards.find((entry) => entry.season === context.page);
    return card ? (
      <SeasonStep card={card} context={context} log={log} />
    ) : (
      <SurfaceStage>
        <SurfacePart name="note">
          <SurfaceNote icon="solar:tv-bold" title="No episodes out yet" />
        </SurfacePart>
      </SurfaceStage>
    );
  }

  return <SeasonsStep cards={cards} context={context} log={log} />;
}

function SeasonsStep({
  cards,
  context,
  log,
}: {
  cards: readonly SeasonCard[];
  context: SeriesContext;
  log: SeriesLog;
}): JSX.Element {
  const confirm = useConfirm();
  const { closeSurface, openSurface } = useDockActions();
  const details = useOpenDetails(context, log);
  const task = useTask({
    fallback: "Couldn't update your log. Please try again",
    name: "SeriesLogSurface seasons",
  });

  const started = log.watchedCount > 0 || log.rewatchCount > 0;
  const complete = log.completed;
  const anything = started || Boolean(log.review) || log.liked;
  const summary = heroLabel(log);

  async function again() {
    if (task.pending || !complete) return;
    const result = await task.run(() => restartSeriesAction(context.seriesId), {
      fallback: "Couldn't restart this series. Please try again",
      key: "again",
    });
    if (!result) return;
    announce(context.seriesId, result.log);
    closeSurface?.();
  }

  async function remove() {
    if (task.pending || !anything) return;
    const yes = await confirm({
      action: "Remove",
      description:
        "Your progress, ratings, review, diary days and like go with it",
      title: `Remove ${context.title} from your log?`,
    });
    if (!yes) return;
    const result = await task.run(
      () => removeSeriesLogAction(context.seriesId),
      {
        fallback: "Couldn't remove this series. Please try again",
        key: "remove",
        name: "SeriesLogSurface remove",
      },
    );
    if (!result) return;
    announce(context.seriesId, result.log);
    closeSurface?.();
  }

  const open = (card: SeasonCard) =>
    void seriesSeasonSurface.open(openSurface, {
      data: { card, context, log },
    });

  return (
    <SurfaceStage>
      {complete || cards.length === 0 ? null : (
        <SurfaceHeader>
          <SurfaceHeaderAction
            icon="solar:check-read-bold"
            label="Watched it all"
            onClick={() => details({ kind: "series" }, null)}
            text
          />
        </SurfaceHeader>
      )}
      <div className={STACK}>
        {started || log.review?.rating != null ? (
          <Progress
            label={
              summary.detail
                ? `${summary.title} · ${summary.detail}`
                : summary.title
            }
            rating={log.review?.rating}
            value={started ? summary.ring : null}
          />
        ) : null}
        {cards.length > 0 ? (
          <SurfacePart name="item">
            <SeasonGrid
              cursor={log.cursor}
              onOpen={open}
              ratings={log.ratings}
              seasons={cards}
            />
          </SurfacePart>
        ) : (
          <SurfacePart name="note">
            <SurfaceNote icon="solar:tv-bold" title="No episodes out yet" />
          </SurfacePart>
        )}
        {anything || complete ? (
          <SurfaceActions>
            {anything ? (
              <Button
                disabled={task.pending}
                intent="neutral"
                loading={task.busy("remove")}
                onClick={() => void remove()}
              >
                <Icon icon="solar:trash-bin-minimalistic-bold" size={16} />
                Remove
              </Button>
            ) : null}
            {complete ? (
              <Button
                disabled={task.pending}
                intent="neutral"
                loading={task.busy("again")}
                onClick={() => void again()}
              >
                <Icon icon="solar:restart-bold" size={16} />
                Watch again
              </Button>
            ) : null}
            {complete ? (
              <Button
                disabled={task.pending}
                intent="primary"
                onClick={() => details(null, null)}
              >
                Rate &amp; review
              </Button>
            ) : null}
          </SurfaceActions>
        ) : null}
      </div>
    </SurfaceStage>
  );
}

/* ---- Step 2: one season's episodes ------------------------------------ */

interface SeasonStepData {
  card: SeasonCard;
  context: SeriesContext;
  log: SeriesLog;
}

const seriesSeasonSurface = defineSurface<{ data: SeasonStepData }>({
  component: SeasonStepSurface,
  description: ({ data }) => data.context.title,
  icon: "solar:tv-bold",
  title: ({ data }) => data.card.name,
  width: SURFACE_WIDTH,
});

function SeasonStepSurface({ data }: { data: SeasonStepData }): JSX.Element {
  return <SeasonStep {...data} />;
}

function SeasonStep({ card, context, log }: SeasonStepData): JSX.Element {
  const details = useOpenDetails(context, log);
  const watched = watchedIn(log.cursor, card);
  const total = card.episodes.length;
  const first = card.episodes[0]?.number ?? 1;
  const rating = log.ratings.season[card.season];

  return (
    <SurfaceStage>
      <SurfaceHeader>
        {watched > 0 ? (
          <SurfaceHeaderAction
            icon="solar:undo-left-round-bold"
            label="Unwatch"
            onClick={() =>
              details(
                { episode: first, kind: "unmark", season: card.season },
                card.season,
              )
            }
            text
          />
        ) : null}
        <SurfaceHeaderAction
          icon="solar:star-bold"
          label={rating === undefined ? "Rate season" : "Change rating"}
          onClick={() => details(null, card.season)}
          text
        />
        {watched < total ? (
          <SurfaceHeaderAction
            icon="solar:check-read-bold"
            label="Whole season"
            onClick={() =>
              details({ kind: "season", season: card.season }, card.season)
            }
            text
          />
        ) : null}
      </SurfaceHeader>
      <div className={STACK}>
        {watched > 0 || rating !== undefined ? (
          <Progress
            label={`${watched} of ${total} watched`}
            rating={rating}
            value={watched > 0 ? Math.floor((watched / total) * 100) : null}
          />
        ) : null}
        <SurfacePart name="item">
          <EpisodeGrid
            card={card}
            cursor={log.cursor}
            ratings={log.ratings}
            onPick={(episode) =>
              details(
                { episode, kind: "episode", season: card.season },
                card.season,
              )
            }
          />
        </SurfacePart>
      </div>
    </SurfaceStage>
  );
}

/* ---- Step 3: what the pick means, and Save ----------------------------- */

interface DetailsData {
  context: SeriesContext;
  log: SeriesLog;
  /** The season a rating here is for, if any. */
  season: number | null;
  /** What the steps before picked; none when only rating. */
  selection: ProgressRequest | null;
}

function detailsTitle({ season, selection }: DetailsData): string {
  switch (selection?.kind) {
    case "series":
      return "Watched it all";
    case "season":
      return `All of Season ${selection.season}`;
    case "episode":
      return `Through S${selection.season} · E${selection.episode}`;
    case "unmark":
      return `Unwatch Season ${selection.season}`;
    default:
      return season === null ? "Rate & review" : `Rate Season ${season}`;
  }
}

const seriesLogDetailsSurface = defineSurface<{ data: DetailsData }>({
  component: DetailsStep,
  description: ({ data }) => data.context.title,
  icon: "solar:tv-bold",
  title: ({ data }) => detailsTitle(data),
  width: SURFACE_WIDTH,
});

function DetailsStep({ data }: { data: DetailsData }): JSX.Element {
  const { context, log, season, selection } = data;
  const toast = useToast();
  const { closeAllSurfaces } = useDockActions();
  const [today] = useState(() => localDiaryDate());
  const task = useTask({
    fallback: "Couldn't save your log. Please try again",
    name: "SeriesLogSurface save",
  });

  const episode = selection?.kind === "episode" ? selection.episode : null;
  const storedSeason =
    season === null ? null : (log.ratings.season[season] ?? null);
  const storedEpisode =
    season === null || episode === null
      ? null
      : (log.ratings.episode[episodeKey(season, episode)] ?? null);

  const [draft, setDraft] = useState({
    chosen: today,
    day: "now" as WatchedDay,
    episodeRating: storedEpisode,
    liked: log.liked,
    review: {
      content: log.review?.content ?? "",
      isSpoiler: log.review?.isSpoiler ?? false,
      rating: log.review?.rating ?? null,
    },
    seasonRating: storedSeason,
  });
  const update = (patch: Partial<typeof draft>) =>
    setDraft((current) => ({ ...current, ...patch }));
  const updateReview = (patch: Partial<typeof draft.review>) =>
    setDraft((current) => ({
      ...current,
      review: { ...current.review, ...patch },
    }));

  const forward = selection !== null && selection.kind !== "unmark";
  // A series is rated, liked and reviewed once all of it has been seen.
  const canReview =
    context.page === null &&
    (selection?.kind === "series" ||
      (selection === null && season === null && log.completed));
  const ratesSeason =
    season !== null &&
    (selection?.kind === "season" || (selection === null && !canReview));
  const { content, isSpoiler, rating } = draft.review;
  const text = content.trim();
  const problem =
    canReview && (text || rating !== null)
      ? getReviewValidationError({ content, rating })
      : null;
  const locked = task.pending;

  const watchedOn = () =>
    watchedOnFor(draft.day, { chosen: draft.chosen, releaseDate: null, today });

  async function write(): Promise<ActionResult<{ log: SeriesLog }>> {
    let last: ActionResult<{ log: SeriesLog }> | null = null;
    if (canReview) {
      last = await saveSeriesLogAction(context.seriesId, {
        liked: draft.liked,
        progress: selection,
        review: { content: text, isSpoiler: text ? isSpoiler : false, rating },
        watchedOn: forward ? watchedOn() : null,
      });
      if (!last.success) return last;
    } else if (selection) {
      last = await setSeriesProgressAction(
        context.seriesId,
        selection,
        forward ? watchedOn() : null,
      );
      if (!last.success) return last;
    }
    if (season !== null && ratesSeason && draft.seasonRating !== storedSeason) {
      last = await setSeriesRatingAction(
        context.seriesId,
        { kind: "season", season },
        draft.seasonRating,
      );
      if (!last.success) return last;
    }
    if (
      season !== null &&
      episode !== null &&
      draft.episodeRating !== storedEpisode
    ) {
      last = await setSeriesRatingAction(
        context.seriesId,
        { episode, kind: "episode", season },
        draft.episodeRating,
      );
      if (!last.success) return last;
    }
    return last ?? getSeriesLogAction(context.seriesId);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (locked) return;
    if (problem) {
      toast(problem);
      return;
    }
    const result = await task.run(write, { key: "save" });
    if (!result) return;
    announce(context.seriesId, result.log);
    closeAllSurfaces?.();
  }

  const ratingBlock = (
    label: string,
    value: number | null,
    set: (next: number | null) => void,
  ) => (
    <SurfacePart
      className="flex w-full flex-col items-center gap-1 py-2"
      name="item"
    >
      <span className={CAPTION}>{label}</span>
      <Rating disabled={locked} onChange={set} value={value} />
    </SurfacePart>
  );

  return (
    <SurfaceStage>
      <form onSubmit={submit}>
        <div className={STACK}>
          {selection?.kind === "unmark" ? (
            <SurfacePart name="note">
              <SurfaceNote
                description={`Season ${selection.season} and every episode after it go back to unwatched`}
                icon="solar:undo-left-round-bold"
                title="Unwatch from here on"
              />
            </SurfacePart>
          ) : null}

          {episode !== null
            ? ratingBlock(`Episode ${episode}`, draft.episodeRating, (next) =>
                update({ episodeRating: next }),
              )
            : null}
          {ratesSeason
            ? ratingBlock(`Season ${season}`, draft.seasonRating, (next) =>
                update({ seasonRating: next }),
              )
            : null}
          {canReview
            ? ratingBlock("Your rating", rating, (next) =>
                updateReview({ rating: next }),
              )
            : null}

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
                    disabled={locked}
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
                    disabled={locked}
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

          <SurfaceActions>
            <Button
              disabled={locked || Boolean(problem)}
              intent="primary"
              loading={task.busy("save")}
              type="submit"
            >
              {selection?.kind === "unmark" ? "Unwatch" : "Save"}
            </Button>
          </SurfaceActions>
        </div>
      </form>
    </SurfaceStage>
  );
}

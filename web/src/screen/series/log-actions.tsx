"use client";

import type { JSX, MouseEvent, ReactNode } from "react";
import { useContextMenuActions } from "@omerdlw/base-framework/context-menu";
import { useDockActions } from "@omerdlw/base-framework/dock";
import { MOVIE_HERO } from "@/design/tokens";
import { DetailPart } from "@/screen/detail/theme";
import { RatingStars } from "@/social/reviews/rating";
import { useOpenSignIn } from "@/social/account/auth/provider";
import { listPickerSurface } from "@/social/surfaces";
import { COLLECTION_ICONS } from "@/screen/movie/model";
import { heroLabel } from "./log-model";
import { isWatched } from "./progress";
import { useSeriesLog } from "./log-state";
import { ProgressRing } from "@/design/primitives/progress-ring";
import { ActionIcon, ActionLabel } from "@/design/dock/action";
import { Button } from "@/design/primitives/button";
import { useSurfacePreload } from "@/design/dock/define";

export function SeriesLogActions({
  children,
}: {
  children?: ReactNode;
}): JSX.Element {
  const {
    busy,
    hasAired,
    isLoaded,
    log,
    openLog,
    ready,
    seriesId,
    setWatchlist,
    signedIn,
  } = useSeriesLog();
  const { openMenu } = useContextMenuActions();
  const { openSurface } = useDockActions();
  const openSignIn = useOpenSignIn();
  useSurfacePreload(listPickerSurface);
  const started = log.watchedCount > 0 || log.rewatchCount > 0;
  const disabled = !ready || !isLoaded || busy;
  const label = heroLabel(log);

  const openWatchlistMenu = (event: MouseEvent<HTMLButtonElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    openMenu({
      config: { id: "series-watchlist" },
      items: [
        {
          danger: true,
          icon: "solar:bookmark-minus-bold",
          key: "remove",
          label: "Remove from Watchlist",
          onSelect: () => void setWatchlist(false),
          type: "action",
        },
      ],
      position: { x: box.left, y: box.bottom },
    });
  };

  const openLists = () => {
    if (!ready) return;
    if (signedIn) {
      void listPickerSurface.open(openSurface, {
        data: { kind: "series", tmdbId: seriesId },
      });
    } else openSignIn();
  };

  return (
    <DetailPart className={MOVIE_HERO.actions} name="action">
      <span className={MOVIE_HERO.actionGroup}>
        {children}
        <Button
          aria-label="Add to list"
          className={MOVIE_HERO.actionTurn.list}
          disabled={!ready}
          icon
          intent="neutral"
          onClick={openLists}
          shape="pill"
          size="lg"
          title="Add to list"
        >
          <ActionIcon icon={COLLECTION_ICONS.list.off} />
        </Button>
      </span>
      <span className={MOVIE_HERO.actionGroup}>
        {started ? null : (
          <Button
            aria-haspopup={log.watchlist ? "menu" : undefined}
            className={MOVIE_HERO.actionTurn.first}
            disabled={disabled}
            intent={log.watchlist ? "accent" : "neutral"}
            onClick={
              log.watchlist ? openWatchlistMenu : () => void setWatchlist(true)
            }
            shape="pill"
            size="lg"
          >
            <ActionIcon
              icon={
                log.watchlist
                  ? COLLECTION_ICONS.watchlist.on
                  : COLLECTION_ICONS.watchlist.off
              }
            />
            <ActionLabel>
              {log.watchlist ? "Watchlist…" : "Watchlist"}
            </ActionLabel>
          </Button>
        )}
        {hasAired ? (
          <Button
            className={MOVIE_HERO.actionTurn[started ? "first" : "second"]}
            disabled={!ready || busy}
            intent={started ? "accent" : "neutral"}
            onClick={openLog}
            shape="pill"
            size="lg"
          >
            {started ? (
              <ProgressRing value={label.ring} />
            ) : (
              <ActionIcon icon={COLLECTION_ICONS.watched.off} />
            )}
            <span className="flex items-baseline gap-2">
              <ActionLabel>{label.title}</ActionLabel>
              {label.detail ? (
                <span className="text-caption opacity-70 tabular-nums">
                  {label.detail}
                </span>
              ) : null}
            </span>
          </Button>
        ) : null}
      </span>
    </DetailPart>
  );
}

/** The season page's one button: opens the log surface with season content. */
export function SeasonLogButton({
  episodes,
  season,
}: {
  episodes: readonly number[];
  season: number;
}): JSX.Element {
  const { busy, isLoaded, log, openLog, ready } = useSeriesLog();
  const watched = episodes.filter((number) =>
    isWatched(log.cursor, season, number),
  ).length;
  const percent = Math.floor((watched / episodes.length) * 100);
  const rating = log.ratings.season[season] ?? null;

  return (
    <DetailPart className={MOVIE_HERO.actions} name="action">
      <span className={MOVIE_HERO.actionGroup}>
        <Button
          disabled={!ready || !isLoaded || busy}
          intent={watched > 0 ? "accent" : "neutral"}
          onClick={openLog}
          shape="pill"
          size="lg"
        >
          {watched > 0 ? (
            <ProgressRing value={percent} />
          ) : (
            <ActionIcon icon={COLLECTION_ICONS.watched.off} />
          )}
          <ActionLabel>
            {watched === 0
              ? "Watched…"
              : watched === episodes.length
                ? "100% Watched"
                : `${percent}% Watched`}
          </ActionLabel>
          {rating === null ? null : <RatingStars rating={rating} size={12} />}
        </Button>
      </span>
    </DetailPart>
  );
}

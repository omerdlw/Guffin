"use client";

import { type JSX, useCallback, useState } from "react";
import {
  useDockActionClass,
  useDockActions,
  useDockTheme,
} from "@omerdlw/base-framework/dock";
import {
  ActionIcon,
  ActionLabel,
  ActionTip,
  Button,
  DockAction,
  useSurfacePreload,
} from "@/ui";
import { isReleased, localDiaryDate } from "@/features/account/model";
import { useLogPillSeen, useMovieLogState } from "@/features/account/movie-log";
import { useAuth } from "@/features/auth/provider";
import { REVIEW_ICON } from "../model";
import type { ReviewsPager } from "../pager";
import { movieLogSurface } from "../surfaces";

export function MovieAction({
  extra = null,
  hasProviders,
  pager = null,
  releaseDate = null,
  reviews = false,
  movieId,
  onOpenProviders,
  title,
}: {
  extra?: JSX.Element | null;
  hasProviders: boolean;
  movieId: number;
  onOpenProviders: () => void;
  pager?: ReviewsPager | null;
  releaseDate?: string | null;
  reviews?: boolean;
  title: string;
}): JSX.Element | null {
  const auth = useAuth();
  const actionClass = useDockActionClass();
  const { slots } = useDockTheme();
  const { openSurface } = useDockActions();
  useSurfacePreload(movieLogSurface);
  const { isLoaded, key, log } = useMovieLogState(movieId);
  const pillSeen = useLogPillSeen(movieId);
  const userId = key ? (auth.user?.id ?? null) : null;
  const loaded = isLoaded;
  const review = log.review;
  const [released] = useState(() =>
    isReleased(releaseDate ?? null, localDiaryDate()),
  );

  const openEditor = useCallback(() => {
    void movieLogSurface.open(openSurface, {
      data: { log, movieId, releaseDate, title },
    });
  }, [log, movieId, openSurface, releaseDate, title]);

  if (!auth.isReady) return null;

  const more =
    reviews && pager && pager.left > 0 ? (
      <ActionTip text={`More reviews (${pager.left})`}>
        <Button
          className={actionClass({
            className: userId ? slots.actionFill : "w-full",
          })}
          disabled={pager.loading}
          onClick={pager.more}
          type="button"
        >
          <ActionIcon
            icon={
              pager.loading
                ? "svg-spinners:90-ring-with-bg"
                : "solar:alt-arrow-down-linear"
            }
          />
          <ActionLabel className={slots.actionLabel}>
            {`More reviews (${pager.left})`}
          </ActionLabel>
        </Button>
      </ActionTip>
    ) : null;

  const providers = reviews ? (
    more
  ) : hasProviders ? (
    <ActionTip text="Where to watch?">
      <Button
        className={actionClass({
          className: userId ? slots.actionFill : "w-full",
        })}
        onClick={onOpenProviders}
        type="button"
      >
        <ActionIcon icon="solar:tv-bold" />
        <ActionLabel className={slots.actionLabel}>Where to watch?</ActionLabel>
      </Button>
    </ActionTip>
  ) : null;

  const wrap = (content: JSX.Element | null) =>
    content || extra ? (
      <DockAction>
        {extra}
        {content}
      </DockAction>
    ) : null;

  if (!userId || (pillSeen && !reviews)) return wrap(providers);

  const write = (
    <Button
      className={actionClass({
        className: providers ? slots.actionFill : "w-full",
      })}
      disabled={!loaded || (!released && !log.library.watched)}
      onClick={openEditor}
      type="button"
    >
      <ActionIcon icon={REVIEW_ICON} />
      <ActionLabel className={slots.actionLabel}>
        {review ? "Edit Review" : log.library.watched ? "Review" : "Log"}
      </ActionLabel>
    </Button>
  );

  if (!providers) return wrap(write);
  return wrap(
    <div className={slots.actionRow}>
      {write}
      {providers}
    </div>,
  );
}

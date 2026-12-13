"use client";

import {
  createContext,
  type JSX,
  type MouseEvent,
  type ReactNode,
  use,
  useCallback,
  useMemo,
  useState,
} from "react";
import { useContextMenuActions } from "@omerdlw/base-framework/context-menu";
import { useDockActions } from "@omerdlw/base-framework/dock";
import {
  ActionIcon,
  ActionLabel,
  Button,
  Icon,
  useSurfacePreload,
} from "@/design";
import { MOVIE_HERO } from "@/design/tokens";
import { setMovieLibraryAction } from "@/social/diary/actions";
import {
  applyMovieLibraryChange,
  EMPTY_MOVIE_LOG,
  type MovieLog,
} from "@/social/diary/model";
import { useLogPillRef, useMovieLogState } from "@/social/diary/hooks";
import { movieLogSurface, listPickerSurface } from "@/social/surfaces";
import { useAuth, useOpenSignIn } from "@/social/account/auth/provider";
import { DetailPart } from "@/screen/detail/theme";
import { RatingStars } from "@/social/reviews/rating";
import { REVIEW_ICON } from "@/social/reviews/model";
import { isReleased, localDiaryDate } from "@/lib/format";
import { useTask } from "@/lib/hooks";
import { COLLECTION_ICONS } from "./model";
interface MovieLogApi {
  busy: boolean;
  isLoaded: boolean;
  log: MovieLog;
  movieId: number;
  openLog: () => void;
  ready: boolean;
  released: boolean;
  setWatchlist: (active: boolean) => Promise<void>;
  signedIn: boolean;
}

const MovieLogContext = createContext<MovieLogApi>({
  busy: false,
  isLoaded: false,
  log: EMPTY_MOVIE_LOG,
  movieId: 0,
  openLog: () => {},
  ready: false,
  released: true,
  setWatchlist: async () => {},
  signedIn: false,
});

const useMovieLog = () => use(MovieLogContext);

export function MovieLogProvider({
  children,
  movie,
}: {
  children: ReactNode;
  movie: { id: number; releaseDate: string | null; title: string };
}): JSX.Element {
  const auth = useAuth();
  const openSignIn = useOpenSignIn();
  const { openSurface } = useDockActions();
  useSurfacePreload(movieLogSurface);
  const { isLoaded, key, log, setLog } = useMovieLogState(movie.id);
  const { pending: busy, run } = useTask({
    fallback: "Couldn't update your watchlist. Please try again",
    name: "MovieLog watchlist",
  });
  const [released] = useState(() =>
    isReleased(movie.releaseDate, localDiaryDate()),
  );

  const openLog = useCallback(() => {
    if (!auth.isReady) return;
    if (!key) {
      openSignIn();
      return;
    }
    void movieLogSurface.open(openSurface, {
      data: {
        log: isLoaded ? log : null,
        movieId: movie.id,
        releaseDate: movie.releaseDate,
        title: movie.title,
      },
    });
  }, [auth.isReady, isLoaded, key, log, movie, openSignIn, openSurface]);

  const setWatchlist = useCallback(
    async (active: boolean) => {
      if (!auth.isReady || busy) return;
      if (!key) {
        openSignIn();
        return;
      }
      const before = log;
      setLog({
        ...before,
        library: applyMovieLibraryChange(before.library, "watchlist", active),
      });
      const result = await run(() =>
        setMovieLibraryAction(movie.id, "watchlist", active),
      );
      setLog(result ? { ...before, library: result.state } : before);
    },
    [auth.isReady, busy, key, log, movie.id, openSignIn, run, setLog],
  );

  const value = useMemo(
    () => ({
      busy,
      isLoaded,
      log,
      movieId: movie.id,
      openLog,
      ready: auth.isReady,
      released,
      setWatchlist,
      signedIn: key !== null,
    }),
    [
      auth.isReady,
      busy,
      isLoaded,
      key,
      log,
      movie.id,
      openLog,
      released,
      setWatchlist,
    ],
  );
  return <MovieLogContext value={value}>{children}</MovieLogContext>;
}

export function MovieLogActions({
  children,
}: {
  children?: ReactNode;
}): JSX.Element {
  const {
    busy,
    isLoaded,
    log,
    movieId,
    openLog,
    ready,
    released,
    setWatchlist,
    signedIn,
  } = useMovieLog();
  const { openSurface } = useDockActions();
  useSurfacePreload(listPickerSurface);
  const openSignIn = useOpenSignIn();
  const pill = useLogPillRef(movieId);
  const { openMenu } = useContextMenuActions();
  const { watched, watchlist } = log.library;
  const disabled = !ready || !isLoaded || busy;

  const openWatchlistMenu = (event: MouseEvent<HTMLButtonElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    openMenu({
      config: { id: "movie-watchlist" },
      items: [
        ...(released
          ? [
              {
                icon: COLLECTION_ICONS.watched.on,
                key: "watched",
                label: "Move to Watched…",
                onSelect: openLog,
                type: "action" as const,
              },
            ]
          : []),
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
        data: { kind: "movie", tmdbId: movieId },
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
        {watched ? null : (
          <Button
            aria-haspopup={watchlist ? "menu" : undefined}
            className={MOVIE_HERO.actionTurn.first}
            disabled={disabled}
            intent={watchlist ? "accent" : "neutral"}
            onClick={
              watchlist ? openWatchlistMenu : () => void setWatchlist(true)
            }
            shape="pill"
            size="lg"
          >
            <ActionIcon
              icon={
                watchlist
                  ? COLLECTION_ICONS.watchlist.on
                  : COLLECTION_ICONS.watchlist.off
              }
            />
            <ActionLabel>{watchlist ? "Watchlist…" : "Watchlist"}</ActionLabel>
          </Button>
        )}
        {released || watched ? (
          <Button
            className={MOVIE_HERO.actionTurn[watched ? "first" : "second"]}
            disabled={!ready || busy}
            intent={watched ? "accent" : "neutral"}
            onClick={openLog}
            ref={pill}
            shape="pill"
            size="lg"
          >
            <ActionIcon
              icon={
                watched
                  ? COLLECTION_ICONS.watched.on
                  : COLLECTION_ICONS.watched.off
              }
            />
            <WatchedLabel log={log} />
          </Button>
        ) : null}
      </span>
    </DetailPart>
  );
}

function WatchedLabel({ log }: { log: MovieLog }): JSX.Element {
  const rating = log.review?.rating ?? null;
  const reviewed = Boolean(log.review?.content.trim());
  const { watched } = log.library;

  if (!watched) return <ActionLabel>Watched…</ActionLabel>;
  if (rating === null && !reviewed) return <ActionLabel>Watched…</ActionLabel>;
  return (
    <span className="flex items-center gap-3">
      <ActionLabel>Watched</ActionLabel>
      {rating === null ? null : <RatingStars rating={rating} size={12} />}
      {reviewed ? (
        <Icon aria-label="Reviewed" icon={REVIEW_ICON} size={14} />
      ) : null}
    </span>
  );
}

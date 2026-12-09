"use client";

import {
  createContext,
  type JSX,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useMemo,
} from "react";
import { useDockActions } from "@omerdlw/base-framework/dock";
import { useGlobalEvent } from "@omerdlw/base-framework/hooks";
import { useToast } from "@omerdlw/base-framework/notification";
import { report } from "@omerdlw/base-framework/utils";
import { useSurfacePreload } from "@/design";
import { useAuth, useOpenSignIn } from "@/social/account/auth/provider";
import { createStore } from "@/lib/store";
import { useStore } from "@/lib/use-store";
import { useTask } from "@/lib/hooks";
import { seriesLogSurface } from "@/screen/surfaces";
import {
  getSeriesLogAction,
  setSeriesLibraryAction,
  setSeriesProgressAction,
  setSeriesRatingAction,
  undoSeriesProgressAction,
} from "./actions";
import {
  EMPTY_SERIES_LOG,
  type ProgressRequest,
  type RatingScope,
  type SeriesLog,
} from "./log-model";

export const SERIES_LOG_CHANGE = "series-log:change";

export interface SeriesLogChange {
  log: SeriesLog;
  seriesId: number;
}

const FRESH_MS = 5000;
const kept = createStore<ReadonlyMap<string, { at: number; log: SeriesLog }>>(
  new Map(),
);

function keep(key: string, log: SeriesLog) {
  kept.set((current) => new Map(current).set(key, { at: Date.now(), log }));
}

interface SeriesLogApi {
  busy: boolean;
  hasAired: boolean;
  isLoaded: boolean;
  log: SeriesLog;
  mark: (request: ProgressRequest) => Promise<void>;
  openLog: () => void;
  rate: (scope: RatingScope, rating: number | null) => Promise<void>;
  ready: boolean;
  seriesId: number;
  setWatchlist: (active: boolean) => Promise<void>;
  signedIn: boolean;
}

const SeriesLogContext = createContext<SeriesLogApi>({
  busy: false,
  hasAired: false,
  isLoaded: false,
  log: EMPTY_SERIES_LOG,
  mark: async () => {},
  openLog: () => {},
  rate: async () => {},
  ready: false,
  seriesId: 0,
  setWatchlist: async () => {},
  signedIn: false,
});

export const useSeriesLog = () => use(SeriesLogContext);

/** The kept log for the signed-in user, readable outside the provider tree. */
export function useStoredSeriesLog(seriesId: number): SeriesLog | null {
  const auth = useAuth();
  const userId = auth.isAuthenticated ? (auth.user?.id ?? null) : null;
  const key = userId ? `${userId}:${seriesId}` : null;
  return (
    useStore(kept, (entries) => (key ? entries.get(key)?.log : undefined)) ??
    null
  );
}

export function SeriesLogProvider({
  children,
  series,
}: {
  children: ReactNode;
  series: { hasAired: boolean; id: number; season?: number; title: string };
}): JSX.Element {
  const auth = useAuth();
  const openSignIn = useOpenSignIn();
  const toast = useToast();
  const { openSurface } = useDockActions();
  useSurfacePreload(seriesLogSurface);
  const userId = auth.isAuthenticated ? (auth.user?.id ?? null) : null;
  const key = userId ? `${userId}:${series.id}` : null;
  const stored = useStore(kept, (entries) =>
    key ? entries.get(key) : undefined,
  );
  const { pending: busy, run } = useTask({
    fallback: "Couldn't update your log. Please try again",
    name: "SeriesLog update",
  });

  const setLog = useCallback(
    (log: SeriesLog) => {
      if (key) keep(key, log);
    },
    [key],
  );

  useGlobalEvent<SeriesLogChange>(key ? SERIES_LOG_CHANGE : null, (change) => {
    if (change?.seriesId === series.id) setLog(change.log);
  });

  useEffect(() => {
    if (!key) return;
    const current = kept.get().get(key);
    if (current && Date.now() - current.at < FRESH_MS) return;
    let cancelled = false;
    getSeriesLogAction(series.id)
      .then((result) => {
        if (cancelled) return;
        if (result.success) setLog(result.log);
        else report("SeriesLog load", result.error);
      })
      .catch((error) => report("SeriesLog load", error));
    return () => {
      cancelled = true;
    };
  }, [key, series.id, setLog]);

  const log = stored?.log ?? EMPTY_SERIES_LOG;
  const isLoaded = key === null || stored !== undefined;

  const gate = useCallback(() => {
    if (!auth.isReady) return false;
    if (!key) {
      openSignIn();
      return false;
    }
    return true;
  }, [auth.isReady, key, openSignIn]);

  const undo = useCallback(
    async (cursor: SeriesLog["cursor"], diaryId: string | null) => {
      const result = await run(
        () => undoSeriesProgressAction(series.id, cursor, diaryId),
        { key: "undo" },
      );
      if (result) setLog(result.log);
    },
    [run, series.id, setLog],
  );

  const mark = useCallback(
    async (request: ProgressRequest) => {
      if (!gate()) return;
      const before = log;
      const result = await run(
        () => setSeriesProgressAction(series.id, request, null),
        { key: "mark" },
      );
      if (!result) return;
      setLog(result.log);
      if (result.log.cursor === before.cursor) return;
      toast(
        <span className="flex items-center gap-3">
          {result.marked ?? "Unmarked"}
          <button
            className="font-semibold underline underline-offset-2"
            onClick={() => void undo(before.cursor, result.diaryId)}
            type="button"
          >
            Undo
          </button>
        </span>,
        { duration: 6000 },
      );
    },
    [gate, log, run, series.id, setLog, toast, undo],
  );

  const rate = useCallback(
    async (scope: RatingScope, rating: number | null) => {
      if (!gate()) return;
      const result = await run(
        () => setSeriesRatingAction(series.id, scope, rating),
        { key: "rate" },
      );
      if (result) setLog(result.log);
    },
    [gate, run, series.id, setLog],
  );

  const setWatchlist = useCallback(
    async (active: boolean) => {
      if (!gate() || busy) return;
      const before = log;
      setLog({ ...before, watchlist: active });
      const result = await run(
        () => setSeriesLibraryAction(series.id, "watchlist", active),
        { key: "watchlist" },
      );
      setLog(result ? result.log : before);
    },
    [busy, gate, log, run, series.id, setLog],
  );

  const openLog = useCallback(() => {
    if (!gate()) return;
    void seriesLogSurface.open(openSurface, {
      data: {
        hasAired: series.hasAired,
        log: isLoaded ? log : null,
        season: series.season,
        seriesId: series.id,
        title: series.title,
      },
    });
  }, [gate, isLoaded, log, openSurface, series]);

  const value = useMemo<SeriesLogApi>(
    () => ({
      busy,
      hasAired: series.hasAired,
      isLoaded,
      log,
      mark,
      openLog,
      rate,
      ready: auth.isReady,
      seriesId: series.id,
      setWatchlist,
      signedIn: key !== null,
    }),
    [
      auth.isReady,
      busy,
      isLoaded,
      key,
      log,
      mark,
      openLog,
      rate,
      series.hasAired,
      series.id,
      setWatchlist,
    ],
  );
  return <SeriesLogContext value={value}>{children}</SeriesLogContext>;
}

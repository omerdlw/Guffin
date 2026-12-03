"use client";

import { useCallback, useEffect, useState } from "react";
import { useGlobalEvent } from "@omerdlw/base-framework/hooks";
import { report } from "@omerdlw/base-framework/utils";
import { useAuth } from "@/features/auth/provider";
import { REVIEW_EVENTS } from "@/features/reviews/model";
import { createStore } from "@/shared/store";
import { useStore } from "@/shared/use-store";
import { getMovieLogAction } from "./actions";
import { EMPTY_MOVIE_LOG, type MovieLog } from "./model";

const FRESH_MS = 5000;
const kept = createStore<ReadonlyMap<string, { at: number; log: MovieLog }>>(
  new Map(),
);

function keep(key: string, log: MovieLog) {
  kept.set((current) => new Map(current).set(key, { at: Date.now(), log }));
}

interface LogChange {
  log?: MovieLog;
  reason?: string;
  tmdbId?: number | null;
}

interface MovieLogState {
  isLoaded: boolean;
  key: string | null;
  log: MovieLog;
  setLog: (log: MovieLog) => void;
}

export function useMovieLogState(movieId: number): MovieLogState {
  const auth = useAuth();
  const userId = auth.isAuthenticated ? (auth.user?.id ?? null) : null;
  const key = userId ? `${userId}:${movieId}` : null;
  const stored = useStore(kept, (entries) =>
    key ? entries.get(key) : undefined,
  );
  const [version, setVersion] = useState(0);

  const setLog = useCallback(
    (log: MovieLog) => {
      if (key) keep(key, log);
    },
    [key],
  );

  useGlobalEvent<LogChange>(key ? REVIEW_EVENTS.CHANGE : null, (change) => {
    if (change?.reason === "like") return;
    if (change?.log && change.tmdbId === movieId) setLog(change.log);
    else setVersion((current) => current + 1);
  });

  useEffect(() => {
    if (!key) return;
    const current = kept.get().get(key);
    if (version === 0 && current && Date.now() - current.at < FRESH_MS) return;
    let cancelled = false;
    getMovieLogAction(movieId)
      .then((result) => {
        if (cancelled) return;
        if (result.success) setLog(result.log);
        else report("MovieLog load", result.error);
      })
      .catch((error) => report("MovieLog load", error));
    return () => {
      cancelled = true;
    };
  }, [key, movieId, setLog, version]);

  return {
    isLoaded: key === null || stored !== undefined,
    key,
    log: stored?.log ?? EMPTY_MOVIE_LOG,
    setLog,
  };
}

const pillGone = createStore<number | null>(null);

export function useLogPillRef(movieId: number) {
  return useCallback(
    (node: HTMLElement | null) => {
      if (!node) return;
      const observer = new IntersectionObserver(([entry]) =>
        pillGone.set(entry && !entry.isIntersecting ? movieId : null),
      );
      observer.observe(node);
      return () => {
        observer.disconnect();
        if (pillGone.get() === movieId) pillGone.set(null);
      };
    },
    [movieId],
  );
}

export function useLogPillSeen(movieId: number): boolean {
  return useStore(pillGone, (gone) => gone !== movieId);
}

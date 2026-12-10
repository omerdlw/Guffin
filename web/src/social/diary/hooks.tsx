"use client";

import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useGlobalEvent } from "@omerdlw/base-framework/hooks";
import { report } from "@omerdlw/base-framework/utils";
import { useAuth } from "@/social/account/auth/provider";
import { REVIEW_EVENTS } from "@/social/reviews/model";
import { createStore } from "@/lib/store";
import { useStore } from "@/lib/use-store";
import {
  getLibraryMarksAction,
  getMovieLogAction,
} from "@/social/diary/actions";
import { EMPTY_MOVIE_LOG, type MovieLog } from "@/social/diary/model";
import { Icon } from "@/design";
import { useLoad } from "@/lib/hooks";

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

const MARKS_BATCH = 100;

interface Seen {
  known: boolean;
  watched: ReadonlySet<number>;
}

const NOTHING: Seen = { known: false, watched: new Set() };

const SeenContext = createContext<Seen>(NOTHING);

export const useSeen = () => use(SeenContext);

function batches(ids: readonly number[]): number[][] {
  const out: number[][] = [];
  for (let at = 0; at < ids.length; at += MARKS_BATCH) {
    out.push(ids.slice(at, at + MARKS_BATCH));
  }
  return out;
}

export function SeenProvider({
  children,
  ids,
}: {
  children: ReactNode;
  ids: readonly number[];
}) {
  const auth = useAuth();
  const account = auth.isAuthenticated ? (auth.user?.id ?? null) : null;
  const marks = useLoad(
    account && ids.length > 0 ? `${account}:${ids.join(",")}` : null,
    async () => {
      const results = await Promise.all(
        batches(ids).map((batch) => getLibraryMarksAction(batch)),
      );
      const failure = results.find((result) => !result.success);
      if (failure) return failure;
      return {
        account,
        success: true as const,
        watched: new Set(
          results.flatMap((result) => (result.success ? result.watched : [])),
        ),
      };
    },
    { fallback: "", name: "Seen marks", stale: true },
  );
  const watched =
    marks.status === "ready" && marks.data.account === account
      ? marks.data.watched
      : null;

  const value = useMemo<Seen>(
    () => (watched ? { known: true, watched } : NOTHING),
    [watched],
  );

  return <SeenContext value={value}>{children}</SeenContext>;
}

export function SeenMark({ id }: { id: number }) {
  const { known, watched } = useSeen();
  if (!known || !watched.has(id)) return null;
  return (
    <span
      aria-label="Seen"
      className="center pointer-events-none absolute top-2 right-2 z-10 size-6 rounded-full bg-watched text-content-inverse"
      role="img"
    >
      <Icon icon="solar:eye-bold" size={14} />
    </span>
  );
}

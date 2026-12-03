"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { report } from "@omerdlw/base-framework/utils";
import {
  getLibraryMarksAction,
  setMovieLibraryAction,
} from "@/features/account/actions";
import {
  applyMovieLibraryChange,
  type MovieLibraryKind,
} from "@/features/account/model";
import { useAuth, useOpenSignIn } from "@/features/auth/provider";
import { useTask } from "@/shared/task";
import type { CanonFilm } from "./model";

interface Marks {
  account: string | null;
  listed: ReadonlySet<number>;
  watched: ReadonlySet<number>;
}

const EMPTY_FILM_IDS: ReadonlySet<number> = new Set();

export function useCanonMarks(films: CanonFilm[]) {
  const auth = useAuth();
  const openSignIn = useOpenSignIn();
  const { pending, run } = useTask({
    fallback: "Couldn't update your library. Please try again",
    name: "Top 100 toggle",
  });
  const [marks, setMarks] = useState<Marks>({
    account: null,
    listed: EMPTY_FILM_IDS,
    watched: EMPTY_FILM_IDS,
  });

  const account = auth.isAuthenticated ? (auth.user?.id ?? null) : null;
  const known = account !== null && marks.account === account;
  const watched = known ? marks.watched : EMPTY_FILM_IDS;
  const listed = known ? marks.listed : EMPTY_FILM_IDS;
  const ids = useMemo(() => films.map((film) => film.id), [films]);
  const seenCount = useMemo(
    () => films.filter((film) => watched.has(film.id)).length,
    [films, watched],
  );

  useEffect(() => {
    if (!account) return;
    let cancelled = false;
    getLibraryMarksAction(ids)
      .then((result) => {
        if (cancelled) return;
        if (!result.success) {
          report("Top 100 marks", result.error);
          return;
        }
        setMarks({
          account,
          listed: new Set(result.watchlist),
          watched: new Set(result.watched),
        });
      })
      .catch((error) => report("Top 100 marks", error));
    return () => {
      cancelled = true;
    };
  }, [account, ids]);

  const toggle = useCallback(
    async (
      target: CanonFilm,
      kind: Extract<MovieLibraryKind, "watched" | "watchlist">,
    ) => {
      if (!auth.isReady || pending) return;
      if (!account) {
        openSignIn();
        return;
      }
      const before = marks;
      const state = {
        liked: false,
        watched: watched.has(target.id),
        watchlist: listed.has(target.id),
      };
      const apply = (next: typeof state) => {
        const nextWatched = new Set(watched);
        const nextListed = new Set(listed);
        if (next.watched) nextWatched.add(target.id);
        else nextWatched.delete(target.id);
        if (next.watchlist) nextListed.add(target.id);
        else nextListed.delete(target.id);
        setMarks({ account, listed: nextListed, watched: nextWatched });
      };
      apply(applyMovieLibraryChange(state, kind, !state[kind]));
      const result = await run(() =>
        setMovieLibraryAction(target.id, kind, !state[kind]),
      );
      if (result) apply(result.state);
      else setMarks(before);
    },
    [account, auth.isReady, listed, marks, openSignIn, pending, run, watched],
  );

  return {
    account,
    known,
    listed,
    pending,
    ready: auth.isReady,
    seenCount,
    toggle,
    watched,
  };
}

export interface Aired {
  airDate: string;
  episode: number;
  season: number;
}

export type Cursor = { episode: number; season: number } | null;

export type ProgressScope =
  | { episode: number; kind: "episode"; season: number }
  | { kind: "season"; season: number }
  | { kind: "series" };

const indexOf = (aired: readonly Aired[], season: number, episode: number) =>
  aired.findIndex((a) => a.season === season && a.episode === episode);

const toCursor = (entry: Aired | undefined): Cursor =>
  entry ? { episode: entry.episode, season: entry.season } : null;

export function watchedCount(aired: readonly Aired[], cursor: Cursor): number {
  if (!cursor) return 0;
  return aired.filter((a) => isWatched(cursor, a.season, a.episode)).length;
}

export function percent(aired: readonly Aired[], cursor: Cursor): number {
  if (aired.length === 0) return 0;
  return Math.floor((watchedCount(aired, cursor) / aired.length) * 100);
}

export function episodesLeft(aired: readonly Aired[], cursor: Cursor): number {
  return aired.length - watchedCount(aired, cursor);
}

export function isComplete(aired: readonly Aired[], cursor: Cursor): boolean {
  return aired.length > 0 && watchedCount(aired, cursor) === aired.length;
}

/** Ring for the dock icon; null when there is nothing to show yet. */
export function ringState(
  aired: readonly Aired[],
  cursor: Cursor,
): { done: boolean; percent: number } | null {
  if (aired.length === 0 || watchedCount(aired, cursor) === 0) return null;
  return {
    done: isComplete(aired, cursor),
    percent: percent(aired, cursor),
  };
}

export function isWatched(
  cursor: Cursor,
  season: number,
  episode: number,
): boolean {
  if (!cursor) return false;
  return (
    season < cursor.season ||
    (season === cursor.season && episode <= cursor.episode)
  );
}

export function cursorFor(
  aired: readonly Aired[],
  scope: ProgressScope,
): Cursor {
  if (scope.kind === "series") {
    if (aired.length === 0) throw new RangeError("No aired episodes");
    return toCursor(aired.at(-1));
  }
  if (scope.kind === "season") {
    const last = aired.findLast((a) => a.season === scope.season);
    if (!last)
      throw new RangeError(`No aired episodes in season ${scope.season}`);
    return toCursor(last);
  }
  const index = indexOf(aired, scope.season, scope.episode);
  if (index < 0) {
    throw new RangeError(
      `Episode S${scope.season}·E${scope.episode} not aired`,
    );
  }
  return toCursor(aired[index]);
}

export function cursorBefore(
  aired: readonly Aired[],
  season: number,
  episode: number,
): Cursor {
  const index = indexOf(aired, season, episode);
  if (index < 0) {
    throw new RangeError(`Episode S${season}·E${episode} not aired`);
  }
  return toCursor(aired[index - 1]);
}

/** What a stored row should say once the aired list is known again. */
export function reconcile(
  cursor: Cursor,
  completedAt: string | null,
  aired: readonly Aired[],
  now: string,
): { airedTotal: number; completedAt: string | null; watchedCount: number } {
  return {
    airedTotal: aired.length,
    completedAt: isComplete(aired, cursor) ? (completedAt ?? now) : null,
    watchedCount: watchedCount(aired, cursor),
  };
}

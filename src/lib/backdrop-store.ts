import { isTmdbImagePath } from "@/lib/tmdb";
import { createStore, type Store } from "@/lib/store";

export type BackdropKind = "movie" | "person" | "season" | "series";

interface BackdropEntry {
  backdrop: string;
  updatedAt: number;
}

type BackdropEntries = Readonly<Record<string, BackdropEntry>>;

const STORAGE_KEY = "GUFFIN_ARTWORK";

const MAX_ENTRIES = 200;

const EMPTY: BackdropEntries = Object.freeze({});

export function backdropAttributes(path: string | null) {
  return path ? { "data-backdrop-path": path } : ({} as Record<string, never>);
}

export function backdropKey(kind: BackdropKind, id: number): string {
  return `${kind}:${id}`;
}

function isKey(key: string): boolean {
  return /^(?:movie|person|season|series):[1-9]\d{0,9}$/.test(key);
}

function parseEntry(value: unknown): BackdropEntry | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (!isTmdbImagePath(raw.backdrop)) return null;
  return {
    backdrop: raw.backdrop,
    updatedAt:
      typeof raw.updatedAt === "number" && Number.isFinite(raw.updatedAt)
        ? raw.updatedAt
        : 0,
  };
}

function prune(entries: Record<string, BackdropEntry>): BackdropEntries {
  return Object.fromEntries(
    Object.entries(entries)
      .sort(([, a], [, b]) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_ENTRIES),
  );
}

function parse(raw: string | null): BackdropEntries {
  if (!raw) return EMPTY;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return EMPTY;
    const entries: Record<string, BackdropEntry> = {};
    for (const [key, value] of Object.entries(parsed)) {
      const entry = isKey(key) ? parseEntry(value) : null;
      if (entry) entries[key] = entry;
    }
    return prune(entries);
  } catch {
    return EMPTY;
  }
}

export function resolveBackdrop(
  entries: BackdropEntries,
  kind: BackdropKind,
  id: number,
  fallback: string | null,
): string | null {
  return entries[backdropKey(kind, id)]?.backdrop ?? fallback;
}

function attempt<T>(run: () => T, fallback: T): T {
  try {
    return run();
  } catch {
    return fallback;
  }
}

function storage(): Storage | null {
  return typeof window === "undefined" ? null : window.localStorage;
}

function load(): string | null {
  return attempt(() => storage()?.getItem(STORAGE_KEY) ?? null, null);
}

let stored: string | null | undefined;

function read(): BackdropEntries {
  stored = load();
  return parse(stored);
}

export const backdropEntries: Store<BackdropEntries> = createStore(read, {
  server: EMPTY,
  watch(store) {
    const sync = () => {
      if (load() !== stored) store.set(read());
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === STORAGE_KEY) sync();
    };
    sync();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  },
});

function write(next: BackdropEntries): void {
  if (next === backdropEntries.get()) return;
  attempt(() => {
    const target = storage();
    if (!target) return;
    if (Object.keys(next).length === 0) {
      target.removeItem(STORAGE_KEY);
    } else {
      target.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  }, undefined);
  stored = load();
  backdropEntries.set(next);
}

export function setBackdrop(
  kind: BackdropKind,
  id: number,
  path: string,
): void {
  if (!isTmdbImagePath(path)) return;
  write(
    prune({
      ...backdropEntries.get(),
      [backdropKey(kind, id)]: { backdrop: path, updatedAt: Date.now() },
    }),
  );
}

export function clearBackdrop(kind: BackdropKind, id: number): void {
  const { [backdropKey(kind, id)]: removed, ...rest } = backdropEntries.get();
  if (removed) write(rest);
}

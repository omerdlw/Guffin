"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  report,
  toUserMessage,
  UserError,
} from "@omerdlw/base-framework/utils";
import { useToast } from "@omerdlw/base-framework/notification";

type Loaded<T> =
  | { error: string; status: "error" }
  | { status: "loading" }
  | { data: T; status: "ready" };

type Settled<T> = Exclude<T, { success: false }>;

interface LoadOptions {
  fallback: string;
  name: string;
  stale?: boolean;
}

const LOADING = { status: "loading" } as const;

const failed = (value: unknown): value is { error: string; success: false } =>
  typeof value === "object" &&
  value !== null &&
  (value as { success?: unknown }).success === false;

export function useLoad<T>(
  key: string | null,
  load: () => Promise<T>,
  { fallback, name, stale = false }: LoadOptions,
): Loaded<Settled<T>> {
  const [settled, setSettled] = useState<{
    key: string;
    value: Loaded<Settled<T>>;
  } | null>(null);
  const read = useEffectEvent(load);
  const fail = useEffectEvent((error: unknown) => {
    report(name, error);
    return fallback;
  });

  useEffect(() => {
    if (key === null) return;
    let live = true;
    read().then(
      (value) => {
        if (!live) return;
        setSettled({
          key,
          value: failed(value)
            ? { error: value.error, status: "error" }
            : { data: value as Settled<T>, status: "ready" },
        });
      },
      (error: unknown) => {
        const message = fail(error);
        if (live) {
          setSettled({ key, value: { error: message, status: "error" } });
        }
      },
    );
    return () => {
      live = false;
    };
  }, [key]);

  if (!settled || key === null) return LOADING;
  return settled.key === key || stale ? settled.value : LOADING;
}

interface TaskOptions {
  fallback: string;
  message?: (error: unknown, fallback: string) => string;
  name?: string;
}

interface RunOptions {
  fallback?: string;
  key?: string;
  name?: string;
  success?: string;
}

type Outcome<T> = { error: unknown; ok: false } | { ok: true; value: T };

export interface Task {
  busy(key: string): boolean;
  pending: boolean;
  run<T>(
    work: () => Promise<T>,
    options?: RunOptions,
  ): Promise<Settled<T> | null>;
}

export function useTask({ fallback, message, name }: TaskOptions): Task {
  const toast = useToast();
  const running = useRef(new Set<string>());
  const [active, setActive] = useState<ReadonlySet<string>>(() => new Set());

  const mark = (key: string, on: boolean) => {
    if (on) running.current.add(key);
    else running.current.delete(key);
    setActive(new Set(running.current));
  };

  async function run<T>(
    work: () => Promise<T>,
    {
      fallback: failure = fallback,
      key = "",
      name: scope = name,
      success,
    }: RunOptions = {},
  ): Promise<Settled<T> | null> {
    if (running.current.has(key)) return null;
    mark(key, true);
    const outcome: Outcome<Settled<T>> = await work().then(
      (value) =>
        failed(value)
          ? { error: new UserError(value.error), ok: false }
          : { ok: true, value: value as Settled<T> },
      (error: unknown) => ({ error, ok: false }),
    );
    mark(key, false);
    if (outcome.ok) {
      if (success) toast(success);
      return outcome.value;
    }
    const { error } = outcome;
    if (scope && !(error instanceof UserError)) report(scope, error);
    toast(
      message
        ? message(error, failure)
        : toUserMessage(error, { fallback: failure }),
    );
    return null;
  }

  return {
    busy: (key) => active.has(key),
    pending: active.size > 0,
    run,
  };
}

export interface Page<T, C> {
  items: T[];
  next: C | null;
  total?: number | null;
}

interface PagesOptions<T, C> {
  enabled?: boolean;
  fallback?: string;
  id?: (item: T) => number | string;
  initial?: Page<T, C>;
  key?: unknown;
  load: (cursor: C | null) => Promise<Page<T, C>>;
  name: string;
}

interface PagesState<T, C> {
  error: unknown;
  from: { epoch: number; key: unknown } | null;
  items: T[];
  next: C | null;
  pending: boolean;
  seed: Page<T, C> | undefined;
  total: number | null;
}

export interface Pages<T, C> {
  drop(gone: (item: T) => boolean): () => void;
  error: unknown;
  hasMore: boolean;
  items: T[];
  loading: boolean;
  more(): void;
  next: C | null;
  pending: boolean;
  reload(): void;
  total: number | null;
  update(change: (items: T[]) => T[]): void;
}

function seeded<T, C>(seed: Page<T, C> | undefined): PagesState<T, C> {
  return {
    error: null,
    from: null,
    items: seed?.items ?? [],
    next: seed?.next ?? null,
    pending: false,
    seed,
    total: seed?.total ?? null,
  };
}

export function usePages<T, C>({
  enabled = true,
  fallback,
  id,
  initial,
  key,
  load,
  name,
}: PagesOptions<T, C>): Pages<T, C> {
  const toast = useToast();
  const self = initial === undefined;
  const [state, setState] = useState(() => seeded<T, C>(initial));
  const [epoch, setEpoch] = useState(0);
  const request = useRef(0);
  const busy = useRef(false);

  if (!self && state.seed !== initial) setState(seeded(initial));

  const read = useEffectEvent((cursor: C | null) => load(cursor));

  useEffect(() => {
    if (!enabled || (!self && epoch === 0)) return;
    const mine = ++request.current;
    const from = { epoch, key };
    read(null).then(
      (page) => {
        if (mine !== request.current) return;
        setState((current) => ({ ...seeded(page), from, seed: current.seed }));
      },
      (error: unknown) => {
        if (mine !== request.current) return;
        setState((current) => ({ ...current, error, from }));
      },
    );
  }, [enabled, epoch, key, self]);

  const wanted = enabled && (self || epoch > 0);
  const current =
    state.from !== null && state.from.epoch === epoch && state.from.key === key;

  const more = () => {
    const cursor = state.next;
    if (cursor === null || busy.current) return;
    busy.current = true;
    const mine = request.current;
    setState((current) => ({ ...current, pending: true }));
    void load(cursor).then(
      (page) => {
        busy.current = false;
        if (mine !== request.current) return;
        setState((current) => {
          const known = id ? new Set(current.items.map(id)) : null;
          const fresh = known
            ? page.items.filter((item) => !known.has(id!(item)))
            : page.items;
          return {
            ...current,
            items: [...current.items, ...fresh],
            next: page.next,
            pending: false,
          };
        });
      },
      (error: unknown) => {
        busy.current = false;
        setState((current) => ({ ...current, pending: false }));
        if (!fallback) return;
        report(name, error);
        toast(fallback);
      },
    );
  };

  const drop = (gone: (item: T) => boolean) => {
    let before: PagesState<T, C> | null = null;
    setState((current) => {
      const count = current.items.filter(gone).length;
      if (count === 0) return current;
      before = current;
      return {
        ...current,
        items: current.items.filter((item) => !gone(item)),
        next:
          typeof current.next === "number"
            ? (Math.max(0, current.next - count) as C)
            : current.next,
        total:
          current.total === null ? null : Math.max(0, current.total - count),
      };
    });
    return () => {
      if (before) setState(before);
    };
  };

  return {
    drop,
    error: current ? state.error : null,
    hasMore: state.next !== null,
    items: state.items,
    loading: wanted && !current && state.items.length === 0,
    more,
    next: state.next,
    pending: state.pending,
    reload: () => setEpoch((current) => current + 1),
    total: state.total,
    update: (change) =>
      setState((current) => ({ ...current, items: change(current.items) })),
  };
}

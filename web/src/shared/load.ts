"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { report } from "@omerdlw/base-framework/utils";

export type Loaded<T> =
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

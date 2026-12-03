"use client";

import { useRef, useState } from "react";
import { useToast } from "@omerdlw/base-framework/notification";
import {
  report,
  toUserMessage,
  UserError,
} from "@omerdlw/base-framework/utils";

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

type Settled<T> = Exclude<T, { success: false }>;

type Outcome<T> = { error: unknown; ok: false } | { ok: true; value: T };

export interface Task {
  busy(key: string): boolean;
  pending: boolean;
  run<T>(
    work: () => Promise<T>,
    options?: RunOptions,
  ): Promise<Settled<T> | null>;
}

const failed = (value: unknown): value is { error: string; success: false } =>
  typeof value === "object" &&
  value !== null &&
  (value as { success?: unknown }).success === false;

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

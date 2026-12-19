import { useSyncExternalStore } from "react";
import type { Store } from "./store";

export function useStore<T>(store: Store<T>): T;
export function useStore<T, S>(store: Store<T>, select: (value: T) => S): S;
export function useStore<T, S>(
  store: Store<T>,
  select?: (value: T) => S,
): S | T {
  const pick = (value: T) => (select ? select(value) : value);
  return useSyncExternalStore(
    store.subscribe,
    () => pick(store.get()),
    () => pick(store.server),
  );
}

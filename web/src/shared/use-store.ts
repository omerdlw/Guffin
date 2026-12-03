import { useEffect, useSyncExternalStore } from "react";
import { createStore, type Store } from "./store";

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

export interface Hold {
  held(): boolean;
  useHeld(): boolean;
  useHold(active?: boolean): void;
}

export function createHold(): Hold {
  const count = createStore(0);
  const held = (value: number) => value > 0;

  const take = () => {
    count.set((current) => current + 1);
    let taken = true;
    return () => {
      if (!taken) return;
      taken = false;
      count.set((current) => current - 1);
    };
  };

  return {
    held: () => held(count.get()),
    useHeld: () => useStore(count, held),
    useHold: (active = true) => {
      useEffect(() => (active ? take() : undefined), [active]);
    },
  };
}

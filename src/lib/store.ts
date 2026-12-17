export interface Source<T> {
  get(): T;
  subscribe(listener: (value: T) => void): () => void;
}

export interface Store<T> extends Source<T> {
  set(next: T | ((current: T) => T)): void;
  readonly server: T;
}

interface StoreOptions<T> {
  equal?: (a: T, b: T) => boolean;
  server?: T;
  watch?: (store: Store<T>) => () => void;
}

const UNSET = Symbol("unset");

export function createStore<T>(
  initial: T | (() => T),
  options: StoreOptions<T> = {},
): Store<T> {
  const { equal = Object.is, watch } = options;
  const listeners = new Set<(value: T) => void>();
  let value: T | typeof UNSET = UNSET;
  let unwatch: (() => void) | null = null;

  const get = (): T => {
    if (value === UNSET) {
      value = typeof initial === "function" ? (initial as () => T)() : initial;
    }
    return value;
  };

  const store: Store<T> = {
    get,
    server: "server" in options ? (options.server as T) : (initial as T),
    set(next) {
      const current = get();
      const resolved =
        typeof next === "function"
          ? (next as (current: T) => T)(current)
          : next;
      if (equal(current, resolved)) return;
      value = resolved;
      for (const listener of Array.from(listeners)) listener(resolved);
    },
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1 && watch) unwatch = watch(store);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          unwatch?.();
          unwatch = null;
        }
      };
    },
  };
  return store;
}

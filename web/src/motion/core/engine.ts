import { createStore, type Source, type Store } from "@/lib/store";

export type Curve = (t: number) => number;

type Phase = "read" | "update" | "render";

export interface Frame {
  time: number;
  delta: number;
}

type Task = (frame: Frame) => void;

interface Clock {
  readonly time: number;
  add(phase: Phase, task: Task): () => void;
  once(phase: Phase, task: Task): void;
}

export interface Viewport {
  width: number;
  height: number;
}

export interface Pointer {
  x: number;
  y: number;
  active: boolean;
}

export interface Engine {
  clock: Clock;
  scroll: Store<number>;
  viewport: Source<Viewport>;
  pointer: Source<Pointer>;
  reduced: Source<boolean>;
  extent: Source<number>;
}

interface MouseSample {
  at: number;
  x: number;
  y: number;
  present: boolean;
}

const ENGINE_PHASES: readonly Phase[] = ["read", "update", "render"];

const ENGINE_MAX_DELTA = 1 / 20;

const ENGINE_FIRST_DELTA = 1 / 60;

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

const ENGINE_REST: Pointer = { x: 0, y: 0, active: false };

const sameViewport = (a: Viewport, b: Viewport) =>
  a.width === b.width && a.height === b.height;

const samePointer = (a: Pointer, b: Pointer) =>
  a.x === b.x && a.y === b.y && a.active === b.active;

function rethrow(error: unknown) {
  queueMicrotask(() => {
    throw error;
  });
}

function createClock(): Clock {
  const tasks: Record<Phase, Set<Task>> = {
    read: new Set(),
    update: new Set(),
    render: new Set(),
  };
  let onces: Record<Phase, Task[]> = { read: [], update: [], render: [] };
  let time = 0;
  let last: number | null = null;
  let request: number | null = null;

  const pending = () =>
    ENGINE_PHASES.some(
      (phase) => tasks[phase].size > 0 || onces[phase].length > 0,
    );

  function run(delta: number) {
    time += delta;
    const frame: Frame = { time, delta };
    for (const phase of ENGINE_PHASES) {
      for (const task of Array.from(tasks[phase])) {
        try {
          task(frame);
        } catch (error) {
          rethrow(error);
        }
      }
      const queue = onces[phase];
      onces = { ...onces, [phase]: [] };
      for (const task of queue) {
        try {
          task(frame);
        } catch (error) {
          rethrow(error);
        }
      }
    }
  }

  function tick(now: number) {
    request = null;
    const delta =
      last === null
        ? ENGINE_FIRST_DELTA
        : Math.min((now - last) / 1000, ENGINE_MAX_DELTA);
    last = now;
    run(delta);
    if (pending()) wake();
    else last = null;
  }

  function wake() {
    if (request !== null || typeof requestAnimationFrame === "undefined")
      return;
    request = requestAnimationFrame(tick);
  }

  return {
    get time() {
      return time;
    },
    add(phase, task) {
      tasks[phase].add(task);
      wake();
      return () => {
        tasks[phase].delete(task);
      };
    },
    once(phase, task) {
      onces[phase].push(task);
      wake();
    },
  };
}

function createEngine(): Engine {
  const clock = createClock();
  const browser = typeof window !== "undefined";

  const scroll = createStore(browser ? window.scrollY : 0);
  const viewport = createStore<Viewport>(
    browser
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 0, height: 0 },
    { equal: sameViewport },
  );
  const pointer = createStore<Pointer>(ENGINE_REST, { equal: samePointer });
  const reduced = createStore(
    browser ? matchMedia(REDUCED_MOTION_QUERY).matches : false,
  );
  const extent = createStore(
    browser ? document.documentElement.scrollHeight : 0,
  );
  if (browser) {
    const listen = <K extends keyof WindowEventMap>(
      type: K,
      handler: (event: WindowEventMap[K]) => void,
    ) => window.addEventListener(type, handler, { passive: true });

    listen("scroll", () => {
      scroll.set(window.scrollY);
    });

    listen("resize", () =>
      viewport.set({ width: window.innerWidth, height: window.innerHeight }),
    );

    listen("pointermove", (event) => {
      if (event.pointerType === "touch") return;
      const { width, height } = viewport.get();
      if (width === 0 || height === 0) return;
      pointer.set({
        x: (event.clientX / width) * 2 - 1,
        y: (event.clientY / height) * 2 - 1,
        active: true,
      });
    });

    document.addEventListener("mouseout", (event) => {
      if (event.relatedTarget === null) pointer.set(ENGINE_REST);
    });

    const media = matchMedia(REDUCED_MOTION_QUERY);
    media.addEventListener("change", () => reduced.set(media.matches));

    new ResizeObserver(() =>
      extent.set(document.documentElement.scrollHeight),
    ).observe(document.documentElement);
  }

  return { clock, scroll, viewport, pointer, reduced, extent };
}

let shared: Engine | null = null;

export function sharedEngine(): Engine {
  shared ??= createEngine();
  return shared;
}

const pointer: MouseSample = { at: 0, present: false, x: 0, y: 0 };

let users = 0;

const move = (event: PointerEvent) => {
  if (event.pointerType !== "mouse") return;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.present = true;
  pointer.at = performance.now();
};
const leave = () => {
  pointer.present = false;
};

export function watchPointer(): () => void {
  if (users++ === 0) {
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("mouseleave", leave);
  }
  return () => {
    if (--users > 0) return;
    window.removeEventListener("pointermove", move);
    document.documentElement.removeEventListener("mouseleave", leave);
  };
}

export function pointerFromCentre(): [number, number] {
  if (!pointer.present) return [0, 0];
  return [
    (pointer.x / window.innerWidth) * 2 - 1,
    (pointer.y / window.innerHeight) * 2 - 1,
  ];
}

export function pointerSample(): Readonly<MouseSample> {
  return pointer;
}

/*
 * Just after a frame is drawn the page's layout is fresh, so a measurement
 * taken there costs nothing; taken in the middle of a React commit or before
 * other writers in a frame, the same read lays the whole page out again.
 * One frame callback and one message carry every task queued for that paint.
 */
let paintQueue: (() => void)[] = [];
let paintFrame = 0;
let paintChannel: MessageChannel | null = null;

const flushPaint = () => {
  const tasks = paintQueue;
  paintQueue = [];
  for (const task of tasks) task();
};

/** Runs `task` once, right after the next frame is drawn. Returns a cancel. */
export function afterPaint(task: () => void): () => void {
  let live = true;
  paintQueue.push(() => {
    if (live) task();
  });
  if (!paintFrame) {
    paintFrame = requestAnimationFrame(() => {
      paintFrame = 0;
      if (!paintChannel) {
        paintChannel = new MessageChannel();
        paintChannel.port1.onmessage = flushPaint;
      }
      paintChannel.port2.postMessage(null);
    });
  }
  return () => {
    live = false;
  };
}

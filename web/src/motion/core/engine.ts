import { createStore, type Source, type Store } from "@/shared/store";

export type Curve = (t: number) => number;

interface TimeSpring {
  period: number;
  damping: number;
}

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

type Drive =
  | { tween: number; curve: Curve; delay?: number }
  | { spring: TimeSpring; delay?: number };

type Motion =
  | {
      kind: "tween";
      from: number;
      to: number;
      start: number;
      duration: number;
      curve: Curve;
    }
  | {
      kind: "spring";
      target: number;
      start: number;
      offset: number;
      velocity: number;
      spring: TimeSpring;
    };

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

type State = readonly [position: number, velocity: number];

const ENGINE_PHASES: readonly Phase[] = ["read", "update", "render"];

const ENGINE_MAX_DELTA = 1 / 20;

const ENGINE_FIRST_DELTA = 1 / 60;

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

const ENGINE_REST: Pointer = { x: 0, y: 0, active: false };

const sameViewport = (a: Viewport, b: Viewport) =>
  a.width === b.width && a.height === b.height;

const samePointer = (a: Pointer, b: Pointer) =>
  a.x === b.x && a.y === b.y && a.active === b.active;

function springAt(
  spring: TimeSpring,
  offset: number,
  velocity: number,
  t: number,
): State {
  const omega = (2 * Math.PI) / spring.period;
  const zeta = spring.damping;

  if (zeta < 1) {
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    const a = offset;
    const b = (velocity + zeta * omega * offset) / wd;
    const decay = Math.exp(-zeta * omega * t);
    const cos = Math.cos(wd * t);
    const sin = Math.sin(wd * t);
    return [
      decay * (a * cos + b * sin),
      decay *
        ((b * wd - zeta * omega * a) * cos - (a * wd + zeta * omega * b) * sin),
    ];
  }

  if (zeta === 1) {
    const a = offset;
    const b = velocity + omega * offset;
    const decay = Math.exp(-omega * t);
    return [decay * (a + b * t), decay * (b - omega * (a + b * t))];
  }

  const root = omega * Math.sqrt(zeta * zeta - 1);
  const r1 = -zeta * omega + root;
  const r2 = -zeta * omega - root;
  const c2 = (velocity - r1 * offset) / (r2 - r1);
  const c1 = offset - c2;
  const e1 = Math.exp(r1 * t);
  const e2 = Math.exp(r2 * t);
  return [c1 * e1 + c2 * e2, r1 * c1 * e1 + r2 * c2 * e2];
}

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

export class Value {
  private x: number;
  private v = 0;
  private goal: number;
  private motion: Motion | null = null;
  private settle: ((finished: boolean) => void) | null = null;
  private detach: (() => void) | null = null;
  private listeners = new Set<(value: number) => void>();

  constructor(
    private clock: Clock,
    initial = 0,
    private precision = 1e-3,
  ) {
    this.x = initial;
    this.goal = initial;
  }

  get current() {
    return this.x;
  }

  get target() {
    return this.goal;
  }

  get moving() {
    return this.motion !== null;
  }

  set(value: number) {
    this.halt(false);
    this.x = value;
    this.v = 0;
    this.goal = value;
    this.notify();
  }

  to(target: number, drive: Drive): Promise<boolean> {
    this.halt(false);
    this.goal = target;
    const start = this.clock.time + (drive.delay ?? 0);
    this.motion =
      "tween" in drive
        ? {
            kind: "tween",
            from: this.x,
            to: target,
            start,
            duration: drive.tween,
            curve: drive.curve,
          }
        : {
            kind: "spring",
            target,
            start,
            offset: this.x - target,
            velocity: this.v,
            spring: drive.spring,
          };
    return this.run();
  }

  stop() {
    this.halt(false);
    this.v = 0;
    this.goal = this.x;
  }

  subscribe(listener: (value: number) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private run() {
    return new Promise<boolean>((resolve) => {
      this.settle = resolve;
      this.detach = this.clock.add("update", this.tick);
    });
  }

  private halt(finished: boolean) {
    this.detach?.();
    this.detach = null;
    this.motion = null;
    const settle = this.settle;
    this.settle = null;
    settle?.(finished);
  }

  private land(value: number) {
    this.x = value;
    this.v = 0;
    this.halt(true);
    this.notify();
  }

  private tick = ({ time, delta }: Frame) => {
    const motion = this.motion;
    if (!motion) return;
    const t = time - motion.start;
    if (t < 0) return;

    if (motion.kind === "tween") {
      const p = motion.duration > 0 ? Math.min(1, t / motion.duration) : 1;
      if (p >= 1) return this.land(motion.to);
      const x = motion.from + (motion.to - motion.from) * motion.curve(p);
      this.v = delta > 0 ? (x - this.x) / delta : 0;
      this.x = x;
    } else {
      const [offset, velocity] = springAt(
        motion.spring,
        motion.offset,
        motion.velocity,
        t,
      );
      if (
        Math.abs(offset) < this.precision &&
        Math.abs(velocity) < this.precision * 10
      )
        return this.land(motion.target);
      this.x = motion.target + offset;
      this.v = velocity;
    }
    this.notify();
  };

  private notify() {
    for (const listener of Array.from(this.listeners)) listener(this.x);
  }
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
      if (!drivenScroll.has(scroll)) scroll.set(window.scrollY);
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

export const drivenScroll = new WeakSet<Source<number>>();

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

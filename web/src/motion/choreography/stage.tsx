"use client";

import {
  createContext,
  type CSSProperties,
  type ElementType,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  type AmbientConfig,
  type AmbientPalette,
  useAmbientTheme,
} from "@omerdlw/base-framework/ambient";
import { PAGE_NEUTRAL } from "@/design/tokens/colour";
import { usePathname } from "next/navigation";
import { useEngine } from "@/motion/core/react";
import {
  type Choreography,
  compile,
  LEAVING,
  type Moves,
  type TextMoves,
} from "@/motion/choreography/choreo";
import { SPRINGS, STAGGER } from "@/motion/choreography/pace";
import { createWrites } from "@/motion/choreography/writes";
import {
  type Marks,
  resolve,
  scenes,
} from "@/motion/choreography/score";
import {
  type HandOff,
  landHand,
  listenForHand,
} from "@/motion/choreography/hand-off";

interface StageRoles<P extends string, S extends string> {
  parts: readonly P[];
  sections?: readonly S[];
  scope?: string;
  motion?: Choreography<P, S>;
  glide?: Glide;
  opening?: number;
  inset?: number;
  /** Seconds between neighbours that come into view together. */
  tempo?: number;
  /** The least of its own length an entrance is cut to by a fast scroll. */
  patience?: number;
  /** Named beats the score can hang cues on (`score.ts`). */
  marks?: Marks;
  /** A section's own tick between rows, in place of `tempo`. */
  ticks?: Partial<Record<S, number>>;
  /**
   * Where a row of a part opens from, in place of reading order: `center`
   * starts in the middle and spreads to both edges together.
   */
  fans?: Partial<Record<P, "center">>;
  /**
   * A part that speaks first: once it starts, whatever comes into view after
   * it waits this long (seconds), so a section's heading is read before what
   * it heads. A fast scroll still cuts the wait to its pace.
   */
  leads?: Partial<Record<P, number>>;
  /**
   * A picture picked up on the page before lands in this page's dock: how it
   * flies (`hand-off.ts`). Without it the page lets the dock change in place.
   */
  handoff?: HandOff;
}

/** Every stage listens for the hand; one that asks lands what it picked up. */
function useHand(handoff: HandOff | undefined) {
  const path = usePathname();
  useEffect(() => {
    listenForHand();
    if (handoff) return landHand(path, handoff);
  }, [handoff, path]);
}

/** What one stage brings to the sequencer beyond its pulse. */
interface Cast {
  ticks?: Partial<Record<string, number>>;
  fans?: Partial<Record<string, "center">>;
  leads?: Partial<Record<string, number>>;
  /** The parts whose length is counted in their lines (`Enter.lines`). */
  measured?: string;
}

const NO_CAST: Cast = {};


interface Glide {
  duration: number;
  ease: (t: number) => number;
}

const GlideContext = createContext<Glide | null>(null);

export const useGlide = () => useContext(GlideContext);

const TextContext = createContext<
  Partial<Record<string, TextMoves | undefined>>
>({});

const order = (index: number | undefined): CSSProperties | undefined =>
  index === undefined ? undefined : ({ "--i": index } as CSSProperties);

interface PartProps<P extends string> {
  name: P;
  as?: ElementType;
  className?: string;
  index?: number;
  children?: ReactNode;
}

interface SectionProps<S extends string> {
  cue: S;
  as?: ElementType;
  className?: string;
  now?: boolean;
  children?: ReactNode;
}

interface TextProps<P extends string> {
  part: P;
  text: string;
  index?: number;
  as?: ElementType;
  className?: string;
}

interface HeaderProps<P extends string> {
  part: P;
  title: string;
  actions?: ReactNode;
  className?: string;
  nameClassName?: string;
  progress?: number;
}

interface CountProps<P extends string> {
  part: P;
  value: number;
  format: (value: number) => string;
  index?: number;
  className?: string;
}

interface ExposeProps<P extends string> {
  part: P;
  text: string;
  index?: number;
  as?: ElementType;
  className?: string;
  truncate?: boolean;
}

interface SwapProps<S extends string> {
  id: string;
  cue: S;
  as?: ElementType;
  className?: string;
  now?: boolean;
  intro?: S;
  children: ReactNode;
}

interface DeckProps<K extends string, S extends string> {
  views: Record<K, ReactNode>;
  shown: K;
  cue?: S;
  className?: string;
  viewClassName?: string;
  onSwitch?: (view: K) => void;
}

interface WallStageProps<S extends string> {
  cue: S;
  wall: ReactNode;
  children: ReactNode;
}

type WallPhase = "page" | "wall";

interface WallState {
  phase: WallPhase;
  open: (from?: HTMLElement | null) => void;
  close: () => void;
}

const WALL_RETURN_MARGIN = 24;

const WallContext = createContext<WallState | null>(null);

export const useWall = () => useContext(WallContext);

const dialogOpen = () =>
  Boolean(document.querySelector("[role='dialog'], [aria-modal='true']"));

export function Part({
  name,
  as: Tag = "div",
  className,
  index,
  children,
}: PartProps<string>) {
  return (
    <Tag className={className} data-part={name} style={order(index)}>
      {children}
    </Tag>
  );
}

export function Section({
  cue,
  as: Tag = "section",
  className,
  children,
}: SectionProps<string>) {
  return (
    <Tag className={className} data-section={cue}>
      {children}
    </Tag>
  );
}

function sequence(count: number, moves: TextMoves, seed: string): number[] {
  const order = moves.order ?? "forward";
  const at = Array.from({ length: count }, (_, i) => i);
  if (order === "center") {
    const middle = (count - 1) / 2;
    return at.map((i) => Math.round(Math.abs(i - middle)));
  }
  if (order === "random") {
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++)
      hash = Math.imul(hash ^ seed.charCodeAt(i), 16777619);
    const next = () => {
      hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
      hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
      return ((hash ^= hash >>> 16) >>> 0) / 4294967296;
    };
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [at[i], at[j]] = [at[j]!, at[i]!];
    }
  }
  return at;
}

function units(text: string, moves: TextMoves) {
  const solid = text.split(/\s+/).filter(Boolean);
  return moves.by === "word"
    ? solid.length
    : solid.reduce((sum, word) => sum + [...word].length, 0);
}

const counted = (
  text: string,
  moves: TextMoves | undefined,
  style?: CSSProperties,
): CSSProperties | undefined =>
  moves?.budget
    ? ({ ...style, "--n": units(text, moves) } as CSSProperties)
    : style;

function split(text: string, moves: TextMoves) {
  const words = text.split(/(\s+)/);
  const count = units(text, moves);
  const slot = sequence(count, moves, text);
  let w = 0;
  let c = 0;
  return words.map((word, key) => {
    if (/^\s+$/.test(word)) return word;
    const inner =
      moves.by === "char"
        ? [...word].map((char, at) => (
            <span
              data-c=""
              key={at}
              style={{ "--c": slot[c++] } as CSSProperties}
            >
              {char}
            </span>
          ))
        : word;
    const unit =
      moves.by === "word" ? (
        <span data-w="" style={{ "--w": slot[w++] } as CSSProperties}>
          {inner}
        </span>
      ) : (
        <span className="inline-block whitespace-nowrap">{inner}</span>
      );
    return moves.mask ? (
      <span data-m="" key={key}>
        {unit}
      </span>
    ) : (
      <span className="contents" key={key}>
        {unit}
      </span>
    );
  });
}

function Text({
  part,
  text,
  index,
  as: Tag = "span",
  className,
}: TextProps<string>) {
  const moves = useContext(TextContext)[part];
  if (!moves)
    return (
      <Tag className={className} data-part={part} style={order(index)}>
        {text}
      </Tag>
    );
  return (
    <Tag
      aria-label={text}
      className={className}
      data-part={part}
      style={counted(text, moves, order(index))}
    >
      <span aria-hidden="true">{split(text, moves)}</span>
    </Tag>
  );
}

export function Header({
  part,
  title,
  actions,
  className,
  nameClassName,
  progress,
}: HeaderProps<string>) {
  const meter =
    progress === undefined ? null : Math.max(0, Math.min(1, progress));
  const moves = useContext(TextContext)[part];

  return (
    <div className={className ?? "relative z-10 mb-4"} data-part={part}>
      <div className="flex min-h-8 w-full flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex min-w-0 shrink-0 items-center">
          {moves ? (
            <h2
              aria-label={title}
              className={nameClassName}
              style={counted(title, moves)}
            >
              <span aria-hidden="true">{split(title, moves)}</span>
            </h2>
          ) : (
            <h2 className={nameClassName}>{title}</h2>
          )}
        </div>
        {meter === null && !actions ? null : (
          <div
            aria-hidden={meter === null ? "true" : undefined}
            aria-valuemax={meter === null ? undefined : 100}
            aria-valuemin={meter === null ? undefined : 0}
            aria-valuenow={meter === null ? undefined : Math.round(meter * 100)}
            className="relative h-2 min-w-6 flex-1 origin-left"
            data-slot="rule"
            role={meter === null ? undefined : "progressbar"}
          >
            <div
              className={
                meter === null
                  ? "absolute inset-x-0 top-1/2 h-px bg-accent/20"
                  : "absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-accent/20"
              }
            >
              {meter === null ? null : (
                <div
                  className="h-full rounded-full bg-accent/75"
                  style={{ width: `${(meter * 100).toFixed(2)}%` }}
                />
              )}
            </div>
          </div>
        )}
        {actions ? (
          <div className="ml-auto min-w-0 max-w-full" data-slot="actions">
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Expose({
  part,
  text,
  index,
  as: Tag = "span",
  className,
  truncate = false,
}: ExposeProps<string>) {
  const moves = useContext(TextContext)[part];
  const body = moves ? (
    <span aria-hidden="true">{split(text, moves)}</span>
  ) : (
    text
  );
  return (
    <Tag
      aria-label={moves ? text : undefined}
      className={className}
      data-part={part}
      style={counted(text, moves, {
        ...order(index),
        display: Tag === "span" ? "inline-block" : undefined,
      })}
    >
      {truncate ? <span className="block truncate">{body}</span> : body}
    </Tag>
  );
}

const DIGITS = "0123456789";

/* A low digit takes a full turn first, so every reel visibly runs. */
const reelOf = (digit: string) => {
  const at = DIGITS.indexOf(digit);
  return (at < 5 ? DIGITS : "") + DIGITS.slice(0, at + 1);
};

/**
 * A figure whose digits are reels. It rests on the value, so it needs no
 * script; a role with a `reel` slot runs them up to it.
 */
export function Figure({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {[...text].map((char, at) =>
          DIGITS.includes(char) ? (
            <span className="relative inline-block tabular-nums" key={at}>
              <span className="invisible">{char}</span>
              <span className="absolute inset-0 mask-y-from-70%">
                <span
                  className="absolute inset-x-0 bottom-0 flex flex-col"
                  data-slot="reel"
                >
                  {[...reelOf(char)].map((digit, row) => (
                    <span key={row}>{digit}</span>
                  ))}
                </span>
              </span>
            </span>
          ) : (
            char
          ),
        )}
      </span>
    </span>
  );
}

function Count({ part, value, format, index, className }: CountProps<string>) {
  return (
    <Part as="span" className={className} index={index} name={part}>
      <Figure text={format(value)} />
    </Part>
  );
}

const LEAVE_LIMIT_MS = 3000;

function Swap({
  id,
  cue,
  as: Tag = "div",
  className,
  children,
}: SwapProps<string>) {
  const [shown, setShown] = useState(id);
  const box = useRef<HTMLElement>(null);
  const held = useRef(children);

  useLayoutEffect(() => {
    if (id === shown) held.current = children;
  });

  useEffect(() => {
    const element = box.current;
    if (id === shown || !element) return;
    element.setAttribute("data-leaving", "");
    /*
     * The leave runs only on a box that is drawn. Its own animations say so
     * from the styles alone; asking for its boxes lays the page out first.
     */
    const leaving = element
      .getAnimations()
      .some(
        (animation) =>
          animation instanceof CSSAnimation &&
          animation.animationName.includes(LEAVING),
      );
    if (!leaving) {
      element.removeAttribute("data-leaving");
      setShown(id);
      return;
    }
    const done = () => setShown(id);
    const end = (event: AnimationEvent) => {
      if (event.target === element && event.animationName.endsWith(LEAVING))
        done();
    };
    element.addEventListener("animationend", end);
    const limit = setTimeout(done, LEAVE_LIMIT_MS);
    return () => {
      element.removeEventListener("animationend", end);
      clearTimeout(limit);
      element.removeAttribute("data-leaving");
    };
  }, [id, shown]);

  return (
    <div>
      <Tag className={className} data-section={cue} key={shown} ref={box}>
        {/* eslint-disable-next-line react-hooks/refs */}
        {id === shown ? children : held.current}
      </Tag>
    </div>
  );
}

function Deck<K extends string>({
  views,
  shown,
  className,
  viewClassName,
  onSwitch,
}: DeckProps<K, string>) {
  const last = useRef(shown);
  const latest = useRef(onSwitch);

  useEffect(() => {
    latest.current = onSwitch;
  });

  useLayoutEffect(() => {
    if (last.current === shown) return;
    last.current = shown;
    latest.current?.(shown);
  }, [shown]);

  return (
    <div className={className}>
      {(Object.keys(views) as K[]).map((key) => (
        <div
          className={viewClassName}
          data-section="view"
          hidden={key !== shown}
          key={key}
        >
          {views[key]}
        </div>
      ))}
    </div>
  );
}

function WallStage({ wall, children }: WallStageProps<string>) {
  const [phase, setPhase] = useState<WallPhase>("page");
  const anchor = useRef<HTMLElement | null>(null);

  const jump = useCallback((top: number) => {
    window.scrollTo({ top, behavior: "instant" });
  }, []);

  const open = useCallback((from: HTMLElement | null = null) => {
    anchor.current = from;
    setPhase("wall");
  }, []);

  const close = useCallback(() => setPhase("page"), []);

  useLayoutEffect(() => {
    if (phase === "wall") return jump(0);
    const from = anchor.current;
    if (!from?.isConnected) return;
    jump(
      from.getBoundingClientRect().top + window.scrollY - WALL_RETURN_MARGIN,
    );
  }, [phase, jump]);

  useEffect(() => {
    if (phase !== "wall") return;
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !dialogOpen()) close();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [close, phase]);

  const value = useMemo(() => ({ phase, open, close }), [phase, open, close]);
  const hung = phase === "wall";

  return (
    <WallContext value={value}>
      <div hidden={hung}>{children}</div>
      {hung ? <div>{wall}</div> : null}
    </WallContext>
  );
}

const ROLES = "[data-part], [data-section]";

function afterFrame(task: () => void) {
  let pending: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    if (pending !== undefined) return;
    pending = setTimeout(() => {
      pending = undefined;
      task();
    }, 0);
  };
  schedule.cancel = () => clearTimeout(pending);
  return schedule;
}
const KEYFRAME_META = new Set([
  "offset",
  "computedOffset",
  "easing",
  "composite",
]);
const CURTAIN_LIMIT_MS = 12000;

const INSET = 0.16;

const ROW_SLACK = 12;

interface Pulse {
  tick: number;
  span: number;
  reach: number;
  floor: number;
}

const PULSE: Pulse = {
  tick: STAGGER,
  span: SPRINGS.smooth.duration,
  reach: 0.382,
  floor: 0.236,
};

const STILL_MS = 96;

interface Arrival {
  node: Element;
  top: number;
  left: number;
  width: number;
}

type Spot = { top: number; left: number; width: number };

/**
 * A row's order from its middle: the nearest the centre is first, and two at
 * the same distance either side share a place, so the row opens symmetrically.
 */
function fromCenter(row: Arrival[]): number[] {
  const lo = Math.min(...row.map((a) => a.left));
  const hi = Math.max(...row.map((a) => a.left + a.width));
  const mid = (lo + hi) / 2;
  const away = row.map((a) => Math.abs(a.left + a.width / 2 - mid));
  const steps = [...away].sort((a, b) => a - b);
  const places: number[] = [];
  for (const d of steps)
    if (!places.length || d - places.at(-1)! > 8) places.push(d);
  return away.map((d) => places.findIndex((p) => Math.abs(p - d) <= 8));
}

function useCue(
  root: { current: HTMLElement | null },
  on: boolean,
  opening: number,
  inset = INSET,
  pulse: Pulse = PULSE,
  cued = "",
  cast: Cast = NO_CAST,
) {
  const { ticks, fans, leads, measured } = cast;
  const engine = useEngine();
  useEffect(() => {
    const element = root.current;
    if (!on || !element) return;

    let open = opening <= 0;
    let began = 0;
    let hold: ReturnType<typeof setTimeout> | undefined;
    let origin = performance.now() / 1000;
    let lane = -Infinity;
    /* Nothing new starts before this: a lead (a heading) is still speaking. */
    let quiet = -Infinity;
    const held: Element[] = [];
    const done = new WeakSet<Element>();
    let speed = 0;
    let lastY = engine.scroll.get();
    let lastAt = performance.now();
    const stopSpeed = engine.scroll.subscribe((y) => {
      const at = performance.now();
      const dt = at - lastAt;
      if (Math.abs(y - lastY) > engine.viewport.get().height * 0.5)
        ensurePast();
      if (dt > 0) {
        const v = (Math.abs(y - lastY) / dt) * 1000;
        speed = dt > STILL_MS ? v : speed + (v - speed) * Math.min(1, dt / 48);
      }
      lastY = y;
      lastAt = at;
    });
    const velocity = () => (performance.now() - lastAt > STILL_MS ? 0 : speed);
    const spots = new WeakMap<Element, Spot>();
    const note = (entries: IntersectionObserverEntry[]) => {
      const y = engine.scroll.get();
      for (const { target, boundingClientRect: rect } of entries)
        spots.set(target, {
          top: rect.top + y,
          left: rect.left,
          width: rect.width,
        });
    };
    const measure = (node: Element): Arrival => {
      let spot = spots.get(node);
      if (!spot) {
        const rect = node.getBoundingClientRect();
        spot = {
          top: rect.top + engine.scroll.get(),
          left: rect.left,
          width: rect.width,
        };
      }
      return { node, top: spot.top, left: spot.left, width: spot.width };
    };

    /* Every entrance decided in a callback lands in one write phase a frame. */
    const writes = createWrites(requestAnimationFrame);

    const forget = (node: Element) => {
      done.add(node);
      seen.unobserve(node);
      ahead.unobserve(node);
      near?.unobserve(node);
      past?.unobserve(node);
      waiting.delete(node);
      showing.delete(node);
    };

    const play = (batch: Element[]) => {
      const fresh = [...new Set(batch)].filter(
        (node) => !done.has(node) && !node.hasAttribute("data-seen"),
      );
      if (!fresh.length) return;
      /* A paragraph's length follows its lines: count them as it plays. */
      if (measured)
        for (const node of fresh) {
          if (!(node instanceof HTMLElement) || !node.matches(measured)) continue;
          const style = getComputedStyle(node);
          const line =
            parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5;
          const lines = Math.max(1, Math.round(node.offsetHeight / line));
          writes.set(node, "--lines", String(lines));
        }
      const queued = (
        cued ? fresh.filter((node) => node.matches(cued)) : fresh
      ).map(measure);
      const nodes = new Set(queued.map(({ node }) => node));
      /* The outermost pieces: a piece inside another plays on its cue. */
      const tops = queued.filter(({ node }) => {
        for (
          let up = node.parentElement?.closest("[data-part]");
          up && element.contains(up);
          up = up.parentElement?.closest("[data-part]")
        )
          if (nodes.has(up)) return false;
        return true;
      });
      tops.sort((a, b) => a.top - b.top || a.left - b.left);
      const now = performance.now() / 1000;
      const rows: Arrival[][] = [];
      for (const arrival of tops) {
        const row = rows.at(-1);
        if (row && arrival.top - row[0]!.top <= ROW_SLACK) row.push(arrival);
        else rows.push([arrival]);
      }
      const { tick, span, reach, floor } = pulse;
      const v = velocity();
      const budget =
        v > 0 ? (reach * engine.viewport.get().height) / v : Infinity;
      const pace = Math.min(1, Math.max(floor, budget / span));
      const latest = now + Math.max(0, budget - pace * span);
      /* A section may keep its own tick; the stage's is the fallback. */
      const tickOf = (node: Element) => {
        const key = node.closest("[data-section]")?.getAttribute("data-section");
        return (key && ticks?.[key]) || tick;
      };
      const beat = (t: number, step: number) =>
        origin + Math.ceil((t - origin) / step - 1e-6) * step;
      const first = rows[0] ? tickOf(rows[0][0]!.node) : tick;
      let start = beat(
        Math.max(now, Math.min(lane + first, now + first)),
        first,
      );
      const paceValue = String(Math.round(pace * 1000) / 1000);
      /* How long the opening has been running: a held entrance waits less. */
      const since = `${Math.round(Math.max(0, now * 1000 - began))}ms`;
      for (const row of rows) {
        row.sort((a, b) => a.left - b.left);
        const step = tickOf(row[0]!.node);
        if (start < quiet) start = beat(quiet, step);
        if (start > latest)
          start = Math.max(now, lane, beat(latest, step) - step);
        lane = start;
        const part = row[0]!.node.getAttribute("data-part");
        const places =
          part && fans?.[part] === "center"
            ? fromCenter(row)
            : row.map((_, column) => column);
        row.forEach(({ node }, column) => {
          const fan = step * Math.min(places[column]!, 7) * pace;
          const wait = `${Math.round((start - now + fan) * 1000)}ms`;
          writes.set(node, "--cue", wait);
          writes.set(node, "--pace", paceValue);
          writes.set(node, "--since", since);
          if (node.hasAttribute("data-section"))
            writes.set(node, "--lead", wait);
        });
        /* A row speaks first when any piece in it is a lead. */
        const said = Math.max(
          0,
          ...row.map(
            ({ node }) => leads?.[node.getAttribute("data-part") ?? ""] ?? 0,
          ),
        );
        if (said) quiet = Math.max(quiet, start + said * pace);
        start = beat(start + step, step);
      }
      for (const node of fresh) {
        writes.mark(node, "data-seen");
        forget(node);
      }
    };

    const land = (nodes: Element[]) => {
      if (!nodes.length) return;
      for (const node of nodes) {
        node.setAttribute("data-seen", "");
        forget(node);
      }
      const landing = nodes.flatMap((node) =>
        node
          .getAnimations({ subtree: true })
          .filter(
            (animation) =>
              animation instanceof CSSAnimation &&
              animation.timeline === document.timeline &&
              !animation.animationName.endsWith(LEAVING),
          ),
      );
      for (const animation of landing) animation.finish();
    };

    const release = (batch: Element[]) => {
      if (open) play(batch);
      else held.push(...batch);
    };

    const unhold = () => {
      if (open) return;
      clearTimeout(hold);
      open = true;
      play(held.splice(0));
    };
    const start = () => {
      element.setAttribute("data-play", "");
      began = performance.now();
      origin = began / 1000;
      if (open || hold) return;
      hold = setTimeout(unhold, opening * 1000);
    };

    const stopLift = whenLifted(element, start);

    const seen = new IntersectionObserver(
      (entries) => {
        const crossed = entries.filter((e) => e.isIntersecting);
        note(crossed);
        release(crossed.map((e) => e.target));
      },
      { rootMargin: `0px 0px -${inset * 100}% 0px` },
    );
    /* Spots are taken before a piece crosses, so crossing measures nothing. */
    const ahead = new IntersectionObserver(
      (entries) => note(entries.filter((e) => e.isIntersecting)),
      { rootMargin: "0px 0px 60% 0px" },
    );
    let past: IntersectionObserver | null = null;
    const ensurePast = () => {
      if (past) return;
      past = new IntersectionObserver(
        (entries) =>
          land(
            entries
              .filter(
                (e) =>
                  e.isIntersecting &&
                  e.boundingClientRect.bottom <= 0 &&
                  !done.has(e.target),
              )
              .map((e) => e.target),
          ),
        { rootMargin: "1000000px 0px -100% 0px" },
      );
      for (const node of waiting) past.observe(node);
    };
    const showing = new Set<Element>();
    const waiting = new Set<Element>();
    let near: IntersectionObserver | null = null;
    const atEnd = () =>
      engine.scroll.get() + engine.viewport.get().height >=
      engine.extent.get() - 2;
    const hear = (entries: IntersectionObserverEntry[]) => {
      note(entries.filter((e) => e.isIntersecting));
      for (const entry of entries)
        if (entry.isIntersecting) showing.add(entry.target);
        else showing.delete(entry.target);
      settle();
    };
    const settle = () => {
      if (!atEnd()) {
        near?.disconnect();
        near = null;
        showing.clear();
        return;
      }
      if (!near) {
        near = new IntersectionObserver(hear);
        for (const node of waiting) near.observe(node);
        return;
      }
      if (showing.size) release([...showing]);
    };
    const settleLater = afterFrame(settle);
    window.addEventListener("scroll", settleLater, { passive: true });
    const stopExtent = engine.extent.subscribe(settleLater);
    const stopViewport = engine.viewport.subscribe(settleLater);
    const watch = (node: Element) => {
      const observe = (target: Element) => {
        if (target.hasAttribute("data-seen")) return;
        seen.observe(target);
        ahead.observe(target);
        waiting.add(target);
        past?.observe(target);
        near?.observe(target);
      };
      if (node.matches(ROLES)) observe(node);
      node.querySelectorAll(ROLES).forEach(observe);
    };
    watch(element);
    if (engine.scroll.get() > 0) ensurePast();
    settleLater();

    const added = new MutationObserver((records) => {
      for (const record of records)
        record.addedNodes.forEach((node) => {
          if (!(node instanceof Element)) return;
          if (began && node instanceof HTMLElement)
            node.style.setProperty(
              "--late",
              `${Math.round(performance.now() - began)}ms`,
            );
          watch(node);
        });
    });
    added.observe(element, { childList: true, subtree: true });

    return () => {
      stopLift();
      stopSpeed();
      clearTimeout(hold);
      seen.disconnect();
      ahead.disconnect();
      near?.disconnect();
      past?.disconnect();
      stopExtent();
      stopViewport();
      window.removeEventListener("scroll", settleLater);
      settleLater.cancel();
      added.disconnect();
    };
  }, [engine, root, on, opening, inset, pulse, cued, cast]);
}

function whenLifted(element: HTMLElement, start: () => void) {
  let frame = 0;
  const play = () => {
    if (frame || element.querySelector("[data-curtain]")) return;
    curtain.disconnect();
    clearTimeout(limit);
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(start);
    });
  };
  const curtain = new MutationObserver(play);
  curtain.observe(element, {
    attributeFilter: ["data-curtain"],
    childList: true,
    subtree: true,
  });
  const limit = setTimeout(() => {
    curtain.disconnect();
    if (!frame) start();
  }, CURTAIN_LIMIT_MS);
  play();
  return () => {
    cancelAnimationFrame(frame);
    curtain.disconnect();
    clearTimeout(limit);
  };
}

function useTouch(root: { current: HTMLElement | null }, on: boolean) {
  useEffect(() => {
    const element = root.current;
    if (!on || !element) return;
    /*
     * Only a hand that moved touches. A page scrolled under a resting pointer
     * also sends pointerover, and a card still arriving under the cursor
     * would be cut to its end mid-flight.
     */
    let movedAt = -Infinity;
    let scrolledAt = -Infinity;
    const moved = (event: PointerEvent) => {
      if (event.movementX || event.movementY) movedAt = performance.now();
    };
    const scrolled = () => {
      scrolledAt = performance.now();
    };
    const touch = (event: Event) => {
      if (!(event.target instanceof Element)) return;
      if (event.type === "pointerover" && scrolledAt >= movedAt) return;
      let host: Element | null = null;
      for (
        let node = event.target.closest("[data-part]");
        node && element.contains(node);
        node = node.parentElement?.closest("[data-part]") ?? null
      )
        host = node;
      if (!host) return;
      /* A group that asks its hover to wait (`useArrival`) is let land. */
      if (event.type === "pointerover" && host.closest("[data-arriving]"))
        return;
      for (const animation of host.getAnimations({ subtree: true })) {
        if (
          !(animation instanceof CSSAnimation) ||
          animation.playState !== "running" ||
          animation.timeline !== document.timeline ||
          animation.animationName.endsWith(LEAVING)
        )
          continue;
        /* One still waiting for its cue is left to arrive in its turn. */
        const delay = Number(animation.effect?.getTiming().delay ?? 0);
        if (Number(animation.currentTime ?? 0) < delay) continue;
        const effect = animation.effect as KeyframeEffect | null;
        const target = effect?.target;
        if (!(target instanceof HTMLElement || target instanceof SVGElement))
          continue;
        const style = getComputedStyle(target);
        const eases = style.transitionDuration
          .split(",")
          .some((duration) => parseFloat(duration) > 0);
        if (!eases) continue;
        const held = [
          ...new Set(
            effect!
              .getKeyframes()
              .flatMap((frame) => Object.keys(frame))
              .filter((key) => !KEYFRAME_META.has(key))
              .map((key) =>
                key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`),
              ),
          ),
        ].map((property) => [property, style.getPropertyValue(property)]);
        for (const [property, value] of held)
          target.style.setProperty(property, value!);
        animation.cancel();
        void getComputedStyle(target).opacity;
        for (const [property] of held) target.style.removeProperty(property!);
      }
    };
    /* Focus may scroll a role only to the very foot: it is seen all the same. */
    const reach = (event: Event) => {
      if (!(event.target instanceof Element)) return;
      for (
        let node = event.target.closest("[data-part], [data-section]");
        node && element.contains(node);
        node =
          node.parentElement?.closest("[data-part], [data-section]") ?? null
      )
        node.setAttribute("data-seen", "");
      touch(event);
    };
    element.addEventListener("pointerover", touch);
    element.addEventListener("focusin", reach);
    window.addEventListener("pointermove", moved, { passive: true });
    window.addEventListener("scroll", scrolled, { passive: true });
    return () => {
      element.removeEventListener("pointerover", touch);
      element.removeEventListener("focusin", reach);
      window.removeEventListener("pointermove", moved);
      window.removeEventListener("scroll", scrolled);
    };
  }, [root, on]);
}

function viewRoles(
  motion: Choreography<string, string> | undefined,
  staging: readonly string[] = [],
): string {
  /* A scene's pieces wait for their section, which is queued in their place. */
  const own = (enter: Moves["enter"]) =>
    enter?.on === "view" && enter.scene === undefined;
  const waits = (moves: Moves | undefined): boolean =>
    Boolean(
      moves &&
      (own(moves.enter) ||
        own(moves.text?.enter) ||
        Object.values(moves.slots ?? {}).some((slot) => own(slot?.enter))),
    );
  const pick = (
    group: Partial<Record<string, Moves>> | undefined,
    attr: string,
  ) =>
    Object.entries(group ?? {})
      .filter(([, moves]) => waits(moves))
      .map(([key]) => `[${attr}="${key}"]`);
  const staged = staging.map((key) => `[data-section="${key}"]`);
  return [
    ...new Set([
      ...pick(motion?.parts, "data-part"),
      ...pick(motion?.sections, "data-section"),
      ...staged,
    ]),
  ].join(", ");
}

function longestReveal(motion: unknown): number {
  let longest = 0;
  const walk = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    const enter = value as {
      on?: unknown;
      duration?: unknown;
      delay?: unknown;
      scene?: unknown;
    };
    /* A scene's delays count inside its section, not along the page's rows. */
    if (enter.on === "view" && typeof enter.duration === "number")
      longest = Math.max(
        longest,
        enter.duration +
          (typeof enter.delay === "number" && enter.scene === undefined
            ? enter.delay
            : 0),
      );
    for (const inner of Object.values(value)) walk(inner);
  };
  walk(motion);
  return longest;
}

export function defineStage<
  const P extends string,
  const S extends string = never,
>(roles: StageRoles<P, S>) {
  const {
    scope,
    glide = null,
    inset,
    motion: written,
    marks,
    ticks,
    fans,
    leads,
    handoff,
    opening = 0,
    tempo = STAGGER,
    patience = PULSE.floor,
  } = roles;
  const motion = written && resolve(written, marks, scope);
  const measured = Object.entries(written?.parts ?? {})
    .filter(([, moves]) => (moves as Moves | undefined)?.enter?.lines)
    .map(([key]) => `[data-part="${key}"]`)
    .join(", ");
  const cast: Cast = { ticks, fans, leads, measured };
  const surfaceCast: Cast = { ticks };
  const pulse: Pulse = {
    ...PULSE,
    tick: tempo,
    floor: patience,
    span: longestReveal(written) || PULSE.span,
  };
  const css = scope && motion ? compile(scope, motion) : "";
  /* Read before resolving: resolving turns a scene into plain timing. */
  const cued = viewRoles(written, scenes(written));
  const texts = Object.fromEntries(
    Object.entries(motion?.parts ?? {}).map(([key, moves]) => [
      key,
      (moves as { text?: TextMoves } | undefined)?.text,
    ]),
  );

  function ChoreoRoot({
    light,
    lightLinger,
    lightPalette,
    opening: hold = opening,
    children,
  }: {
    light?: StageLight;
    lightLinger?: number;
    lightPalette?: AmbientPalette | null;
    /** Holds this page's first rows longer than the stage does. */
    opening?: number;
    children: ReactNode;
  }) {
    useStageLight(light, { linger: lightLinger, palette: lightPalette });
    const root = useRef<HTMLDivElement>(null);
    const on = Boolean(scope && css);
    useCue(root, on, hold, inset, pulse, cued, cast);
    useTouch(root, on);
    useHand(handoff);
    if (!scope || !css)
      return <GlideContext value={glide}>{children}</GlideContext>;
    return (
      <GlideContext value={glide}>
        <TextContext value={texts}>
          <style href={`choreo-${scope}`} precedence="choreo">
            {css}
          </style>
          <div
            className="contents"
            data-choreo={scope}
            ref={root}
          >
            {children}
          </div>
        </TextContext>
      </GlideContext>
    );
  }

  function SurfaceRoot({ children }: { children: ReactNode }) {
    const root = useRef<HTMLDivElement>(null);
    useCue(
      root,
      Boolean(scope && css),
      0,
      undefined,
      undefined,
      "",
      surfaceCast,
    );
    if (!scope || !css) return <>{children}</>;
    return (
      <TextContext value={texts}>
        <style href={`choreo-${scope}`} precedence="choreo">
          {css}
        </style>
        <div
          className="contents"
          data-choreo={scope}
          ref={root}
        >
          {children}
        </div>
      </TextContext>
    );
  }

  function Style() {
    if (!scope || !css) return null;
    return (
      <style href={`choreo-${scope}`} precedence="choreo">
        {css}
      </style>
    );
  }

  return {
    StageRoot: ChoreoRoot,
    SurfaceRoot,
    Style,
    Part: Part as (props: PartProps<P>) => ReactNode,
    Section: Section as (props: SectionProps<S>) => ReactNode,
    Text: Text as (props: TextProps<P>) => ReactNode,
    Header: Header as (props: HeaderProps<P>) => ReactNode,
    Bloom: Text as (props: {
      part: P;
      text: string;
      as?: ElementType;
      className?: string;
    }) => ReactNode,
    Expose: Expose as (props: ExposeProps<P>) => ReactNode,
    Count: Count as (props: CountProps<P>) => ReactNode,
    Swap: Swap as (props: SwapProps<S>) => ReactNode,
    Deck: Deck as <K extends string>(props: DeckProps<K, S>) => ReactNode,
    WallStage: WallStage as (props: WallStageProps<S>) => ReactNode,
    usePart: (name: P) => ({ "data-part": name }),
  };
}

declare module "@omerdlw/base-framework/navigation" {
  interface NavigationPayload {
    palette?: AmbientPalette | null;
  }
}

type StageLight = string | null | undefined;

const NEUTRAL: AmbientConfig = {
  colors: { "--ambient-page": PAGE_NEUTRAL, "--ambient-presence": "0" },
};

const NONE: AmbientConfig = {};

export function useStageLight(
  picture: StageLight,
  {
    linger,
    palette,
  }: { linger?: number; palette?: AmbientPalette | null } = {},
): void {
  useAmbientTheme(
    picture === undefined
      ? NONE
      : picture === null
        ? NEUTRAL
        : {
            image: picture,
            initialPalette: palette?.source === picture ? palette : undefined,
            linger,
          },
  );
}

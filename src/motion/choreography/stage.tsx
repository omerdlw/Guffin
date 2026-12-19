"use client";

import {
  createContext,
  type CSSProperties,
  type ElementType,
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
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
import {
  type Choreography,
  compile,
  type Moves,
} from "@/motion/choreography/choreo";
import {
  type HandOff,
  landHand,
  listenForHand,
} from "@/motion/choreography/hand-off";
import { HAND, PICTURE } from "@/motion/motion";

function handsOnly(moves: Moves): Moves {
  const { follow, hover, origin, press, rest, slots } = moves;
  const kept: Moves = { follow, hover, origin, press, rest };
  if (slots)
    kept.slots = Object.fromEntries(
      Object.entries(slots).map(([name, slot]) => [
        name,
        slot && handsOnly(slot),
      ]),
    ) as Moves["slots"];
  return kept;
}

interface StageRoles<P extends string, S extends string> {
  parts: readonly P[];
  sections?: readonly S[];
  scope?: string;
  motion?: Choreography<P>;
  handoff?: HandOff;
}

const REVEAL = new Set(["page-focus", "page-fade"]);
const REVEAL_LIMIT = 8000;

function useSettle(root: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    node.removeAttribute("data-settled");
    let live = true;
    let frame = 0;
    const mark = () => {
      if (live) node.setAttribute("data-settled", "");
    };
    const gated = () =>
      document.documentElement.hasAttribute("data-hand-light") ||
      node.querySelector("[data-backdrop]:not([data-ready])") !== null;
    const settle = () => {
      const running = document.getAnimations().filter((animation) => {
        if (!(animation instanceof CSSAnimation)) return false;
        if (!REVEAL.has(animation.animationName)) return false;
        const target = (animation.effect as KeyframeEffect | null)?.target;
        return target ? node.contains(target) : false;
      });
      if (running.length === 0) return mark();
      void Promise.allSettled(running.map((a) => a.finished)).then(() => {
        if (live) settle();
      });
    };
    const observer = new MutationObserver(() => {
      if (gated()) return;
      observer.disconnect();
      frame = requestAnimationFrame(settle);
    });
    if (gated()) {
      observer.observe(node, {
        attributeFilter: ["data-ready"],
        attributes: true,
        childList: true,
        subtree: true,
      });
      observer.observe(document.documentElement, {
        attributeFilter: ["data-hand-light"],
        attributes: true,
      });
    } else frame = requestAnimationFrame(settle);
    const limit = setTimeout(mark, REVEAL_LIMIT);
    return () => {
      live = false;
      observer.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(limit);
    };
  }, [root]);
}

function useHand(handoff: HandOff | undefined) {
  const path = usePathname();
  useEffect(() => {
    listenForHand();
    if (handoff) return landHand(path, handoff);
  }, [handoff, path]);
}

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
  children: ReactNode;
}

interface DeckProps<K extends string> {
  views: Record<K, ReactNode>;
  shown: K;
  className?: string;
  viewClassName?: string;
  onSwitch?: (view: K) => void;
}

interface WallStageProps {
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

function Text({
  part,
  text,
  index,
  as: Tag = "span",
  className,
}: TextProps<string>) {
  return (
    <Tag className={className} data-part={part} style={order(index)}>
      {text}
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

  return (
    <div className={className ?? "relative z-10 mb-4"} data-part={part}>
      <div className="flex min-h-8 w-full flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex min-w-0 shrink-0 items-center">
          <h2 className={nameClassName}>{title}</h2>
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
  return (
    <Tag
      className={className}
      data-part={part}
      style={{
        ...order(index),
        display: Tag === "span" ? "inline-block" : undefined,
      }}
    >
      {truncate ? <span className="block truncate">{text}</span> : text}
    </Tag>
  );
}

export function Figure({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  return <span className={className}>{text}</span>;
}

function Count({ part, value, format, index, className }: CountProps<string>) {
  return (
    <Part as="span" className={className} index={index} name={part}>
      <Figure text={format(value)} />
    </Part>
  );
}

function Swap({
  id,
  cue,
  as: Tag = "div",
  className,
  children,
}: SwapProps<string>) {
  return (
    <div>
      <Tag className={className} data-section={cue} data-swap="" key={id}>
        {children}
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
}: DeckProps<K>) {
  const last = useRef(shown);
  const switched = useEffectEvent((view: K) => onSwitch?.(view));

  useLayoutEffect(() => {
    if (last.current === shown) return;
    last.current = shown;
    switched(shown);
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

function WallStage({ wall, children }: WallStageProps) {
  const [phase, setPhase] = useState<WallPhase>("page");
  const anchor = useRef<HTMLElement | null>(null);

  const open = (from: HTMLElement | null = null) => {
    anchor.current = from;
    setPhase("wall");
  };

  const close = () => setPhase("page");

  useLayoutEffect(() => {
    const jump = (top: number) => window.scrollTo({ top, behavior: "instant" });
    if (phase === "wall") return jump(0);
    const from = anchor.current;
    if (!from?.isConnected) return;
    jump(
      from.getBoundingClientRect().top + window.scrollY - WALL_RETURN_MARGIN,
    );
  }, [phase]);

  useEffect(() => {
    if (phase !== "wall") return;
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !dialogOpen()) setPhase("page");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [phase]);

  const value = { phase, open, close };
  const hung = phase === "wall";

  return (
    <WallContext value={value}>
      <div hidden={hung}>{children}</div>
      {hung ? <div>{wall}</div> : null}
    </WallContext>
  );
}

export function defineStage<
  const P extends string,
  const S extends string = never,
>(roles: StageRoles<P, S>) {
  const { scope, motion: written, handoff } = roles;

  const picture: Choreography<P> = {
    kinds: HAND,
    parts: Object.fromEntries(
      Object.entries(written?.parts ?? {}).map(([name, moves]) => [
        name,
        moves &&
          ((PICTURE as readonly string[]).includes(name)
            ? moves
            : handsOnly(moves as Moves)),
      ]),
    ) as Choreography<P>["parts"],
  };
  const hands = scope ? compile(scope, picture) : "";

  function ChoreoRoot({
    light,
    lightLinger,
    lightPalette,
    children,
  }: {
    light?: StageLight;
    lightLinger?: number;
    lightPalette?: AmbientPalette | null;
    children: ReactNode;
  }) {
    useStageLight(light, { linger: lightLinger, palette: lightPalette });
    useHand(handoff);
    const root = useRef<HTMLDivElement>(null);
    useSettle(root);
    if (!scope || !hands) return <>{children}</>;
    return (
      <>
        <style href={`choreo-${scope}`} precedence="choreo">
          {hands}
        </style>
        <div className="contents" data-choreo={scope} data-entrance ref={root}>
          {children}
        </div>
      </>
    );
  }

  function SurfaceRoot({ children }: { children: ReactNode }) {
    if (!scope || !hands) return <>{children}</>;
    return (
      <>
        <style href={`choreo-${scope}`} precedence="choreo">
          {hands}
        </style>
        <div className="contents" data-choreo={scope}>
          {children}
        </div>
      </>
    );
  }

  function Style() {
    if (!scope || !hands) return null;
    return (
      <style href={`choreo-${scope}`} precedence="choreo">
        {hands}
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
    Deck: Deck as <K extends string>(props: DeckProps<K>) => ReactNode,
    WallStage: WallStage as (props: WallStageProps) => ReactNode,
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

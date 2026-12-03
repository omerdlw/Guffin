"use client";

import {
  type ComponentProps,
  createContext,
  type ReactNode,
  use,
  useMemo,
  useRef,
  useState,
} from "react";
import { BACKDROP_HERO_TALL_MASK, Room } from "@/ui";
import {
  BACKDROP_HERO_SHORT,
  BACKDROP_HERO_TALL,
  MAIN_COLUMN_CLASS,
  VIEW_CLASS,
} from "@/ui/tokens";
import { useWall } from "@/motion/choreography/stage";
import { REDUCED_MOTION_QUERY } from "@/motion/core/engine";
import { bezier, clamp } from "@/motion/core/math";
import { useScrollDriver } from "@/motion/core/react";
import { Intermission } from "@/motion/effects/intermission";
import { Projection } from "@/motion/webgl/projection";
import { Spill } from "@/motion/webgl/spill";
import { DetailDeck, DetailPart, DetailStageRoot } from "../motion";

interface StageWallSet {
  set: string | null;
  choose: (set: string) => void;
}

const INTERMISSION_TIMING = {
  after: 99.5,
  drift: 38,
  enter: 3.427,
  leave: 1.309,
};

const INTERMISSION_EASE = [0.5, 0.05, 0.1, 1] as const;

const SCROLL_TOP_MARGIN = 24;

const SCROLL_SETTLED = 8;

const BACKDROP_DEFOCUS_FROM = 24;

const BACKDROP_DEFOCUS_TO = 780;

const BACKDROP_CUT = 1.309;

const DEFOCUS = bezier(0.37, 0, 0.63, 1);

const BACKDROP_HALATION = 0.55;

const BACKDROP_POSITION = "center 20%";

const BACKDROP_TALL_FOOT = [0.4, 0.6] as const;

const BACKDROP_TALL_SCRIM = [0.7, 0.24] as const;

const defocusAt = (y: number) =>
  DEFOCUS(
    clamp(
      (y - BACKDROP_DEFOCUS_FROM) /
        (BACKDROP_DEFOCUS_TO - BACKDROP_DEFOCUS_FROM),
      0,
      1,
    ),
  );

const WallSetContext = createContext<StageWallSet>({
  set: null,
  choose: () => {},
});

export const useWallSet = () => use(WallSetContext);

export function DetailStage({
  children,
  light,
}: {
  children: ReactNode;
  light?: string | null;
}) {
  const [set, choose] = useState<string | null>(null);
  const wall = useMemo(() => ({ choose, set }), [set]);

  return (
    <DetailStageRoot light={light ?? undefined} lightLinger={0}>
      <Room grain={false} />
      <WallSetContext value={wall}>{children}</WallSetContext>
    </DetailStageRoot>
  );
}

export function DetailViews<K extends string>({
  focus = null,
  home,
  shown,
  views,
}: {
  focus?: string | null;
  home?: K;
  shown: K;
  views: Record<K, ReactNode>;
}) {
  const column = useRef<HTMLDivElement>(null);
  const driver = useScrollDriver();

  const scroll = (to: number, glide: boolean) => {
    if (driver.active) {
      driver.to(to, { immediate: !glide });
      return;
    }
    const quiet = window.matchMedia(REDUCED_MOTION_QUERY).matches;
    window.scrollTo({
      top: to,
      behavior: glide && !quiet ? "smooth" : "instant",
    });
  };

  const bring = (next: K) => {
    const element = column.current;
    if (!element) return;
    const target = focus ? element.querySelector(focus) : null;
    const margin = target ? SCROLL_TOP_MARGIN * 2 : SCROLL_TOP_MARGIN;
    const { top } = (target ?? element).getBoundingClientRect();
    if (Math.abs(top - margin) <= SCROLL_SETTLED) return;
    if (next === home && top > 0) return;
    scroll(top + window.scrollY - margin, top > 0);
  };

  return (
    <div className={MAIN_COLUMN_CLASS} ref={column}>
      <DetailDeck
        onSwitch={bring}
        shown={shown}
        viewClassName={VIEW_CLASS}
        views={views}
      />
    </div>
  );
}

export function DetailIntermission({
  image,
  title,
}: {
  image: string | null;
  title: string;
}) {
  const away = (useWall()?.phase ?? "page") !== "page";

  return (
    <Intermission
      {...INTERMISSION_TIMING}
      ease={INTERMISSION_EASE}
      image={image}
      paused={away}
      title={title}
    />
  );
}

export function BackdropProjection({
  className,
  cut = BACKDROP_CUT,
  foot,
  mask,
  onCut,
  onReady,
  portrait = null,
  scrim,
  src,
  still = null,
  upcoming = null,
  wipe = false,
}: {
  className?: string;
  cut?: number;
  foot?: ComponentProps<typeof Projection>["foot"];
  mask?: ComponentProps<typeof Projection>["mask"];
  onCut?: (src: string) => void;
  onReady?: () => void;
  portrait?: string | null;
  scrim?: ComponentProps<typeof Projection>["scrim"];
  src: string;
  still?: string | null;
  upcoming?: string | null;
  wipe?: boolean;
}) {
  return (
    <Projection
      className={className}
      cut={cut}
      mask={mask}
      defocusAt={defocusAt}
      foot={foot}
      halation={BACKDROP_HALATION}
      onCut={onCut}
      onReady={onReady}
      portrait={portrait}
      position={BACKDROP_POSITION}
      reel={still}
      scrim={scrim}
      src={src}
      upcoming={upcoming}
      wipe={wipe}
    />
  );
}

export function DetailBackdrop({
  children,
  held = false,
  portrait = null,
  short = false,
  src,
  still = null,
  tall = false,
}: {
  children?: ReactNode;
  held?: boolean;
  portrait?: string | null;
  short?: boolean;
  src: string;
  still?: string | null;
  tall?: boolean;
}) {
  const [ready, setReady] = useState(false);
  const curtained = held && !ready;

  return (
    <div
      className="relative"
      data-curtain={curtained ? "" : undefined}
      data-ready={ready ? "" : undefined}
    >
      <DetailPart name="backdrop">
        <div className="relative">
          {tall && ready ? (
            <Spill
              className="left-1/2 w-screen -translate-x-1/2"
              defocusAt={defocusAt}
              portrait={portrait}
              src={still ?? src}
            />
          ) : null}
          <BackdropProjection
            className={
              tall
                ? BACKDROP_HERO_TALL
                : short
                  ? BACKDROP_HERO_SHORT
                  : undefined
            }
            foot={tall ? BACKDROP_TALL_FOOT : undefined}
            mask={tall ? BACKDROP_HERO_TALL_MASK : undefined}
            onReady={() => setReady(true)}
            portrait={portrait}
            scrim={tall ? BACKDROP_TALL_SCRIM : undefined}
            src={src}
            still={still}
          />
        </div>
      </DetailPart>
      {children}
    </div>
  );
}

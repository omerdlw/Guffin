"use client";

import {
  createContext,
  type ReactNode,
  use,
  useMemo,
  useRef,
  useState,
} from "react";
import { PageDim } from "@/screen/detail/house-lights";
import { MAIN_COLUMN_CLASS, VIEW_CLASS, Z_INDEX } from "@/design/tokens";
import { Grain } from "@/motion/effects/grain";
import { useWall } from "@/motion/choreography/stage";
import { REDUCED_MOTION_QUERY } from "@/motion/core/engine";
import {
  BOARD_OPENING,
  DetailDeck,
  DetailStageRoot,
  detailPart,
} from "./theme";
import { Intermission } from "@/screen/detail/intermission";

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

const WallSetContext = createContext<StageWallSet>({
  set: null,
  choose: () => {},
});

export const useWallSet = () => use(WallSetContext);

/**
 * The scope's two bars: the page opens letterboxed and the frame draws back
 * to the whole screen once the title has landed (the stage's `letterbox`).
 * A stage that does not open them leaves them at rest, off screen.
 */
function Letterbox() {
  return (
    <>
      {(["top", "bottom"] as const).map((edge) => (
        <div
          aria-hidden="true"
          className="cine-bar"
          data-edge={edge}
          key={edge}
          style={{ zIndex: Z_INDEX.LETTERBOX }}
          {...detailPart("letterbox")}
        />
      ))}
    </>
  );
}

export function DetailStage({
  board = false,
  children,
  light,
  root: Root = DetailStageRoot,
}: {
  /** The stage whose composition plays: the detail stage by default. */
  root?: typeof DetailStageRoot;
  /** What is under the title is on the first screen: it waits for the title. */
  board?: boolean;
  children: ReactNode;
  light?: string | null;
}) {
  const [set, choose] = useState<string | null>(null);
  const wall = useMemo(() => ({ choose, set }), [set]);

  return (
    <Root
      light={light ?? undefined}
      lightLinger={0}
      opening={board ? BOARD_OPENING : undefined}
    >
      <PageDim />
      {board ? null : <Letterbox />}
      <Grain dose="titles" layer={Z_INDEX.GRAIN} />
      <WallSetContext value={wall}>{children}</WallSetContext>
    </Root>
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
  const scroll = (to: number, glide: boolean) => {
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

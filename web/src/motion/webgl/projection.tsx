"use client";

import {
  type CSSProperties,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import {
  motion,
  type MotionValue,
  motionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { useEngine } from "../core/react";
import { readable } from "./gl";
import type { Projector } from "./projector";
import { cursorProps } from "@/motion/effects/cursor-props";

export const PORTRAIT_MEDIA = "(width < 40rem)";

interface ProjectionProps {
  className: string;
  cut?: number;
  defocusAt?: (scrollY: number) => number;
  foot?: readonly [number, number];
  halation?: number;
  scrim?: readonly [number, number];
  mask: CSSProperties;
  onCut?: (src: string) => void;
  onReady?: () => void;
  position?: string;
  portrait?: string | null;
  premiere?: boolean;
  reel?: string | null;
  src: string;
  upcoming?: string | null;
  wipe?: boolean;
}

const PROJECTION_KEYWORDS: Record<string, number> = {
  bottom: 1,
  center: 0.5,
  left: 0,
  right: 1,
  top: 0,
};

function parsePosition(position: string): [number, number] {
  const [x = "center", y = "center"] = position.trim().split(/\s+/);
  const read = (value: string) =>
    value.endsWith("%")
      ? Number.parseFloat(value) / 100
      : (PROJECTION_KEYWORDS[value] ?? 0.5);
  return [read(x), read(y)];
}

const PATIENCE_MS = 2500;

const NO_FOOT = [1, 0] as const;

const NO_SCRIM = [0.5, 0] as const;

let projection: Promise<typeof import("./projector")> | null = null;
const loadProjection = () =>
  (projection ??= import("./projector").catch((error: unknown) => {
    projection = null;
    throw error;
  }));

const filmOf = (src: string, portrait: string | null) =>
  portrait && matchMedia(PORTRAIT_MEDIA).matches ? portrait : src;

export function useScrollY(): MotionValue<number> {
  const engine = useEngine();
  const [value] = useState(() => motionValue(0));
  useEffect(() => {
    value.set(engine.scroll.get());
    return engine.scroll.subscribe((y) => value.set(y));
  }, [engine, value]);
  return value;
}

export function Projection({
  className,
  cut = 1.1,
  defocusAt,
  foot = NO_FOOT,
  halation = 0.55,
  scrim = NO_SCRIM,
  mask,
  onCut,
  onReady,
  position = "center 20%",
  portrait = null,
  premiere = false,
  reel = null,
  src,
  upcoming = null,
  wipe = false,
}: ProjectionProps) {
  const reduced = Boolean(useReducedMotion());
  const scrollY = useScrollY();
  const image = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const focusRef = useRef(defocusAt);
  const ready = useEffectEvent(() => onReady?.());
  const cutTo = useEffectEvent((name: string) => onCut?.(name));
  const shown = useRef(false);
  const projector = useRef<Projector | null>(null);
  const [live, setLive] = useState(false);
  const [plain, setPlain] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [late, setLate] = useState(false);
  const softened = useTransform(scrollY, (y) => {
    const amount = reduced ? 0 : (focusRef.current?.(y) ?? 0);
    return amount < 0.002
      ? "none"
      : `saturate(${(1 - amount * 0.35).toFixed(3)})`;
  });

  // The projector reads the defocus on every scroll frame, outside React.
  useEffect(() => {
    focusRef.current = defocusAt;
  }, [defocusAt]);

  useEffect(() => {
    const wait = setTimeout(() => {
      const picture = image.current;
      if (picture?.complete && picture.naturalWidth) setLoaded(true);
      setLate(true);
    }, PATIENCE_MS);
    return () => clearTimeout(wait);
  }, [src]);

  useEffect(() => {
    if (!live && !(late && loaded)) return;
    shown.current = true;
    ready();
  }, [late, live, loaded]);

  useEffect(() => {
    if (plain || !image.current || !canvas.current) return;
    const [x, y] = parsePosition(position);
    const target = canvas.current;
    const source = image.current;
    const film = filmOf(src, portrait);
    let active = true;
    let running: Projector | null = null;
    void loadProjection()
      .then(({ project }) => {
        if (!active) return;
        running = project(target, source, {
          cut: reduced ? 0 : cut,
          defocusAt: focusRef,
          focus: [x, y],
          foot: [foot[0], foot[1]],
          halation,
          scrim: [scrim[0], scrim[1]],
          onCut: (name) => cutTo(name),
          onFail: () => setPlain(true),
          onLive: setLive,
          onRestore: () => setAttempt((count) => count + 1),
          premiere,
          reduced,
          scrollY,
          shown,
          src: film,
          wipe,
        });
        projector.current = running;
      })
      .catch(() => {
        if (active) setPlain(true);
      });
    return () => {
      active = false;
      running?.stop();
      projector.current = null;
      setLive(false);
    };
  }, [
    attempt,
    cut,
    foot,
    halation,
    plain,
    scrim,
    portrait,
    position,
    premiere,
    reduced,
    scrollY,
    src,
    wipe,
  ]);

  useEffect(() => {
    if (live) projector.current?.show(reel ?? filmOf(src, portrait));
    else if (plain) cutTo(reel ?? src);
  }, [live, plain, portrait, reel, src]);

  useEffect(() => {
    if (live && upcoming) projector.current?.preload(upcoming);
  }, [live, upcoming]);

  const portraitSource =
    portrait && !(plain && reel)
      ? plain
        ? portrait
        : readable(portrait)
      : null;

  return (
    <div
      aria-hidden="true"
      className={className}
      {...cursorProps({ stage: true })}
      data-slot="screen"
    >
      <div className="absolute inset-0" style={mask}>
        <div className="absolute inset-0" data-slot="picture">
          <picture>
            {portraitSource ? (
              <source media={PORTRAIT_MEDIA} srcSet={portraitSource} />
            ) : null}
            <motion.img
              alt=""
              className="absolute inset-0 size-full object-cover"
              crossOrigin={plain ? undefined : "anonymous"}
              decoding="async"
              fetchPriority="high"
              key={plain ? "plain" : "read"}
              onError={() => {
                if (plain) onReady?.();
                else setPlain(true);
              }}
              onLoad={plain ? onReady : () => setLoaded(true)}
              ref={image}
              src={plain ? (reel ?? src) : readable(src)}
              style={{
                filter: live ? undefined : softened,
                objectPosition: position,
                visibility: live ? "hidden" : undefined,
              }}
            />
          </picture>
          {plain ? null : (
            <canvas
              className="absolute -inset-0.5 size-[calc(100%+(--spacing(1)))]"
              ref={canvas}
              style={{ opacity: live ? 1 : 0 }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

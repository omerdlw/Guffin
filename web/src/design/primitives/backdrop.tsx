"use client";

import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import { useNavigationIntent } from "@omerdlw/base-framework/navigation";
import { report } from "@omerdlw/base-framework/utils";
import { oklab, type Rgb } from "@/design/tokens/colour";
import { cn } from "@/design/tokens/recipe";
import { tmdbImageUrl } from "@/lib/tmdb";
import { bezier, clamp } from "@/motion/core/math";
import {
  EXPOSURE_KEY,
  exposureGain,
  pictureKey,
  readable,
} from "@/motion/webgl/gl";
import {
  PORTRAIT_MEDIA,
  Projection,
  useScrollY,
} from "@/motion/webgl/projection";
import { motion, useReducedMotion, useTransform } from "@/motion";
import { withTimeout } from "@/lib/http";
import {
  backdropEntries,
  backdropKey,
  type BackdropKind,
} from "@/lib/backdrop-store";
import { SKELETON } from "@/design/primitives/skeleton";

export type BackdropSize = "default" | "short" | "tall" | "fill";

const FRAME =
  "relative isolate h-80 w-[calc(100%+2rem)] -translate-x-4 overflow-hidden sm:h-96 sm:w-[calc(100%+3rem)] sm:-translate-x-6 lg:h-[clamp(36rem,52vw,44rem)] lg:w-[calc(100%+16rem)] lg:-translate-x-32 xl:h-[clamp(40rem,56vw,48rem)] xl:w-[calc(100%+24rem)] xl:-translate-x-48";

const SIDE_COVER: readonly [number, number][] = [
  [0, 100],
  [1.5, 96],
  [3.5, 87],
  [5.5, 75],
  [8, 59],
  [11, 41],
  [14, 25],
  [17, 11],
  [19, 3],
  [20, 0],
];

const BOTTOM_COVER: readonly [number, number][] = [
  [0, 0],
  [28, 0],
  [38, 3],
  [48, 10],
  [58, 22],
  [68, 42],
  [78, 68],
  [88, 88],
  [95, 98],
  [100, 100],
];

const mirror = (stops: readonly [number, number][]) =>
  stops.map(([at, cover]) => [100 - at, cover] as const).reverse();

const coverStops = (list: readonly (readonly [number, number])[]) =>
  list
    .map(
      ([position, cover]) => `rgb(0 0 0 / ${(100 - cover) / 100}) ${position}%`,
    )
    .join(", ");

const EDGE_FADE = [
  `linear-gradient(to right, ${coverStops([...SIDE_COVER, ...mirror(SIDE_COVER.slice(0, -1))])})`,
  `linear-gradient(to bottom, ${coverStops(BOTTOM_COVER)})`,
].join(", ");

const EDGE_MASK: CSSProperties = {
  maskComposite: "intersect",
  maskImage: EDGE_FADE,
  maskRepeat: "no-repeat",
  WebkitMaskComposite: "source-in",
  WebkitMaskImage: EDGE_FADE,
  WebkitMaskRepeat: "no-repeat",
};

const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

const TALL_FADE_FROM = 46;

const FALL_REACH = 70;

const FALL_SPAN = 100 - TALL_FADE_FROM + FALL_REACH;

const FALL_EDGE = (100 - TALL_FADE_FROM) / FALL_SPAN;

const FALL_STOPS = 32;

const fall = (t: number) => (1 - t) ** 4 * (1 + 4 * t);

const pictureAt = (t: number) =>
  t >= FALL_EDGE ? 0 : 1 - smootherstep(t / FALL_EDGE);

const footAt = (t: number) => {
  const picture = pictureAt(t);
  if (picture > 0.999) return 0;
  return Math.min(1, Math.max(0, (fall(t) - picture) / (1 - picture)));
};

const TALL_FADE = Array.from({ length: FALL_STOPS + 1 }, (_, index) => {
  const t = (index / FALL_STOPS) * FALL_EDGE;
  const at = TALL_FADE_FROM + (100 - TALL_FADE_FROM) * (t / FALL_EDGE);
  return `rgb(0 0 0 / ${pictureAt(t).toFixed(3)}) ${at.toFixed(2)}%`;
}).join(", ");

const TALL_FADE_IMAGE = `linear-gradient(to bottom, #000 0%, ${TALL_FADE})`;

const TALL_MASK: CSSProperties = {
  maskImage: TALL_FADE_IMAGE,
  maskRepeat: "no-repeat",
  WebkitMaskImage: TALL_FADE_IMAGE,
  WebkitMaskRepeat: "no-repeat",
};

const SIZES: Record<BackdropSize, { className: string; mask: CSSProperties }> =
  {
    default: { className: FRAME, mask: EDGE_MASK },
    fill: {
      className: cn(
        FRAME,
        "absolute inset-0 h-full w-full translate-x-0 sm:h-full sm:w-full sm:translate-x-0 lg:h-full lg:w-full lg:translate-x-0 xl:h-full xl:w-full xl:translate-x-0",
      ),
      mask: EDGE_MASK,
    },
    short: { className: cn(FRAME, "h-64 sm:h-72 lg:h-96"), mask: EDGE_MASK },
    tall: {
      className: cn(
        FRAME,
        "left-1/2 h-[max(30rem,calc(100svh-4rem))] w-screen -translate-x-1/2 sm:h-[max(34rem,calc(100svh-4rem))] sm:w-screen sm:-translate-x-1/2 lg:h-[max(36rem,calc(100svh-4rem))] lg:w-screen lg:-translate-x-1/2 xl:h-[max(40rem,calc(100svh-4rem))] xl:w-screen xl:-translate-x-1/2",
      ),
      mask: TALL_MASK,
    },
  };

const DEFOCUS_FROM = 160;

const DEFOCUS_TO = 780;

const DEFOCUS = bezier(0.37, 0, 0.63, 1);

const defocusAt = (y: number) =>
  DEFOCUS(clamp((y - DEFOCUS_FROM) / (DEFOCUS_TO - DEFOCUS_FROM), 0, 1));

const CUT = 1.309;

const HALATION = 0.35;

const POSITION = "center 20%";

const TALL_FOOT = [0.4, 0.6] as const;

const TALL_SCRIM = [0.7, 0.24] as const;

/* A premiere sets its titles over the picture, so they get more shade. */
const PREMIERE_SCRIM = [0.7, 0.46] as const;

export function BackdropProjection({
  className,
  cut = CUT,
  mask,
  onCut,
  onReady,
  portrait = null,
  premiere = false,
  size = "default",
  src,
  still = null,
  upcoming = null,
  wipe = false,
}: {
  className?: string;
  cut?: number;
  mask?: CSSProperties;
  onCut?: (src: string) => void;
  onReady?: () => void;
  portrait?: string | null;
  premiere?: boolean;
  size?: BackdropSize;
  src: string;
  still?: string | null;
  upcoming?: string | null;
  wipe?: boolean;
}) {
  const tall = size === "tall";
  return (
    <Projection
      className={cn(SIZES[size].className, className)}
      cut={cut}
      defocusAt={defocusAt}
      foot={tall ? TALL_FOOT : undefined}
      halation={HALATION}
      mask={mask ?? SIZES[size].mask}
      onCut={onCut}
      onReady={onReady}
      portrait={portrait}
      position={POSITION}
      premiere={premiere}
      reel={still}
      scrim={tall ? (premiere ? PREMIERE_SCRIM : TALL_SCRIM) : undefined}
      src={src}
      upcoming={upcoming}
      wipe={wipe}
    />
  );
}

/** How long a premiere holds the page for its picture. */
const HOLD_MS = 900;

export function Backdrop({
  children,
  held = false,
  portrait = null,
  premiere = false,
  size = "default",
  src,
  still = null,
}: {
  children?: ReactNode;
  held?: boolean;
  portrait?: string | null;
  /** The picture opens the page: it comes up slowly and the titles wait. */
  premiere?: boolean;
  size?: Exclude<BackdropSize, "fill">;
  src: string;
  still?: string | null;
}) {
  const [ready, setReady] = useState(false);
  const [waited, setWaited] = useState(false);
  const down = !ready && (held || (premiere && !waited));

  useEffect(() => {
    if (!premiere) return;
    const limit = setTimeout(() => setWaited(true), HOLD_MS);
    return () => clearTimeout(limit);
  }, [premiere]);

  return (
    <div
      className="relative"
      data-curtain={down ? "" : undefined}
      data-ready={ready ? "" : undefined}
    >
      <div data-part="backdrop">
        <div className="relative">
          {size === "tall" && ready ? (
            <Spill portrait={portrait} src={still ?? src} />
          ) : null}
          <BackdropProjection
            onReady={() => setReady(true)}
            portrait={portrait}
            premiere={premiere}
            size={size}
            src={src}
            still={still}
          />
        </div>
      </div>
      {children}
    </div>
  );
}

export function BackdropSkeleton({
  size = "default",
}: {
  size?: Exclude<BackdropSize, "fill">;
}) {
  return (
    <div aria-hidden="true" className="relative">
      <div className={SIZES[size].className}>
        <div
          className={cn(SKELETON.block, "absolute inset-0")}
          style={SIZES[size].mask}
        />
      </div>
    </div>
  );
}

const SPILL_BANDS = 12;

const SPILL_FOOT = 0.25;

const SPILL_DRAIN = 0.94;

const READ_W = 96;

const READ_H = 16;

const SPILL_FALL = Array.from({ length: FALL_STOPS + 1 }, (_, index) => {
  const t = index / FALL_STOPS;
  return `rgb(0 0 0 / ${footAt(t).toFixed(3)}) ${(t * 100).toFixed(2)}%`;
}).join(", ");

const SPILL_MASK = `linear-gradient(to bottom, ${SPILL_FALL})`;

const across = (colours: string[]) =>
  `linear-gradient(to right, ${colours
    .map(
      (colour, band) =>
        `${colour} ${(((band + 0.5) / colours.length) * 100).toFixed(1)}%`,
    )
    .join(", ")})`;

function tone(colour: Rgb) {
  const [lightness, a, b] = oklab(colour);
  return {
    chroma: Math.hypot(a, b),
    hue: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360,
    lightness,
  };
}

const spillLit = (foot: Rgb[]) =>
  across(
    foot.map((colour) => {
      const { chroma, hue, lightness } = tone(colour);
      return `oklch(${lightness.toFixed(3)} ${chroma.toFixed(3)} ${hue.toFixed(1)})`;
    }),
  );

const spillDrained = (foot: Rgb[]) =>
  across(
    foot.map(
      (colour) =>
        `oklch(from var(--color-surface) ${tone(colour).lightness.toFixed(3)} c h)`,
    ),
  );

async function readFoot(src: string): Promise<Rgb[] | null> {
  const picture = new Image();
  picture.crossOrigin = "anonymous";
  picture.decoding = "async";
  picture.src = readable(src);
  try {
    await picture.decode();
  } catch {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = READ_W;
  canvas.height = READ_H;
  const paint = canvas.getContext("2d", { willReadFrequently: true });
  if (!paint) return null;
  paint.imageSmoothingQuality = "high";
  const { naturalHeight: height, naturalWidth: width } = picture;
  const top = height * (1 - SPILL_FOOT);
  paint.drawImage(picture, 0, top, width, height - top, 0, 0, READ_W, READ_H);
  let data: Uint8ClampedArray;
  try {
    data = paint.getImageData(0, 0, READ_W, READ_H).data;
  } catch {
    return null;
  }
  const gain = exposureGain(pictureKey(picture) ?? EXPOSURE_KEY);
  const span = READ_W / SPILL_BANDS;
  return Array.from({ length: SPILL_BANDS }, (_, band) => {
    const sum = [0, 0, 0];
    let count = 0;
    for (let y = 0; y < READ_H; y++) {
      for (let x = Math.floor(band * span); x < (band + 1) * span; x++) {
        const at = (y * READ_W + x) * 4;
        sum[0] += data[at] ?? 0;
        sum[1] += data[at + 1] ?? 0;
        sum[2] += data[at + 2] ?? 0;
        count++;
      }
    }
    const scale = gain / count / 255;
    return [sum[0] * scale, sum[1] * scale, sum[2] * scale];
  });
}

function Spill({ portrait, src }: { portrait: string | null; src: string }) {
  const reduced = Boolean(useReducedMotion());
  const scrollY = useScrollY();
  const [foot, setFoot] = useState<Rgb[] | null>(null);
  const drained = useTransform(scrollY, (y) =>
    reduced ? 0 : defocusAt(y) * SPILL_DRAIN,
  );
  const lit = useTransform(drained, (amount) => 1 - amount);

  useEffect(() => {
    const film =
      portrait && matchMedia(PORTRAIT_MEDIA).matches ? portrait : src;
    let active = true;
    void readFoot(film).then((colours) => {
      if (active) setFoot(colours);
    });
    return () => {
      active = false;
    };
  }, [portrait, src]);

  if (!foot) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 w-screen -translate-x-1/2"
      data-slot="spill"
      style={{
        height: `${FALL_SPAN}%`,
        maskImage: SPILL_MASK,
        top: `${TALL_FADE_FROM}%`,
        WebkitMaskImage: SPILL_MASK,
      }}
    >
      <motion.div
        className="absolute inset-0"
        style={{ backgroundImage: spillLit(foot), opacity: lit }}
      />
      <motion.div
        className="absolute inset-0"
        style={{ backgroundImage: spillDrained(foot), opacity: drained }}
      />
    </div>
  );
}

const PRELOAD_PATTERN = /^\/(movie|person)\/([1-9]\d{0,9})$/;

const PRELOAD_LIMIT = 6;

const preloaded = new Map<string, HTMLImageElement>();

function preload(src: string) {
  if (preloaded.has(src)) return;
  const image = new window.Image();
  image.crossOrigin = "anonymous";
  image.decoding = "async";
  image.src = readable(src);
  void image.decode().catch(() => {});
  preloaded.set(src, image);
  while (preloaded.size > PRELOAD_LIMIT) {
    preloaded.delete(preloaded.keys().next().value as string);
  }
}

async function backdropPathOf(
  kind: BackdropKind,
  id: number,
): Promise<string | null> {
  const chosen = backdropEntries.get()[backdropKey(kind, id)]?.backdrop;
  if (chosen) return chosen;
  if (kind === "movie") return null;
  const response = await fetch(`/api/backdrop?kind=${kind}&id=${id}`, {
    signal: withTimeout(),
  });
  if (!response.ok) return null;
  const { path } = (await response.json()) as { path: unknown };
  return typeof path === "string" ? path : null;
}

async function preloadFor(pagePath: string) {
  const match = PRELOAD_PATTERN.exec(pagePath);
  if (!match) return;
  const path = await backdropPathOf(match[1] as BackdropKind, Number(match[2]));
  const src = path ? tmdbImageUrl("backdrop", path, "original") : null;
  if (src) preload(src);
}

export function BackdropPreloader(): null {
  useNavigationIntent((path) => {
    preloadFor(path).catch((error) => report("BackdropPreloader", error));
  });
  return null;
}

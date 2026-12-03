import type { CSSProperties } from "react";
import { oklab, type Rgb } from "@/design/foundations/colour";
import { cn } from "@/design/recipe";
import { SKELETON } from "./skeleton";

const SIDE_COVER: readonly [number, number][] = [
  [0, 100],
  [2, 97],
  [5, 90],
  [8, 79],
  [12, 64],
  [16, 47],
  [20, 30],
  [24, 15],
  [27, 4],
  [30, 0],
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

function fade(at: (cover: number) => string): string[] {
  const stops = (list: readonly (readonly [number, number])[]) =>
    list.map(([position, cover]) => `${at(cover)} ${position}%`).join(", ");
  return [
    `linear-gradient(to right, ${stops([...SIDE_COVER, ...mirror(SIDE_COVER.slice(0, -1))])})`,
    `linear-gradient(to bottom, ${stops(BOTTOM_COVER)})`,
  ];
}

const MASK = fade((cover) => `rgb(0 0 0 / ${(100 - cover) / 100})`).join(", ");

export const BACKDROP_HERO_MASK = {
  maskComposite: "intersect",
  maskImage: MASK,
  maskRepeat: "no-repeat",
  WebkitMaskComposite: "source-in",
  WebkitMaskImage: MASK,
  WebkitMaskRepeat: "no-repeat",
} as const;

const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

const TALL_FADE_FROM = 46;

const FALL_REACH = 70;

const FALL_SPAN = 100 - TALL_FADE_FROM + FALL_REACH;

const FALL_EDGE = (100 - TALL_FADE_FROM) / FALL_SPAN;

const FALL = (t: number) => (1 - t) ** 4 * (1 + 4 * t);

const pictureAt = (t: number) =>
  t >= FALL_EDGE ? 0 : 1 - smootherstep(t / FALL_EDGE);

const footAt = (t: number) => {
  const picture = pictureAt(t);
  if (picture > 0.999) return 0;
  return Math.min(1, Math.max(0, (FALL(t) - picture) / (1 - picture)));
};

const FALL_STOPS = 32;

const TALL_FADE = Array.from({ length: FALL_STOPS + 1 }, (_, index) => {
  const t = (index / FALL_STOPS) * FALL_EDGE;
  const at = TALL_FADE_FROM + (100 - TALL_FADE_FROM) * (t / FALL_EDGE);
  return `rgb(0 0 0 / ${pictureAt(t).toFixed(3)}) ${at.toFixed(2)}%`;
}).join(", ");

const TALL_MASK = `linear-gradient(to bottom, #000 0%, ${TALL_FADE})`;

export const BACKDROP_HERO_TALL_MASK = {
  maskImage: TALL_MASK,
  maskRepeat: "no-repeat",
  WebkitMaskImage: TALL_MASK,
  WebkitMaskRepeat: "no-repeat",
} as const;

export const SPILL_BANDS = 12;

export const SPILL_BOX = {
  height: `${FALL_SPAN}%`,
  top: `${TALL_FADE_FROM}%`,
} as const;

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

export const spillLit = (foot: Rgb[]) =>
  across(
    foot.map((colour) => {
      const { chroma, hue, lightness } = tone(colour);
      return `oklch(${lightness.toFixed(3)} ${chroma.toFixed(3)} ${hue.toFixed(1)})`;
    }),
  );

export const spillDrained = (foot: Rgb[]) =>
  across(
    foot.map(
      (colour) =>
        `oklch(from var(--page) ${tone(colour).lightness.toFixed(3)} c h)`,
    ),
  );

const SPILL_FALL = Array.from({ length: FALL_STOPS + 1 }, (_, index) => {
  const t = index / FALL_STOPS;
  return `rgb(0 0 0 / ${footAt(t).toFixed(3)}) ${(t * 100).toFixed(2)}%`;
}).join(", ");

export const SPILL_MASK = `linear-gradient(to bottom, ${SPILL_FALL})`;

export const PORTRAIT_MEDIA = "(width < 40rem)";

export const BACKDROP_HERO =
  "relative isolate h-80 w-[calc(100%+2rem)] -translate-x-4 overflow-hidden sm:h-96 sm:w-[calc(100%+3rem)] sm:-translate-x-6 lg:h-[clamp(36rem,52vw,44rem)] lg:w-[calc(100%+16rem)] lg:-translate-x-32 xl:h-[clamp(40rem,56vw,48rem)] xl:w-[calc(100%+24rem)] xl:-translate-x-48";

export const BACKDROP_FILL =
  "absolute inset-0 h-full w-full translate-x-0 sm:h-full sm:w-full sm:translate-x-0 lg:h-full lg:w-full lg:translate-x-0 xl:h-full xl:w-full xl:translate-x-0";

export function BackdropHeroSkeleton({
  className,
  mask = BACKDROP_HERO_MASK,
}: {
  className?: string;
  mask?: CSSProperties;
}) {
  return (
    <div aria-hidden="true" className={cn(BACKDROP_HERO, className)}>
      <div className={cn(SKELETON.block, "absolute inset-0")} style={mask} />
    </div>
  );
}

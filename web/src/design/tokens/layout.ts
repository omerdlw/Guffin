export const PAGE_PITCH = {
  gutter: [0, 7, 12],
  rhythm: [16, 19, 24],
  overlap: [36, 43, 48, 50],
  clear: [36],
} as const;

const RHYTHM_GAP = "gap-10 sm:gap-12 lg:gap-16";
const RHYTHM_GAP_Y = "gap-y-10 sm:gap-y-12 lg:gap-y-16";
const STACK_CLASS = `flex w-full flex-col ${RHYTHM_GAP}`;

export const PAGE_CLASS = "min-h-screen pb-32";
const CONTAINER_FRAME =
  "relative z-10 mx-auto flex w-full flex-col px-4 [overflow-anchor:none] sm:px-6 lg:px-8";
export const CONTAINER_CLASS = `${CONTAINER_FRAME} max-w-6xl`;
export const FILM_CONTAINER_CLASS = `${CONTAINER_FRAME} max-w-5xl`;

const OVERLAP = "-mt-32 sm:-mt-48 lg:-mt-64 xl:-mt-72";

const TALL_OVERLAP =
  "-mt-[max(30rem,calc(100svh-4rem))] sm:-mt-[max(34rem,calc(100svh-4rem))] lg:-mt-[max(36rem,calc(100svh-4rem))] xl:-mt-[max(40rem,calc(100svh-4rem))]";

const SHORT_OVERLAP = "-mt-48 lg:-mt-64";

type HeroSize = "default" | "short" | "tall";

const overlapClass = (hasBackdrop: boolean, size: HeroSize) =>
  hasBackdrop
    ? size === "tall"
      ? TALL_OVERLAP
      : size === "short"
        ? SHORT_OVERLAP
        : OVERLAP
    : "pt-6 sm:pt-8 lg:pt-10";

export const COLUMNS_CLASS = `grid w-full grid-cols-1 items-start ${RHYTHM_GAP_Y}`;

export const pageBodyClass = (
  hasBackdrop: boolean,
  tall: boolean | "short" = false,
) =>
  `relative flex w-full flex-col ${RHYTHM_GAP} ${overlapClass(
    hasBackdrop,
    tall === "short" ? "short" : tall ? "tall" : "default",
  )}`;

export const HEADER_CLASS = "relative flex w-full min-w-0 flex-col";
export const HERO_HEADER_CLASS =
  "relative flex w-full min-w-0 flex-col items-center text-center";
export const MAIN_COLUMN_CLASS = `${STACK_CLASS} min-w-0`;
export const VIEW_CLASS = STACK_CLASS;

const HEADLINE_SIZES = [
  "type-display-lg sm:type-display-xl lg:type-display-2xl",
  "type-display-md sm:type-display-lg lg:type-display-xl",
  "type-display-sm sm:type-display-md lg:type-display-lg",
  "type-display-xs sm:type-display-sm lg:type-display-md",
] as const;
const HEADLINE_FACE = "font-zuume leading-none font-bold uppercase";

export const HEADLINE_BOX =
  "relative top-[calc(-0.14em-round(-0.14em,1px))] mt-[round(-0.14em,1px)] mb-[round(-0.16em,1px)] max-w-full";
export const HEADLINE_TYPE = `${HEADLINE_FACE} ${HEADLINE_SIZES[0]}`;

export function headlineClass(
  text: string,
  limits: readonly [number, number, number],
): string {
  const length = text.trim().length;
  const step = limits.findIndex((limit) => length <= limit);
  const size = HEADLINE_SIZES[step === -1 ? HEADLINE_SIZES.length - 1 : step];
  return `${HEADLINE_BOX} ${HEADLINE_FACE} ${size} text-balance wrap-anywhere`;
}

export const MARQUEE_SIZE =
  "text-[clamp(96px,calc((100vw-2rem)/4.236),192px)] leading-none sm:text-[clamp(96px,calc((100vw-3rem)/4.236),192px)] lg:text-[192px]";

export function marqueeClass(
  text: string,
  limits: readonly [number, number, number],
): string {
  if (text.trim().length > limits[0]) {
    return headlineClass(text, [limits[1], limits[2], Infinity]);
  }
  return `${HEADLINE_BOX} ${HEADLINE_FACE} ${MARQUEE_SIZE} text-balance wrap-anywhere`;
}

const PERSON_NAME_LIMITS = [26, 37] as const;

export function personNameClass(name: string): string {
  const length = name.trim().length;
  const step = PERSON_NAME_LIMITS.findIndex((limit) => length <= limit);
  const size =
    HEADLINE_SIZES[step === -1 ? PERSON_NAME_LIMITS.length + 1 : step + 1];
  return `${HEADLINE_BOX} ${HEADLINE_FACE} ${size} text-balance wrap-anywhere`;
}
const PROSE_BOX = "max-w-article";
const PROSE_TYPE = "text-left font-serif type-prose";
export const PROSE_CLASS = `${PROSE_BOX} ${PROSE_TYPE} text-pretty`;

import { fib, PHI, snap } from "./harmony";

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

export const BACKDROP_HERO_SHORT = "h-64 sm:h-72 lg:h-96";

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

export const BACKDROP_HERO_TALL =
  "left-1/2 h-[max(30rem,calc(100svh-4rem))] w-screen -translate-x-1/2 sm:h-[max(34rem,calc(100svh-4rem))] sm:w-screen sm:-translate-x-1/2 lg:h-[max(36rem,calc(100svh-4rem))] lg:w-screen lg:-translate-x-1/2 xl:h-[max(40rem,calc(100svh-4rem))] xl:w-screen xl:-translate-x-1/2";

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

export const DEAL = {
  poster: { min: fib(12), least: 3 },
  still: { min: fib(13), least: 1 },
} as const;

export type Deal = keyof typeof DEAL;

export const dealGap = (width: number) => snap(width / PHI ** 8, 4);

export function dealCount(kind: Deal, width: number) {
  const { min, least } = DEAL[kind];
  const gap = dealGap(width);
  return Math.max(least, Math.floor((width + gap) / (min + gap)));
}

export function dealCard(kind: Deal, width: number) {
  const n = dealCount(kind, width);
  return (width - (n - 1) * dealGap(width)) / n;
}

function dealSteps(kind: Deal, upTo = 1152) {
  const steps: [from: number, n: number, gap: number][] = [];
  for (let width = 0; width <= upTo; width++) {
    const step = [width, dealCount(kind, width), dealGap(width)] as const;
    const last = steps.at(-1);
    if (!last || last[1] !== step[1] || last[2] !== step[2])
      steps.push([...step]);
  }
  return steps;
}

export function dealCss() {
  const lines = [
    ".deal-poster, .deal-still { container: deal / inline-size; }",
    ".deal-row { gap: var(--deal-gap); }",
    ".deal-item { flex: none; width: calc((100cqw - (var(--deal-n) - 1) * var(--deal-gap)) / var(--deal-n)); }",
  ];
  for (const kind of Object.keys(DEAL) as Deal[])
    for (const [from, n, gap] of dealSteps(kind)) {
      const rule = `.deal-${kind} > * { --deal-n: ${n}; --deal-gap: ${gap}px; }`;
      lines.push(
        from === 0 ? rule : `@container deal (width >= ${from}px) { ${rule} }`,
      );
    }
  return lines.join("\n");
}

export const DEAL_ITEM = "deal-item";

export const POSTER_FRAME = "h-[round(150cqw,1px)]";

export const HOME = {
  reel: "min-h-[max(34rem,calc(100svh-11rem))] sm:min-h-[max(38rem,calc(100svh-12rem))]",
  reelGrid: "lg:grid-cols-[minmax(0,1.618fr)_minmax(0,1fr)]",
  reelCopy: "max-w-xl",
  reelLogo: "max-h-28 max-w-[min(100%,32rem)] sm:max-h-40 lg:max-h-44",
  reelLogoMono: "h-28 sm:h-40 lg:h-44",
  reelFacts:
    "flex flex-wrap items-center gap-x-2.5 gap-y-1.5 type-body font-medium text-ink-body tabular-nums sm:type-copy",
  reelTitle:
    "line-clamp-2 type-display-xs font-semibold text-balance wrap-anywhere text-ink sm:type-display-sm lg:type-display-md",
  reelLogline:
    "mt-fib-4 line-clamp-3 min-h-[3lh] max-w-synopsis font-sans type-title text-pretty text-ink-body sm:line-clamp-2 sm:min-h-[2lh]",
  reelPicks:
    "scrollbar-none -mx-4 flex gap-5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 lg:flex-col lg:gap-3 lg:overflow-visible",
  reelPick:
    "group flex w-64 cursor-pointer items-center gap-3 text-left opacity-55 hover:opacity-80 data-active:opacity-100 lg:w-full",
  reelLogoGhost: "w-[calc(100%/1.618)]",
  chapters: "mt-16 flex w-full flex-col gap-28 sm:mt-24 sm:gap-40",
  manifesto: "lg:grid-cols-[minmax(0,1.618fr)_minmax(0,1fr)]",
  wall: "h-96 sm:h-120 lg:h-144",
  diaryRow:
    "grid-cols-[2.75rem_2.5rem_minmax(0,1fr)] sm:grid-cols-[3.25rem_3rem_minmax(0,1fr)]",
  canonGrid: "lg:grid-cols-2",
  rankRow: "grid-cols-[1.75rem_2.5rem_minmax(0,1fr)_auto]",
  fanPoster: "w-18 sm:w-26 lg:w-32",
  fanTilt: [
    "-rotate-6 translate-y-6",
    "-rotate-3 translate-y-1.5",
    "",
    "rotate-3 translate-y-1.5",
    "rotate-6 translate-y-6",
  ],
  watchActionsGhost: "w-72",
} as const;

export const REVIEW_POSTER = "w-14 sm:w-18";

export const DETAIL = {
  awardsListInset: "@2xl:pl-[calc(13rem+(--spacing(13)))]",
  galleryWall: "max-w-[100rem]",
  galleryModal: "w-[min(92vw,64rem)]",
  imageModal: "max-h-[85vh] max-w-[92vw]",
  peopleModal: "w-[min(40rem,calc(100vw-2rem))]",
  personPhoto: "h-19 w-14",
  personRow: "h-21",
  logo: "max-h-32 w-auto max-w-[min(calc(100vw/1.236),var(--container-article))] object-contain lg:max-h-40",
  logoMono: "h-20 brightness-0 invert lg:h-24",
  logoLit: "brightness-0 invert",
} as const;

export const TILE_GRID = "grid grid-cols-12 gap-3";

const TILE_SPAN = {
  base: { 1: "col-span-12", 2: "col-span-6" },
  sm: { 1: "sm:col-span-12", 2: "sm:col-span-6", 3: "sm:col-span-4" },
  xl: {
    1: "xl:col-span-12",
    2: "xl:col-span-6",
    3: "xl:col-span-4",
    4: "xl:col-span-3",
  },
} as const;

function tileSpan<N extends number>(
  spans: Record<N, string>,
  columns: N,
  index: number,
  count: number,
): string {
  const short = count % columns;
  const inShortRow = short > 0 && index >= count - short;
  return spans[(inShortRow ? short : columns) as N];
}

export function tileGridItem(index: number, count: number): string {
  return [
    tileSpan(TILE_SPAN.base, 2, index, count),
    tileSpan(TILE_SPAN.sm, 3, index, count),
    tileSpan(TILE_SPAN.xl, 4, index, count),
  ].join(" ");
}

export const MOVIE_HERO = {
  head: "flex min-h-[calc(100svh-10rem)] w-full flex-col items-center justify-end gap-fib-5 pt-24",
  facts:
    "flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 type-body font-semibold text-ink-muted tabular-nums sm:gap-x-2.5 sm:type-copy",
  fact: "flex items-center gap-2 before:size-hair before:rounded-full before:bg-ink-faint first:before:hidden sm:gap-2.5",
  genres: "max-sm:basis-full max-sm:justify-center max-sm:before:hidden",
  plate:
    "inline-flex h-6 min-w-6 items-center justify-center rounded-mark px-1.5 pt-px font-rating type-meta leading-none text-ink-body uppercase ring-1 ring-ink-faint ring-inset",
  scores:
    "my-fib-2 flex flex-wrap items-stretch justify-center gap-y-fib-4 empty:hidden lg:flex-nowrap",
  score:
    "relative flex min-w-20 basis-1/4 flex-col items-center gap-1 px-1 text-center lg:basis-auto lg:px-7 lg:before:absolute lg:before:inset-y-2 lg:before:left-0 lg:before:w-px lg:before:bg-line lg:first:before:hidden",
  scoreValue:
    "flex items-center gap-1 type-title font-medium text-ink-lead tabular-nums",
  scoreLabel: "type-micro font-medium tracking-label text-ink-faint uppercase",
  scoreSource: "flex h-7 items-center text-ink-faint",
  scoreMarkGuffin: "size-6 text-ink",
  scoreMarkCertified: "h-7 w-auto",
  scoreMarkRound: "h-6 w-auto",
  scoreMarkBadge: "h-5 w-auto",
  scoreMarkDots: "h-3.5 w-auto",
  scoreMarkWord: "h-3 w-auto",
  actions:
    "flex flex-wrap-reverse items-center justify-center gap-3 max-sm:gap-2",
  actionGroup: "flex items-center justify-center gap-3 max-sm:gap-2",
  proof: "flex w-full max-w-sm justify-center empty:hidden",
  proofLine:
    "group relative flex h-control-sm max-w-full min-w-0 cursor-pointer items-center rounded-full pr-3 pl-1 type-meta font-medium text-ink-muted hover:text-ink",
  proofGlass:
    "liquid liquid-clear liquid-flat pointer-events-none absolute inset-0 rounded-full opacity-0 group-hover:opacity-100 [--liquid-tint:var(--liquid-tint-vivid)] [--rim-fill:var(--rim-chosen-fill)] [--rim-key:var(--rim-chosen-key)] [--rim-shade:var(--rim-chosen-shade)]",
  proofBody: "relative flex min-w-0 items-center gap-2",
  proofArrow: "shrink-0 text-ink-muted group-hover:text-ink",
  credits:
    "mt-fib-6 mb-fib-4 grid w-full max-w-article grid-cols-2 gap-x-fib-5 gap-y-fib-5 border-y border-rule py-fib-6 type-base sm:grid-cols-3 sm:type-prose",
  credit: "flex min-w-0 flex-col items-center gap-fib-2",
  creditLabel: "type-label font-medium tracking-label text-ink-faint uppercase",
  creditValue:
    "flex flex-col items-center gap-fib-1 type-copy font-medium text-balance text-ink tabular-nums",
  tagline:
    "mt-fib-6 font-serif type-title text-balance text-ink italic [text-box:trim-start_cap_alphabetic] sm:type-heading",
  synopsisEnd: "[text-box:trim-end_cap_alphabetic]",
  story: "mt-fib-6 [text-box:trim-both_cap_alphabetic]",
  synopsis:
    "mt-fib-3 max-w-article text-justify type-base text-pretty hyphens-auto text-ink-body [text-align-last:center] sm:type-prose",
} as const;

export const PERSON_HERO = {
  head: MOVIE_HERO.head,
  portrait: "@container w-36 lg:w-58",
  portraitFrame: "h-[round(100cqw,1px)] rounded-full",
  name: "text-center text-ink",
  facts: MOVIE_HERO.facts,
  fact: MOVIE_HERO.fact,
  stats: "flex items-stretch justify-center divide-x divide-line",
  stat: "flex min-w-20 flex-col items-center gap-1 px-5 sm:px-7",
  statValue: MOVIE_HERO.scoreValue,
  statLabel: MOVIE_HERO.scoreLabel,
  links: "flex flex-wrap items-center justify-center gap-1",
  strip: "w-full border-t border-rule pt-fib-6",
  bio: "w-full font-sans type-base text-pretty text-ink-body",
  roles: "grid grid-cols-2 gap-x-fib-4 gap-y-fib-6 lg:grid-cols-4 lg:pb-fib-7",
  roleDrop: "mt-fib-7",
} as const;

export const PROFILE_HERO = {
  head: "flex w-full flex-col items-center gap-fib-4",
  bare: "pt-fib-7",
  avatar: "@container w-24 lg:w-36",
  avatarFrame: `${PERSON_HERO.portraitFrame} rim relative overflow-hidden bg-fill shadow-(--liquid-shadow)`,
  name: PERSON_HERO.name,
  stats:
    "flex flex-wrap items-stretch justify-center gap-y-fib-4 sm:flex-nowrap sm:divide-x sm:divide-line",
  statCell: "basis-1/3 sm:basis-auto",
  stat: "group flex w-full cursor-pointer flex-col items-center gap-1 px-1 sm:min-w-20 sm:px-5 lg:px-7",
  statValue: PERSON_HERO.statValue,
  statLabel: `${PERSON_HERO.statLabel} group-hover:text-ink-muted`,
  bio: "w-full max-w-lg",
  favorites: "grid grid-cols-5 gap-fib-2 sm:gap-fib-3",
} as const;

export const PROFILE_SHELF =
  "grid grid-cols-3 gap-fib-2 sm:grid-cols-4 sm:gap-fib-3 lg:grid-cols-6";

export const PROFILE_SHELF_SIZES =
  "(min-width: 1024px) 160px, (min-width: 640px) 24vw, 32vw";

export const STUDIO = {
  grid: "grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))]",
  tileLogo: "max-h-12 w-auto object-contain",
  tileLogoBox: "max-w-[70%] justify-center",
  logoPlate: "invert mix-blend-screen",
} as const;

export const COMPANY_HERO = {
  head: MOVIE_HERO.head,
  logo: DETAIL.logo,
  logoBox: "justify-center",
  name: "text-center type-title font-medium text-balance text-ink",
  facts: MOVIE_HERO.facts,
  fact: MOVIE_HERO.fact,
  parent: "font-medium text-ink-body",
  stats: PERSON_HERO.stats,
  stat: PERSON_HERO.stat,
  statValue: PERSON_HERO.statValue,
  statLabel: PERSON_HERO.statLabel,
  intro:
    "mx-auto max-w-article text-center type-base text-pretty text-ink-body sm:type-prose",
  grid: `grid gap-fib-3 ${STUDIO.grid}`,
} as const;

export const SPOTLIGHT = {
  wall: "pb-36",
  grid: "grid-cols-[repeat(auto-fill,minmax(7rem,1fr))]",
} as const;

export const FOLLOW_BUTTON = "min-w-22";
export const FOLLOW_BUTTON_GHOST = "w-22";

export const BACK_ICON_GHOST = "size-fib-3";

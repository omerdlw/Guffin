export const POSTER_FRAME = "h-[round(150cqw,1px)]";

export const REVIEW_POSTER = "w-14 sm:w-18";

export const DETAIL = {
  awardsListInset: "@2xl:pl-[calc(13rem+(--spacing(13)))]",
  galleryWall: "max-w-[100rem]",
  galleryModal: "w-[min(92vw,64rem)]",
  imageModal: "max-h-[85vh] max-w-[92vw]",
  peopleModal: "w-[min(40rem,calc(100vw-2rem))]",
  personPhoto: "h-19 w-14",
  personRow: "h-21",
  logo: "max-h-32 w-auto max-w-[min(calc(100vw/1.236),var(--container-measure))] object-contain lg:max-h-40",
  logoMono: "brightness-0 invert",
  // every title logo covers the same area, whatever its shape
  logoArea:
    "h-auto max-h-40 w-[min(calc(100vw-4rem),calc(var(--logo-span)*10rem))] object-contain sm:w-[min(40rem,calc(var(--logo-span)*13rem))] lg:max-h-56 lg:w-[min(42rem,calc(var(--logo-span)*18rem))]",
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

const HERO_HEAD =
  "flex min-h-[calc(100svh-10rem)] w-full flex-col items-center justify-end gap-8 pt-24";

export const MOVIE_HERO = {
  // the first screen ends just over the dock. Three groups: the titles; the
  // facts with the ratings; the buttons with the friends. Within a group the
  // lines sit close, between groups there is air.
  head: "flex min-h-[calc(100svh-9rem)] w-full flex-col items-center justify-end gap-5 pt-24",
  marquee: "mb-4 flex flex-col items-center gap-5 sm:gap-6",
  masthead: "flex flex-col items-center gap-5 sm:gap-6",
  kicker:
    "text-caption font-semibold tracking-label text-center text-content uppercase",
  facts:
    "flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 text-body font-medium text-content/80 tabular-nums sm:gap-x-2.5 sm:text-callout",
  fact: "flex items-center gap-2 before:size-0.75 before:rounded-full before:bg-content/35 first:before:hidden sm:gap-2.5",
  genres: "max-sm:basis-full max-sm:justify-center max-sm:before:hidden",
  plate:
    "inline-flex h-6 min-w-6 items-center justify-center rounded-mark px-1.5 pt-px font-rating text-footnote leading-none text-content/80 uppercase ring-1 ring-content/30 ring-inset",
  scores:
    "flex max-w-lg flex-wrap items-center justify-center gap-x-6 gap-y-3 empty:hidden sm:max-w-none",
  // what arrives late keeps its place, so the title never jumps
  scoresGhost: "h-6",
  score: "flex items-center gap-2",
  scoreFigure: "text-callout font-medium text-content tabular-nums",
  scoreValue:
    "flex items-center gap-1 text-title font-medium text-content tabular-nums",
  scoreLabel: "text-caption tracking-label text-content-tertiary uppercase",
  scoreSource: "flex h-6 items-center text-content-quaternary",
  scoreMarkGuffin: "size-5 text-content",
  scoreMarkCertified: "h-5.5 w-auto",
  scoreMarkRound: "h-4.5 w-auto",
  scoreMarkBadge: "h-4 w-auto",
  scoreMarkDots: "h-3 w-auto",
  scoreMarkWord: "h-2 w-auto",
  actions:
    "on-media mt-4 flex flex-wrap-reverse items-center justify-center gap-3 max-sm:gap-2",
  actionGroup: "flex items-center justify-center gap-3 max-sm:gap-2",
  // the order the buttons arrive in: as they are read, so on a phone, where
  // the groups stack the other way up, the log's come first
  actionTurn: {
    awards: "[--i:0] max-sm:[--i:2]",
    list: "[--i:1] max-sm:[--i:3]",
    first: "[--i:2] max-sm:[--i:0]",
    second: "[--i:3] max-sm:[--i:1]",
  },
  proof: "flex w-full max-w-sm justify-center empty:hidden",
  proofGhost: "h-control-sm",
  proofLine:
    "group relative flex h-control-sm max-w-full min-w-0 cursor-pointer items-center rounded-full pl-1 text-footnote font-medium text-content-secondary hover:text-content",
  proofGlass:
    "glass-lens [--glass-shadow:0_0_transparent] pointer-events-none absolute inset-0 rounded-full opacity-0 group-hover:opacity-100 [--glass-tint:color-mix(in_oklab,var(--color-accent)_calc(var(--ambient-presence,0)*55%),color-mix(in_srgb,var(--color-surface)_60%,transparent))] rim-chosen",
  proofBody: "relative flex min-w-0 items-center gap-2",
  proofArrow: "shrink-0 text-content-tertiary group-hover:text-content",
  credits:
    "mt-14 mb-5 grid w-full max-w-measure grid-cols-2 gap-x-8 gap-y-8 border-y border-border py-14 text-callout sm:grid-cols-3 sm:text-reading",
  credit: "flex min-w-0 flex-col items-center gap-2",
  creditLabel: "text-caption tracking-label text-content-tertiary uppercase",
  creditValue:
    "flex flex-col items-center gap-1 text-callout font-medium text-balance text-content tabular-nums",
  tagline:
    "max-w-measure font-serif text-title font-normal text-balance text-content italic sm:text-heading",
  // as far from the hero as the rule under it is from the synopsis
  synopsis:
    "mt-14 max-w-measure text-justify text-callout text-pretty hyphens-auto text-content-secondary [text-align-last:center] sm:text-reading",
} as const;

export const PERSON_HERO = {
  head: HERO_HEAD,
  portrait: "@container w-36 lg:w-58",
  portraitFrame: "h-[round(100cqw,1px)] rounded-full",
  name: "text-center text-content",
  facts: MOVIE_HERO.facts,
  fact: MOVIE_HERO.fact,
  stats: "flex items-stretch justify-center divide-x divide-border-strong",
  stat: "flex min-w-20 flex-col items-center gap-1 px-5 sm:px-7",
  statValue: MOVIE_HERO.scoreValue,
  statLabel: MOVIE_HERO.scoreLabel,
  links: "flex flex-wrap items-center justify-center gap-1",
  strip: "w-full border-t border-border pt-14",
  bio: "w-full font-sans text-callout text-pretty text-content-secondary",
  roles: "grid grid-cols-2 gap-x-5 gap-y-14 lg:grid-cols-4 lg:pb-22",
  roleDrop: "mt-22",
} as const;

export const ACCOUNT_SHELF =
  "grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-6";

export const ACCOUNT_SHELF_SIZES =
  "(min-width: 1024px) 160px, (min-width: 640px) 24vw, 32vw";

export const STUDIO = {
  grid: "grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))]",
  tileLogo: "max-h-12 w-auto object-contain",
  tileLogoBox: "max-w-[70%] justify-center",
  logoPlate: "invert mix-blend-screen",
} as const;

export const POSTER_FRAME = "h-[round(150cqw,1px)]";

export const HOME = {
  reel: "min-h-svh pb-28 sm:pb-32",
  reelGrid: "lg:grid-cols-[minmax(0,1.618fr)_minmax(0,1fr)]",
  reelCopy: "max-w-xl",
  reelLogo: "max-h-28 max-w-[min(100%,32rem)] sm:max-h-40 lg:max-h-44",
  reelLogoMono: "h-28 sm:h-40 lg:h-44",
  reelFacts:
    "flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-body font-medium text-content-tertiary tabular-nums sm:text-callout",
  reelTitle:
    "line-clamp-2 text-display-sm font-semibold text-balance wrap-anywhere text-content",
  reelLogline:
    "mt-5 line-clamp-3 min-h-[3lh] max-w-measure-narrow font-sans text-title font-normal text-pretty text-content-secondary sm:line-clamp-2 sm:min-h-[2lh]",
  reelPicks:
    "scrollbar-none -mx-4 flex gap-5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 lg:flex-col lg:gap-3 lg:overflow-visible",
  reelStrip:
    "scrollbar-none -mx-4 flex snap-x gap-6 overflow-x-auto px-4 sm:mx-0 sm:gap-8 sm:px-0",
  reelStripItem:
    "group w-44 shrink-0 snap-start sm:w-auto sm:min-w-0 sm:flex-1",
  reelPick:
    "flex min-h-11 w-full cursor-pointer items-baseline gap-3 text-left",
  reelLogoGhost: "w-[calc(100%/1.618)]",
  trailers:
    "grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1.618fr)_minmax(0,1fr)] lg:items-start",
  trailerEntry:
    "group flex min-h-11 w-full cursor-pointer items-center gap-4 text-left",
  chapters: "mt-16 flex w-full flex-col gap-24 sm:mt-24 sm:gap-32",
  chapterTitle:
    "min-w-0 text-heading font-semibold text-balance text-content sm:text-figure sm:leading-[1.1]",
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
  logo: "max-h-32 w-auto max-w-[min(calc(100vw/1.236),var(--container-measure))] object-contain lg:max-h-40",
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
  head: "flex min-h-[calc(100svh-10rem)] w-full flex-col items-center justify-end gap-8 pt-24",
  marquee: "flex flex-col items-center gap-8",
  kicker:
    "text-caption font-semibold tracking-label text-center text-content uppercase",
  facts:
    "flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 text-body font-medium text-content/80 tabular-nums sm:gap-x-2.5 sm:text-callout",
  fact: "flex items-center gap-2 before:size-0.75 before:rounded-full before:bg-content/35 first:before:hidden sm:gap-2.5",
  genres: "max-sm:basis-full max-sm:justify-center max-sm:before:hidden",
  plate:
    "inline-flex h-6 min-w-6 items-center justify-center rounded-mark px-1.5 pt-px font-rating text-footnote leading-none text-content/80 uppercase ring-1 ring-content/30 ring-inset",
  scores:
    "my-2 flex flex-wrap items-stretch justify-center gap-y-5 empty:hidden lg:flex-nowrap",
  score:
    "relative flex min-w-20 basis-1/4 flex-col items-center gap-1 px-1 text-center lg:basis-auto lg:px-7 lg:before:absolute lg:before:inset-y-2 lg:before:left-0 lg:before:w-px lg:before:bg-border-strong lg:first:before:hidden",
  scoreValue:
    "flex items-center gap-1 text-title font-medium text-content tabular-nums",
  scoreLabel: "text-caption tracking-label text-content-tertiary uppercase",
  scoreSource: "flex h-7 items-center text-content-quaternary",
  scoreMarkGuffin: "size-6 text-content",
  scoreMarkCertified: "h-7 w-auto",
  scoreMarkRound: "h-6 w-auto",
  scoreMarkBadge: "h-5 w-auto",
  scoreMarkDots: "h-3.5 w-auto",
  scoreMarkWord: "h-3 w-auto",
  actions:
    "on-media flex flex-wrap-reverse items-center justify-center gap-3 max-sm:gap-2",
  actionGroup: "flex items-center justify-center gap-3 max-sm:gap-2",
  proof: "flex w-full max-w-sm justify-center empty:hidden",
  proofLine:
    "group relative flex h-control-sm max-w-full min-w-0 cursor-pointer items-center rounded-full pr-3 pl-1 text-footnote font-medium text-content-tertiary hover:text-content",
  proofGlass:
    "glass-lens [--glass-shadow:0_0_transparent] pointer-events-none absolute inset-0 rounded-full opacity-0 group-hover:opacity-100 [--glass-tint:color-mix(in_oklab,var(--color-accent)_calc(var(--ambient-presence,0)*55%),color-mix(in_srgb,var(--color-surface)_60%,transparent))] [--glass-rim:2.2]",
  proofBody: "relative flex min-w-0 items-center gap-2",
  proofArrow: "shrink-0 text-content-tertiary group-hover:text-content",
  credits:
    "mt-14 mb-5 grid w-full max-w-measure grid-cols-2 gap-x-8 gap-y-8 border-y border-border py-14 text-callout sm:grid-cols-3 sm:text-reading",
  credit: "flex min-w-0 flex-col items-center gap-2",
  creditLabel: "text-caption tracking-label text-content-tertiary uppercase",
  creditValue:
    "flex flex-col items-center gap-1 text-callout font-medium text-balance text-content tabular-nums",
  tagline:
    "mt-14 font-serif text-title font-normal text-balance text-content italic [text-box:trim-start_cap_alphabetic] sm:text-heading",
  synopsisEnd: "[text-box:trim-end_cap_alphabetic]",
  story: "mt-14 [text-box:trim-both_cap_alphabetic]",
  synopsis:
    "mt-3 max-w-measure text-justify text-callout text-pretty hyphens-auto text-content-secondary [text-align-last:center] sm:text-reading",
} as const;

export const PERSON_HERO = {
  head: MOVIE_HERO.head,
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

export const ACCOUNT_HERO = {
  head: "flex w-full flex-col items-center gap-5",
  bare: "pt-22",
  avatar: "@container w-24 lg:w-36",
  avatarFrame: `${PERSON_HERO.portraitFrame} rim relative overflow-hidden bg-fill shadow-(--glass-shadow)`,
  name: PERSON_HERO.name,
  stats:
    "flex flex-wrap items-stretch justify-center gap-y-5 sm:flex-nowrap sm:divide-x sm:divide-border-strong",
  statCell: "basis-1/3 sm:basis-auto",
  stat: "group flex w-full cursor-pointer flex-col items-center gap-1 px-1 sm:min-w-20 sm:px-5 lg:px-7",
  statValue: PERSON_HERO.statValue,
  statLabel: `${PERSON_HERO.statLabel} group-hover:text-content-secondary`,
  bio: "w-full max-w-lg",
  favorites: "grid grid-cols-5 gap-2 sm:gap-3",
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

export const COMPANY_HERO = {
  head: MOVIE_HERO.head,
  logo: DETAIL.logo,
  logoBox: "justify-center",
  name: "text-center text-title font-medium text-balance text-content",
  facts: MOVIE_HERO.facts,
  fact: MOVIE_HERO.fact,
  parent: "font-medium text-content-secondary",
  stats: PERSON_HERO.stats,
  stat: PERSON_HERO.stat,
  statValue: PERSON_HERO.statValue,
  statLabel: PERSON_HERO.statLabel,
  intro:
    "mx-auto max-w-measure text-center text-callout text-pretty text-content-secondary sm:text-reading",
  grid: `grid gap-3 ${STUDIO.grid}`,
} as const;

export const SPOTLIGHT = {
  wall: "pb-36",
  grid: "grid-cols-[repeat(auto-fill,minmax(7rem,1fr))]",
} as const;

export const FOLLOW_BUTTON = "min-w-22";
export const FOLLOW_BUTTON_GHOST = "w-22";

export const BACK_ICON_GHOST = "size-3";

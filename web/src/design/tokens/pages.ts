export const POSTER_FRAME = "h-[round(150cqw,1px)]";

export const HOME = {
  // the hero is sized by the screen's height, so its two buttons are always
  // on the first screen, above the dock (reel.tsx clears the dock's height)
  reel: "min-h-svh pt-[clamp(4.5rem,12svh,7rem)] pb-[clamp(5.5rem,14svh,8rem)]",
  reelCopy: "max-w-xl",
  reelMark:
    "flex min-h-[clamp(6.5rem,22svh,15rem)] flex-col items-start justify-end",
  reelLogo: "max-h-[clamp(4.5rem,15svh,11rem)] max-w-[min(100%,32rem)]",
  reelLogoMono: "h-[clamp(4.5rem,15svh,11rem)]",
  reelGap: "mt-[clamp(1rem,3.5svh,2rem)]",
  reelTitleGap: "mt-[clamp(0.75rem,2svh,1.25rem)]",
  reelFacts:
    "flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-body font-medium text-content-tertiary tabular-nums sm:text-callout",
  reelTitle:
    "line-clamp-2 text-display-sm font-semibold text-balance wrap-anywhere text-content",
  reelLogline:
    "mt-[clamp(0.75rem,2svh,1.25rem)] line-clamp-3 min-h-[3lh] max-w-measure-narrow font-sans text-callout font-normal text-pretty text-content-secondary sm:line-clamp-2 sm:min-h-[2lh] sm:text-title",
  reelGrid:
    "lg:grid-cols-[minmax(0,1fr)_19rem] xl:grid-cols-[minmax(0,1fr)_21rem]",
  // the programme: what is on, beside the copy on a wide screen
  reelProgramme: "hidden min-w-0 flex-col lg:flex",
    reelPick:
    "relative flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-tile p-2 text-left hover:bg-fill data-active:bg-fill",
  reelPickTrack:
    "absolute bottom-0 left-2 block h-0.5 w-20 overflow-hidden rounded-full bg-border",
  // on a phone the programme folds into one line of segments under the copy
  reelSegments: "flex items-center gap-3 lg:hidden",
  reelSegment:
    "flex min-h-11 flex-1 cursor-pointer items-center justify-center",
  reelSegmentTrack:
    "relative block h-0.5 w-full overflow-hidden rounded-full bg-border-strong",
  reelLogoGhost: "h-[clamp(4.5rem,15svh,8rem)] w-[calc(100%/1.618)]",
  trailers:
    "grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1.618fr)_minmax(0,1fr)]",
  trailerEntry:
    "group flex min-h-11 w-full cursor-pointer items-center gap-4 text-left",
  // the programme: acts a fifth further apart than the chapters inside them,
  // its chapters counted in order (`chapterNumber`)
  chapters:
    "mt-16 flex w-full flex-col gap-24 [counter-reset:chapter] sm:mt-24 sm:gap-36",
  act: "flex w-full flex-col gap-16 empty:hidden sm:gap-24",
  railHead: "relative z-10 mb-8 flex flex-col gap-4 sm:mb-10",
  marqueeHead:
    "relative z-10 mb-10 flex flex-col items-center gap-5 text-center sm:mb-14",
  // the chapter's number, set large behind its name: lit from above and
  // fading into the page, so the name reads over its foot
  chapterNumber:
    "block bg-linear-to-b from-content/35 via-content/10 via-50% to-transparent to-90% bg-clip-text font-zuume text-display-xl leading-none text-transparent tabular-nums select-none [counter-increment:chapter] before:content-[counter(chapter,decimal-leading-zero)]",
  numberRail:
    "pointer-events-none absolute -top-14 -left-1 -z-10 flex sm:-top-20 sm:-left-2",
  numberMarquee:
    "pointer-events-none absolute inset-x-0 -top-16 -z-10 flex justify-center sm:-top-24",
  chapterTitle:
    "min-w-0 text-heading font-semibold text-balance text-content sm:text-figure sm:leading-[1.1]",
  marqueeTitle:
    "block font-zuume text-display-md text-balance text-content uppercase",
  seam: "h-px w-full max-w-md origin-center bg-border",
  chapterBlurb:
    "max-w-measure-narrow text-callout text-pretty text-content-tertiary",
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

export const ACCOUNT_HERO = {
  // a member's card: the avatar beside a column (name, line, bio, figures),
  // centred and stacked on a phone. The first screen leaves the backdrop room.
  head: "flex w-full flex-col items-center justify-end gap-6 pt-8 md:min-h-[calc(100svh-46rem)] md:flex-row md:items-end md:justify-start md:gap-10 lg:gap-14",
  bare: "min-h-0 pt-22",
  avatar: "@container w-28 shrink-0 md:w-40 lg:w-52",
  avatarFrame: `${PERSON_HERO.portraitFrame} rim relative overflow-hidden bg-fill shadow-(--glass-shadow)`,
  column:
    "flex min-w-0 flex-1 flex-col items-center gap-5 text-center md:items-start md:text-left",
  name: `${PERSON_HERO.name} md:text-left`,
  line: "text-body font-medium text-content-secondary tabular-nums",
  stats:
    "flex w-full flex-wrap items-stretch justify-center gap-y-5 sm:flex-nowrap md:justify-start md:gap-x-8 md:border-t md:border-border md:pt-5 lg:gap-x-10",
  statCell: "basis-1/3 sm:basis-auto",
  stat: "group flex w-full cursor-pointer flex-col items-center gap-1 px-1 sm:min-w-20 sm:px-5 md:items-start md:px-0",
  statValue: PERSON_HERO.statValue,
  statLabel: `${PERSON_HERO.statLabel} text-content-secondary group-hover:text-content`,
  bio: "w-full max-w-xl",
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
  head: HERO_HEAD,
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

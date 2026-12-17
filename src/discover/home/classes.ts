/** The home page's own class sets (moved from design/tokens/pages.ts). */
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

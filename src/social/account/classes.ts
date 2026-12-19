export const ACCOUNT_HERO = {
  lifted: "-mt-28 sm:-mt-40 lg:-mt-56",
  bare: "pt-14",
  head: "relative flex flex-col items-center gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12",
  identity:
    "flex w-full min-w-0 flex-col items-center gap-4 text-center lg:flex-1 lg:flex-row lg:items-center lg:gap-6 lg:text-left",
  avatar:
    "rim relative size-28 shrink-0 overflow-hidden rounded-full bg-surface shadow-raised lg:size-36",
  about: "flex w-full min-w-0 flex-col items-center gap-3 lg:items-start",
  title: "flex max-w-full min-w-0 flex-col gap-0.5",
  name: "min-w-0 text-heading wrap-anywhere text-content",
  handle: "text-body text-content-secondary",
  bio: "w-full max-w-md",
  meta: "flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-footnote text-content-secondary lg:justify-start",
  fact: "inline-flex min-w-0 items-center gap-1.5",
  social: "center size-6 rounded-full text-content-tertiary hover:text-content",
  stats:
    "grid w-full max-w-lg shrink-0 grid-cols-5 divide-x divide-border lg:-mr-4 lg:w-auto lg:pb-2",
  stat: "flex w-full cursor-pointer flex-col items-center gap-0.5 px-2 text-content-tertiary hover:text-content lg:min-w-18 lg:px-4",
  statValue: "text-title text-content tabular-nums",
  statLabel: "text-caption",
} as const;

export const ACCOUNT_TABS = {
  frame:
    "w-full overflow-x-auto rounded-card bg-fill p-1 ring-1 ring-border ring-inset scrollbar-none",
  list: "flex min-w-max items-center gap-1",
  cell: "flex-1",
  item: "center h-control-md w-full rounded-[calc(var(--radius-card)-4px)] px-3 text-body font-medium whitespace-nowrap",
} as const;

export const ACCOUNT_OVERVIEW = {
  page: "flex flex-col gap-12",
  split:
    "grid gap-x-10 gap-y-12 lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-stretch",
  favorites: "grid grid-cols-5 gap-2 sm:gap-3",
  recent: "grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3",
  watchlist: "grid grid-cols-3 gap-2 sm:grid-cols-9 lg:grid-cols-3",
} as const;

export const BACK_ICON_GHOST = "size-3";

import { PERSON_HERO } from "@/design/tokens";

/** The profile's own class sets. */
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

export const BACK_ICON_GHOST = "size-3";

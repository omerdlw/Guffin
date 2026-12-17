import { DETAIL, MOVIE_HERO, PERSON_HERO, STUDIO } from "@/design/tokens";

/** The company's hero, the film's sibling. */
export const COMPANY_HERO = {
  head: PERSON_HERO.head,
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

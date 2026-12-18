import { CONTAINER_CLASS, HEADLINE_BOX, STUDIO, TONE } from "@/design/tokens";

export const EXPLORE = {
  shell: `${CONTAINER_CLASS} pt-24 sm:pt-28 lg:pt-32`,
  title: `${HEADLINE_BOX} font-zuume text-display-xl text-balance text-content uppercase`,
  intro: "mt-4 max-w-measure text-callout text-pretty text-content-secondary",
  filters: "mt-8 flex flex-wrap items-center gap-2",
  count: `mt-8 ${TONE.label} text-content-tertiary`,
  grid: `mt-4 grid gap-3 ${STUDIO.grid}`,
  empty: "py-14 text-center text-body text-content-tertiary",
} as const;

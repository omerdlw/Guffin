import type { AmbientAnalysisOptions } from "@omerdlw/base-framework/ambient/server";

export const AMBIENT_ANALYSIS = Object.freeze({
  ground: "dark",
} satisfies Partial<AmbientAnalysisOptions>);

export const AMBIENT_CSS_VARS = Object.freeze({
  on: null,
  tones: false as const,
});

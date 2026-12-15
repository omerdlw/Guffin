import { TIP } from "@/design/tokens/tones";
import { recipe } from "@/design/tokens/recipe";
import { cursorProps } from "@/motion/effects/cursor-props";

export const TOOLTIP_PARTS = {
  content: recipe({
    base: [
      // eslint-disable-next-line no-restricted-syntax -- Z_INDEX.TOOLTIP
      "ui-tooltip relative z-200 max-w-[min(16rem,calc(100vw-1.5rem))] rounded-card px-3 pt-1.5 pb-1.75 text-footnote font-medium text-balance select-none",
      TIP,
    ],
  }),
  label: recipe({ base: "ui-tooltip-label block" }),
} as const;

export const TOOLTIP = {
  content: TOOLTIP_PARTS.content(),
  dock:
    // eslint-disable-next-line no-restricted-syntax -- Z_INDEX.TOOLTIP
    "z-200",
  ink: TOOLTIP_PARTS.label(),
  layer:
    // eslint-disable-next-line no-restricted-syntax -- Z_INDEX.TOOLTIP
    "z-200",
  meta: "ml-1.5 text-nowrap text-content-tertiary tabular-nums",
} as const;

export type TipSide = "top" | "right" | "bottom" | "left";

export function tipProps(
  text: string | undefined,
  options: {
    image?: string | null;
    kind?: "dock";
    owned?: boolean;
    side?: TipSide;
    sub?: string | null;
  } = {},
): Record<string, string | undefined> {
  if (!text) return {};
  return {
    ...cursorProps({ owned: options.owned }),
    "data-tip": text,
    "data-tip-image": options.image ?? undefined,
    "data-tip-sub": options.sub ?? undefined,
    "data-tip-kind": options.kind,
    "data-tip-side": options.side,
  };
}

export function accountTip(
  username: string | null | undefined,
  side: TipSide = "top",
): Record<string, string | undefined> {
  return username
    ? { "data-tip-account": username, "data-tip-side": side }
    : {};
}

export const SHELL = "liquid liquid-lens";
export const FLOAT = "liquid liquid-flat liquid-lens";
export const TIP = "liquid liquid-lens liquid-tip text-content";
export const BACKDROP = "bg-scrim";
export const DIM = "bg-scrim";
export const CHOSEN =
  "[--liquid-tint:var(--liquid-tint-chosen)] [--rim-key:var(--rim-chosen-key)] [--rim-fill:var(--rim-chosen-fill)] [--rim-shade:var(--rim-chosen-shade)]";

export const TONES = {
  neutral:
    "bg-fill text-content-secondary ring-1 ring-border ring-inset hover:bg-fill-hover hover:text-content hover:ring-border-strong",
  outline:
    "ui-iris bg-transparent text-content-secondary ring-1 ring-border-strong ring-inset hover:text-content",
  chosen:
    "rim bg-accent-fill text-accent-content ring-1 ring-accent-border ring-inset hover:bg-accent-fill-hover [--rim-key:var(--rim-chosen-key)] [--rim-fill:var(--rim-chosen-fill)] [--rim-shade:var(--rim-chosen-shade)]",
  primary:
    "ui-sheen bg-action text-content-inverse ring-1 ring-action ring-inset [--sheen-ink:0_0_0] [--sheen:0.1] hover:bg-action-hover disabled:not-aria-busy:bg-fill-hover disabled:not-aria-busy:text-content disabled:not-aria-busy:ring-border aria-disabled:not-aria-busy:bg-fill-hover aria-disabled:not-aria-busy:text-content aria-disabled:not-aria-busy:ring-border",
  danger:
    "bg-danger/15 text-danger ring-1 ring-danger/25 ring-inset hover:bg-danger/20 hover:ring-danger/30",
  armed: "bg-danger text-content-inverse ring-1 ring-danger ring-inset",
  glass: `${FLOAT} text-content`,
  ghost:
    "ui-iris bg-transparent text-content-secondary ring-1 ring-transparent ring-inset hover:text-content",
} as const;

export const STATE = {
  disabled:
    "disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50",
  busy: "aria-busy:cursor-wait disabled:aria-busy:opacity-100",
} as const;

export const FILL =
  "bg-fill ring-1 ring-border ring-inset hover:bg-fill-hover hover:ring-border-strong";

export const WELL =
  "bg-(--liquid-well) ring-1 ring-(--liquid-well-edge) ring-inset shadow-(--liquid-well-shadow)";
export const WELL_HOVER =
  "hover:bg-(--liquid-well-hover) active:bg-(--liquid-well-active)";

export const PRIMARY = TONES.primary;

const PAGE_GLASS = `${FLOAT} rounded-full text-content`;

const CLEAR_GLASS = "liquid liquid-clear liquid-flat rounded-full text-content";

const PAGE_BAR = `${PAGE_GLASS} [--liquid-lens-tone:var(--liquid-lens-tone-bar)] [--liquid-tint:var(--liquid-tint-bar)]`;

export const TONE = {
  arrows: CLEAR_GLASS,
  bar: PAGE_BAR,
  chosen: TONES.chosen,
  glass: PAGE_GLASS,
  grade: "bg-accent/15 text-accent ring-1 ring-accent/25 ring-inset",
  label: "type-label font-semibold tracking-label uppercase",
  link: "type-label font-semibold tracking-label uppercase text-content-tertiary hover:text-content",
  rule: "bg-border",
  rules: "divide-border",
  surface: TONES.neutral,
} as const;

export const INLINE_LINK =
  "underline decoration-content-quaternary underline-offset-2 hover:text-content hover:decoration-content-tertiary";

export const ACTION_TONE =
  "bg-action/10 text-action hover:bg-action hover:text-content-inverse";

export const RADIUS = {
  mark: 3,
  thumb: 10,
  inset: 12,
  tile: 14,
  card: 18,
  panel: 24,
  sheet: 29,
  shell: 32,
} as const;

export const CONTROL = { xs: 24, sm: 32, md: 40, lg: 48 } as const;

export const SHADOW = {
  raised: "0 1px 2px rgb(0 0 0 / 0.3), 0 16px 40px -16px rgb(0 0 0 / 0.6)",
} as const;

export const ASPECT = { poster: "2 / 3", banner: "2 / 1" } as const;

export const MEASURE = { measure: "62ch", "measure-narrow": "44ch" } as const;

export const SCROLL = {
  sm: "min(52dvh, 24rem)",
  lg: "min(56dvh, 34rem)",
} as const;

export const MENU_HEIGHT = "min(20rem, var(--available-height, 20rem))";

export const CONTROL_BOX = {
  xs: {
    height: "h-control-xs",
    square: "size-control-xs",
    text: "text-caption",
    px: "px-2.5",
    lead: "[&>iconify-icon:first-child]:-ms-0.5",
    icon: 12,
    gap: "gap-1",
    radius: "rounded-thumb",
  },
  sm: {
    height: "h-control-sm",
    square: "size-control-sm",
    text: "text-footnote",
    px: "px-3",
    lead: "[&>iconify-icon:first-child]:-ms-0.5",
    icon: 14,
    gap: "gap-1.5",
    radius: "rounded-inset",
  },
  md: {
    height: "h-control-md",
    square: "size-control-md",
    text: "text-body",
    px: "px-4",
    lead: "[&>iconify-icon:first-child]:-ms-0.5",
    icon: 16,
    gap: "gap-2",
    radius: "rounded-card",
  },
  lg: {
    height: "h-control-lg",
    square: "size-control-lg",
    text: "text-callout",
    px: "px-5",
    lead: "[&>iconify-icon:first-child]:-ms-1",
    icon: 20,
    gap: "gap-2.5",
    radius: "rounded-card",
  },
} as const;

export type ControlSize = keyof typeof CONTROL_BOX;

export const SWELL_CLIP = "overflow-clip [overflow-clip-margin:5px]";

export const nested = (outer: number, padding: number) =>
  Math.max(0, outer - padding);

export const Z_INDEX = Object.freeze({
  BACKGROUND: 0,
  GRAIN: 80,
  PAGE_NAV: 90,
  DOCK_BACKDROP: 100,
  DOCK: 110,
  NOTIFICATION: 120,
  MODAL_BACKDROP: 130,
  MODAL: 140,
  SELECT: 150,
  LOADING: 160,
  ERROR_OVERLAY: 170,
  CONTEXT_MENU_BACKDROP: 180,
  CONTEXT_MENU: 190,
  TOOLTIP: 200,
  UI_ELEMENT: 10,
  DOCK_CARD_BACKGROUND: 0,
  DOCK_CARD_CONTENT: 10,
  DOCK_CARD_STACK_BASE: 10,
  DOCK_CARD_BADGE: 20,
  DOCK_CARD_MEDIA: 30,
  DOCK_BREADCRUMBS: 10,
  DOCK_SURFACE_CONTROL: 10,
  DOCK_SURFACE_POPOVER: 30,
  MODAL_FRAME: 1,
  MODAL_STICKY_HEADER: 10,
} as const);

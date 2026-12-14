import { semitone } from "@/design/tokens/harmony";

export const RADIUS_PITCH = {
  mark: -29,
  thumb: -8,
  inset: -5,
  tile: -2,
  card: 2,
  panel: 7,
  sheet: 10,
  shell: 12,
} as const;

const pitched = <K extends string>(pitches: Record<K, number>) =>
  Object.fromEntries(
    Object.entries(pitches).map(([k, n]) => [
      k,
      Math.round(semitone(n as number)),
    ]),
  ) as Record<K, number>;

export const RADIUS = pitched(RADIUS_PITCH);

export const CONTROL_PITCH = {
  xs: 7,
  sm: 12,
  md: 16,
  lg: 19,
} as const;

export const CONTROL = pitched(CONTROL_PITCH);

/*
 * One box per control size (spec, section 7). Button, Input, Select and
 * Segmented read it, so controls of one size always line up. `lead` is the
 * optical side: a side that starts with an icon pads less, by pulling the
 * icon in (a `:has()` on every button made each added node restyle the page).
 */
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

/** Clips overflow but leaves room for the 5px a pressed glass swell grows into. */
export const SWELL_CLIP = "overflow-clip [overflow-clip-margin:5px]";

export const nested = (outer: number, padding: number) =>
  Math.max(0, outer - padding);

export const Z_INDEX = Object.freeze({
  BACKGROUND: 0,
  /** A film's letterbox while its titles play: over the page, under the grain. */
  LETTERBOX: 70,
  /** Film grain over a page: above its content, under its nav and the dock. */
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

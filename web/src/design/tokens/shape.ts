import { fib, semitone } from "@/design/tokens/harmony";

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
  chrome: 14,
  md: 16,
  lg: 19,
} as const;

export const CONTROL = pitched(CONTROL_PITCH);

export const FIB_SPACING = Object.fromEntries(
  [1, 2, 3, 4, 5, 6, 7].map((k) => [k, fib(k + 4)]),
) as Record<1 | 2 | 3 | 4 | 5 | 6 | 7, number>;

export const HAIR = fib(4);
export const SWELL = fib(5);

export const nested = (outer: number, padding: number) =>
  Math.max(0, outer - padding);

export const Z_INDEX = Object.freeze({
  BACKGROUND: 0,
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

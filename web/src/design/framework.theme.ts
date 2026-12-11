import { ambientTheme } from "@omerdlw/base-framework/ambient";
import { controlsTheme } from "@omerdlw/base-framework/controls";
import { errorTheme } from "@omerdlw/base-framework/error";
import { defineTheme, type ThemeIcons } from "@omerdlw/base-framework/theme";
import { BUTTON } from "@/design/primitives/button";
import { Z_INDEX } from "@/design/tokens/shape";
import { dockThemeConfig } from "@/design/dock/theme";
import {
  type ContextMenuMotion,
  contextMenuTheme,
} from "@omerdlw/base-framework/context-menu";
import { BACKDROP, DIM, FILL, SHELL, TONE } from "@/design/tokens/tones";
import {
  at,
  away,
  beat,
  DEVELOP,
  here,
  LEAVE,
  SETTLE,
  spring,
  STAGGER,
  TOUCH,
  TRAVEL,
  tween,
} from "@/design/tokens/motion";
import {
  type ModalMotion,
  type ModalPositionMotion,
  modalTheme,
} from "@omerdlw/base-framework/modal";
import {
  type NotificationMotion,
  notificationTheme,
} from "@omerdlw/base-framework/notification";

const ORIGIN = "top left";

const contextMenuMotion: ContextMenuMotion = {
  pop: {
    hidden: { opacity: 0, transform: at(0, 0.94), transformOrigin: ORIGIN },
    visible: {
      opacity: 1,
      transform: at(),
      transformOrigin: ORIGIN,
      transition: {
        transform: spring(beat(-1)),
        opacity: tween(beat(-3), SETTLE),
      },
    },
    exit: {
      opacity: 0,
      transform: at(0, 0.97),
      transformOrigin: ORIGIN,
      transition: tween(beat(-3), LEAVE),
    },
  },
  content: {
    hidden: { opacity: 0, transform: at(TRAVEL.nudge) },
    visible: {
      opacity: 1,
      transform: at(),
      transition: tween(beat(-1), SETTLE, beat(-5)),
    },
  },
  item: {
    hidden: { opacity: 0, transform: at(TRAVEL.nudge) },
    visible: (index: number) => ({
      opacity: 1,
      transform: at(),
      transition: tween(beat(-1), SETTLE, beat(-5) + index * STAGGER.line),
    }),
  },
  itemTap: { transform: at(0, 0.98) },
  itemTransition: tween(beat(-3), TOUCH),
};

const contextMenuThemeConfig = defineTheme(contextMenuTheme, {
  slots: {
    backdrop: "fixed inset-0",
    menu: `ui-motion max-w-sm min-w-64 overflow-hidden rounded-sheet ${SHELL}`,
    header: "mb-2 flex items-center gap-3 border-b border-border pb-2",
    headerIcon:
      "flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-card ring-1 ring-inset ring-border bg-fill bg-cover bg-center bg-no-repeat text-content-secondary",
    headerText: "h-full w-full min-w-0 space-y-0.5",
    headerEyebrow: `${TONE.label} text-content-tertiary`,
    headerTitle: "truncate text-body font-semibold text-content",
    headerDescription: "text-footnote text-content-secondary",
    separator: "mx-3 my-1.5 h-px bg-border",
    item: "group flex h-control-md w-full items-center gap-2.5 rounded-card px-3 text-left text-body font-medium text-content-secondary hover:bg-fill-hover hover:text-content data-[active=true]:bg-fill-hover data-[active=true]:text-content disabled:pointer-events-none disabled:opacity-50",
    itemIcon:
      "ui-glyph shrink-0 text-content-tertiary group-hover:text-content-secondary",
    itemLabel: "grow truncate",
    itemShortcut:
      "ml-2 shrink-0 rounded-full bg-fill px-2 py-0.5 text-caption text-content-tertiary uppercase ring-1 ring-border ring-inset",
  },
  styles: {
    backdrop: { zIndex: Z_INDEX.CONTEXT_MENU_BACKDROP },
    menu: { padding: 8, zIndex: Z_INDEX.CONTEXT_MENU },
  },
  motion: contextMenuMotion,
});

const shift = (x: number, y: number, scale = 1) =>
  `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
const REST = shift(0, 0);

const BLOOM = spring(beat(0));
const GATHER = tween(beat(-2), LEAVE);

const position = (from: string): ModalPositionMotion => ({
  variants: {
    hidden: { "--modal-glass": 0, transform: from },
    visible: {
      "--modal-glass": 1,
      transform: REST,
      transition: {
        transform: BLOOM,
        "--modal-glass": tween(beat(-2), SETTLE),
      },
    },
    exit: { "--modal-glass": 0, transform: from, transition: GATHER },
  },
});

const rise = (delay: number) => ({
  hidden: away(TRAVEL.rise),
  visible: { ...here(), transition: tween(beat(0), SETTLE, delay) },
});

const modalMotion: ModalMotion = {
  backdrop: {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: tween(beat(0), DEVELOP) },
    exit: { opacity: 0, transition: tween(beat(-1), LEAVE) },
  },
  header: rise(beat(-4)),
  content: rise(beat(-4) + STAGGER.line),
  footer: rise(beat(-4) + STAGGER.step),
  positions: {
    center: position(shift(0, TRAVEL.rise, 0.96)),
    top: position(shift(0, -TRAVEL.reach)),
    bottom: position(shift(0, TRAVEL.reach)),
    left: position(shift(-TRAVEL.stride, 0)),
    right: position(shift(TRAVEL.stride, 0)),
  },
};

const modalThemeConfig = defineTheme(modalTheme, {
  slots: {
    backdrop: `fixed inset-0 cursor-pointer ${BACKDROP}`,
    dim: `pointer-events-auto absolute inset-0 cursor-pointer ${DIM}`,

    layer: [
      "pointer-events-none fixed inset-0 flex flex-col data-[inset=true]:px-3",
      "data-[position=center]:items-center data-[position=center]:justify-center",
      "data-[position=top]:items-center data-[position=top]:justify-start",
      "data-[position=bottom]:items-center data-[position=bottom]:justify-end",
      "data-[position=left]:items-start data-[position=left]:justify-start",
      "data-[position=right]:items-end data-[position=right]:justify-start",
    ].join(" "),
    frame: [
      "pointer-events-none relative flex max-w-full flex-col select-none data-[active=true]:pointer-events-auto data-[active=true]:select-auto",
      "data-[layout=center]:w-full sm:data-[layout=center]:w-auto",
      "data-[layout=left]:w-auto data-[layout=right]:w-auto",
      "data-[layout=top]:w-full data-[layout=top]:self-stretch data-[layout=top-mobile]:w-full data-[layout=top-mobile]:self-stretch",
      "data-[layout=bottom]:w-full data-[layout=bottom]:self-stretch data-[layout=bottom-mobile]:w-full data-[layout=bottom-mobile]:self-stretch",
      "data-[layout=side-mobile]:w-full data-[layout=side-mobile]:self-stretch",
    ].join(" "),

    panel: "modal-panel ui-motion relative flex flex-col",
    panelBare:
      "overflow-visible bg-transparent ring-1 ring-transparent ring-inset",
    panelChrome: [
      `overflow-hidden ${SHELL}`,
      "data-[layout=center]:rounded-shell",
      "data-[layout=top]:rounded-b-shell data-[layout=top]:border-t-0",
      "data-[layout=bottom]:rounded-t-shell data-[layout=bottom]:border-b-0",
      "data-[layout=top-mobile]:w-full data-[layout=top-mobile]:rounded-b-shell data-[layout=top-mobile]:border-x-0 data-[layout=top-mobile]:border-t-0",
      "data-[layout=bottom-mobile]:w-full data-[layout=bottom-mobile]:rounded-t-shell data-[layout=bottom-mobile]:border-x-0 data-[layout=bottom-mobile]:border-b-0",
      "data-[layout=left]:h-screen data-[layout=left]:max-h-screen data-[layout=left]:w-full data-[layout=left]:rounded-r-shell data-[layout=left]:border-l-0",
      "data-[layout=right]:h-screen data-[layout=right]:max-h-screen data-[layout=right]:w-full data-[layout=right]:rounded-l-shell data-[layout=right]:border-r-0",
      "data-[layout=side-mobile]:h-screen data-[layout=side-mobile]:max-h-screen data-[layout=side-mobile]:w-full data-[layout=side-mobile]:self-stretch data-[layout=side-mobile]:rounded-none data-[layout=side-mobile]:border-0",
    ].join(" "),

    content:
      "flex min-h-0 flex-col overflow-hidden data-[height=capped]:max-h-[70dvh] data-[height=full]:h-full data-[height=full]:max-h-full",
    body: "modal-body min-h-0 w-full flex-1 overflow-y-auto overscroll-contain p-3 pt-0 first:pt-3",

    row: "items-center gap-2.5 p-3 pl-4 data-[columns=2]:flex data-[columns=2]:justify-between data-[columns=3]:grid data-[columns=3]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] data-sticky:bg-surface-overlay data-[sticky=bottom]:sticky data-[sticky=bottom]:bottom-0 data-[sticky=top]:sticky data-[sticky=top]:top-0",
    rowCenter: "flex items-center justify-center",
    rowEnd: "flex min-w-0 items-center justify-end gap-2.5",
    rowStart: "min-w-0",
    title: "truncate text-callout font-semibold text-content",
    closeButton: `liquid-touch ui-iris center relative inline-flex size-control-sm cursor-pointer rounded-full text-content-secondary hover:text-content ${FILL}`,

    switcher: "center shrink-0 gap-2 border-t border-border bg-fill p-3",
    switcherButton: `liquid-touch flex h-control-sm cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-footnote font-medium text-content-secondary *:shrink-0 hover:text-content ${FILL}`,
    switcherCurrent:
      "flex h-control-sm items-center rounded-full bg-fill-pressed px-3.5 text-footnote font-medium ring-1 ring-border-strong ring-inset",
    switcherDivider: "text-footnote text-content-quaternary",
  },
  styles: {
    backdrop: { zIndex: Z_INDEX.MODAL_BACKDROP },
    dim: { zIndex: Z_INDEX.MODAL_BACKDROP },
    layer: { zIndex: Z_INDEX.MODAL },
    row: { zIndex: Z_INDEX.MODAL_STICKY_HEADER },
  },
  motion: modalMotion,
});

const notificationMotion: NotificationMotion = {
  transition: {
    transform: spring(beat(0)),
    opacity: tween(beat(-2), SETTLE),
  },
  toast: {
    hidden: away(TRAVEL.rise),
    visible: here(),
    exit: {
      ...away(-TRAVEL.nudge),
      transition: tween(beat(-2), LEAVE),
    },
  },
};

const notificationThemeConfig = defineTheme(notificationTheme, {
  slots: {
    layer:
      "ui-motion pointer-events-none fixed inset-x-0 bottom-2 mx-auto flex w-full max-w-95 flex-col items-center justify-center px-4",
    toast: `pointer-events-auto flex h-control-md w-full cursor-pointer items-center justify-center rounded-full px-5 text-footnote font-medium text-content select-none ${SHELL}`,
    toastDocked: "absolute inset-x-0 top-[calc(100%+6px)] z-20",
    toastMessage: "truncate text-center text-footnote font-medium text-content",
  },
  styles: {
    layer: { zIndex: Z_INDEX.NOTIFICATION },
  },
  motion: notificationMotion,
});

export const FRAMEWORK_ICONS: ThemeIcons = Object.freeze({
  back: "solar:alt-arrow-left-bold",
  close: "solar:close-bold",
  danger: "solar:danger-triangle-bold",
  error: "solar:danger-circle-bold",
  forbidden: "solar:forbidden-circle-bold",
  forward: "solar:rewind-10-seconds-forward-bold",
  next: "solar:alt-arrow-right-linear",
  pause: "mdi:pause",
  pip: "solar:pip-bold",
  play: "mdi:play",
  repeat: "solar:repeat-bold",
  rewind: "solar:rewind-10-seconds-back-bold",
  volumeLoud: "solar:volume-loud-bold",
  volumeMuted: "solar:volume-cross-bold",
  volumeSmall: "solar:volume-small-bold",
  wifi: "lucide:wifi",
  wifiOff: "lucide:wifi-off",
});

const ambientThemeConfig = defineTheme(ambientTheme, {
  slots: {
    transition: "",
  },
});

const controlsThemeConfig = defineTheme(controlsTheme, {
  slots: {
    rail: "pointer-events-none fixed hidden w-max max-w-[calc(100vw-8px)] lg:block",
    stack:
      "pointer-events-auto flex w-max max-w-full flex-col-reverse gap-y-1 data-[side=left]:items-end data-[side=right]:items-start",
  },
  styles: {
    rail: { zIndex: Z_INDEX.DOCK },
  },
});

const errorThemeConfig = defineTheme(errorTheme, {
  slots: {
    screen:
      "ui-motion w-screen h-screen flex flex-col gap-2.5 center bg-danger/10",
    icon: "bg-fill text-content flex size-12 items-center justify-center rounded-full ring-1 ring-inset ring-border-strong text-heading font-bold",
    title: "text-title",
    retryButton: BUTTON.root({
      className: "px-5",
      intent: "primary",
      shape: "pill",
    }),
  },
});

export const themes = Object.freeze([
  errorThemeConfig,
  ambientThemeConfig,
  contextMenuThemeConfig,
  controlsThemeConfig,
  dockThemeConfig,
  modalThemeConfig,
  notificationThemeConfig,
]);

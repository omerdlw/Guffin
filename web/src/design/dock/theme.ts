import { dockTheme } from "@omerdlw/base-framework/dock";
import { defineTheme } from "@omerdlw/base-framework/theme";
import { SKELETON } from "@/design/primitives/skeleton";
import { TOOLTIP } from "@/design/primitives/tip";
import { RADIUS, SWELL_CLIP, Z_INDEX } from "@/design/tokens/shape";
import {
  BACKDROP,
  FLOAT,
  PRIMARY,
  TIP,
  WELL as WELL_FILL,
  WELL_HOVER,
} from "@/design/tokens/tones";
import { dockMotion } from "./motion";

const INNER = "rounded-card";

// 36px belongs to the dock and modal only; every other control sits on the 24/32/40/48 ladder.
const CHROME = { size: "size-9", text: "data-[text=true]:h-9" } as const;

const WELL = `${WELL_FILL} ${WELL_HOVER}`;

const CONTROL_BUTTON = `liquid-touch center relative ${CHROME.size} shrink-0 cursor-pointer text-content-secondary hover:text-content ${FLOAT}`;

const MEDIA_ICON_BUTTON = `liquid-touch center relative size-control-sm cursor-pointer rounded-full text-content-secondary hover:text-content ${WELL}`;

const TONE_MUTED = `text-content-secondary hover:text-content ${WELL}`;
const TIP_SHAPE = "rounded-full px-3 py-1.5 text-footnote font-medium";

export const DOCK_TOOLTIP = `${TOOLTIP.dock} ${TIP_SHAPE} ${TIP}`;

export const dockThemeConfig = defineTheme(dockTheme, {
  slots: {
    stack:
      "dock-root ui-motion @container fixed inset-x-0 bottom-1 mx-auto touch-manipulation select-none",
    backdrop: `fixed inset-0 cursor-pointer ${BACKDROP}`,

    card: [
      `dock-card group @container absolute h-auto w-full overflow-hidden rounded-shell p-3 cursor-pointer glass-sheer [&:not([data-placement=top])]:[--glass-shadow:0_0_transparent]`,
      "data-[anchored=true]:cursor-default",
      "data-[placement=top]:inset-0 data-[placement=top]:h-full data-[placement=bottom]:bottom-0 data-[placement=float]:top-0 data-[placement=float]:[#dock-card-stack[data-controls-hidden=false]_&]:h-full",
    ].join(" "),
    cardContent: `flow-root w-full ${SWELL_CLIP}`,
    cardSurface: `w-full ${SWELL_CLIP} ${INNER}`,
    cardStandard: "w-full",
    cardHud: "relative flex w-full items-center justify-between",
    cardBody: "relative flex h-auto w-full flex-col gap-2.5",
    cardFooter: "relative w-full overflow-visible has-[>:empty]:hidden",
    cardAction: "flow-root overflow-visible",

    bannerRoot:
      "pointer-events-none absolute inset-0 overflow-hidden select-none",
    bannerSharpImage: "absolute inset-0",
    bannerScrim: "pointer-events-none absolute inset-0",
    surfaceLoader:
      "flex min-h-40 w-full items-center justify-center p-8 [&_iconify-icon]:size-7 [&_iconify-icon]:text-[28px]",

    header: "relative min-h-[48px] w-full",
    headerRow: "relative flex w-full items-center gap-2.5",
    headerIcon: "center relative shrink-0",
    headerIconEmpty: "size-12",
    headerBody:
      "relative flex w-full flex-1 items-center justify-between gap-2.5 overflow-hidden",
    headerText:
      "flex h-full min-w-0 flex-1 flex-col justify-center -space-y-0.5",
    headerTitleRow: "flex items-center gap-1.5",
    headerTitle: "text-callout",
    title: "truncate font-semibold",
    titleWrap: "relative overflow-hidden",
    description: "relative min-h-5 w-full overflow-hidden text-body",
    descriptionText:
      "text-content-secondary data-[multiline=false]:truncate data-[multiline=true]:wrap-break-word data-[multiline=true]:whitespace-normal",

    // `dock-picture`: where a poster handed off from the page before lands
    icon: "dock-picture relative size-12 shrink-0",
    iconMotion: "size-full",
    iconImage: `size-12 shrink-0 ${INNER} bg-cover bg-center bg-no-repeat`,
    iconGlyph: `center size-12 shrink-0 ${INNER} text-content ${WELL}`,
    iconGlyphInner: "center shrink-0",
    iconButton: "size-full cursor-pointer p-0 focus:outline-none select-none",
    iconBadge:
      "center absolute -inset-e-1 -bottom-1 size-6 overflow-hidden rounded-full bg-surface text-caption leading-none font-bold tabular-nums text-content",
    iconOverlay:
      "center absolute -inset-e-1.5 -bottom-1.5 size-6 overflow-hidden rounded-full data-[interactive=false]:cursor-default data-[interactive=true]:cursor-pointer",
    iconOverlayImage:
      "size-full rounded-full bg-cover bg-center bg-no-repeat ring-1 ring-inset ring-border-strong",
    iconOverlayGlyph: "center text-content",

    commandBar: "dock-commands relative flex shrink-0 items-center",
    commandTooltip: "hidden",
    // The dock's sliding hover mark (DockHover) is the hover; a press fills.
    command: `dock-command liquid-touch center relative ${CHROME.size} cursor-pointer rounded-full bg-transparent text-content-secondary hover:text-content active:bg-fill-pressed select-none`,
    commandBadge:
      "center bg-accent absolute -right-0.5 -top-0.5 h-4 min-w-4 px-1 rounded-full text-caption leading-none font-semibold tabular-nums text-content-inverse",

    statusCard: FLOAT,
    statusIcon: "bg-fill text-content",
    statusTitle: "text-content",
    statusDescription: "text-content-secondary",

    surfaceHost: `@container relative w-full ${SWELL_CLIP} ${INNER}`,
    surfaceHostInner: "w-full",
    surfaceShell: `@container relative flex flex-col ${SWELL_CLIP} ${INNER}`,
    surfaceBody: `@container w-full ${SWELL_CLIP} ${INNER}`,

    controls:
      "dock-controls pointer-events-none absolute inset-x-0 bottom-[calc(100%+12px)] select-none flex items-center justify-center gap-1",
    controlAction:
      "pointer-events-none flex min-w-0 flex-1 items-start justify-center rounded-none!",
    // A step's way back is drawn by its stage, in the header's centred
    // group (SurfaceHeaderFrame), not off at the card's edge.
    controlBack: "hidden",
    // A click outside, a swipe or Escape closes a surface, so the button is
    // drawn only for a keyboard that reaches it; a screen reader still has it.
    controlClose:
      "pointer-events-auto shrink-0 sr-only focus-within:not-sr-only",
    controlButton: CONTROL_BUTTON,
    controlBackIcon: "rtl:rotate-180",
    controlHeaderButton: `pointer-events-auto ${CONTROL_BUTTON} disabled:opacity-50 disabled:pointer-events-none ${CHROME.text} data-[text=true]:w-auto data-[text=true]:px-4 data-[text=true]:text-body data-[text=true]:font-medium data-[text=true]:whitespace-nowrap`,
    controlRadiusSingle: "rounded-full",
    controlRadiusFirst: "rounded-full",
    controlRadiusLast: "rounded-full",
    controlRadiusMiddle: "rounded-full",

    compact: "",
    compactFrame: "",
    compactView: "",
    compactActions: "",
    compactDivider: "",
    compactStatus: "",
    compactStatusIcon: "",
    compactStatusText: "",

    cardShelf: "",
    extensions: "",
    extensionsLeft: "",
    extensionsCenterLayer: "",
    extensionsCenter: "",
    extensionsRight: "",
    extensionPill: "",
    extensionBare: "",

    scrubber:
      "group absolute inset-x-0 top-0 h-3 cursor-pointer touch-none overflow-hidden rounded-t-shell select-none",
    scrubberTrack:
      "absolute inset-x-0 top-0 h-1 w-full origin-top scale-y-[0.625] transform-gpu bg-border-strong",
    scrubberProgress:
      "h-full w-full origin-left bg-content-secondary group-hover:bg-content",
    scrubberTooltip: `pointer-events-none absolute top-3 -translate-x-1/2 tabular-nums ${TIP_SHAPE} ${TIP}`,

    media: "flex w-full items-center justify-between gap-2 select-none",
    mediaGroup: "flex items-center gap-1.5",
    mediaSpeed: `liquid-touch center h-control-sm cursor-pointer rounded-full px-3.5 text-footnote font-medium tabular-nums text-content-secondary select-none hover:text-content data-[active=true]:bg-accent/15 data-[active=true]:text-accent data-[active=true]:ring-accent/25 data-[active=true]:hover:bg-accent/20 data-[active=true]:hover:text-accent data-[active=true]:hover:ring-accent/30 ${WELL}`,
    mediaSkip: MEDIA_ICON_BUTTON,
    mediaToggle: `liquid-touch flex size-control-sm cursor-pointer items-center justify-center rounded-full text-content-secondary select-none hover:text-content data-[active=true]:bg-accent/15 data-[active=true]:text-accent data-[active=true]:ring-accent/25 data-[active=true]:hover:bg-accent/20 data-[active=true]:hover:text-accent data-[active=true]:hover:ring-accent/30 ${WELL}`,
    mediaMute:
      "center size-5 cursor-pointer p-0 text-content-secondary hover:text-content",
    mediaVolume: `group flex h-control-sm items-center gap-1.5 rounded-full px-3 select-none data-[active=true]:bg-fill-hover ${WELL}`,
    mediaVolumeTrack:
      "group/track relative flex h-6 w-16 cursor-pointer touch-none items-center select-none sm:w-20",
    mediaVolumeRail:
      "relative h-1.5 w-full overflow-hidden rounded-full bg-border-strong",
    mediaVolumeFill: "h-full origin-left rounded-full bg-content-secondary",
    mediaVolumeThumb:
      "ui-fade pointer-events-none absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-action opacity-0 group-hover/track:opacity-100 data-[active=true]:opacity-100",

    breadcrumbs: `absolute inset-x-0 top-[calc(100%+6px)] flex h-control-md w-full items-center justify-center rounded-full px-5 text-footnote select-none ${FLOAT}`,
    breadcrumbsNav: "flex scrollbar-none items-center gap-1.5 overflow-x-auto",
    breadcrumbsEllipsis: "px-0.5 text-content-tertiary select-none",
    breadcrumbsItem: "flex items-center gap-1.5",
    breadcrumbsCurrent: "max-w-45 truncate font-medium text-content",
    breadcrumbsLink:
      "max-w-35 truncate text-content-secondary hover:text-content",
    breadcrumbsSeparator:
      "center shrink-0 text-content-tertiary rtl:rotate-180",

    loading: "flex min-h-[48px] w-full items-center gap-2.5",
    loadingIcon: `${SKELETON.block} size-12 shrink-0 ${INNER}`,
    loadingText: "flex min-w-0 flex-1 flex-col justify-center gap-1.5",
    loadingTitle: `${SKELETON.block} h-3.5 w-36 max-w-[60%] rounded-full`,
    loadingDescription: `${SKELETON.block} h-3 w-56 max-w-[85%] rounded-full`,
    loadingAction: `${SKELETON.block} h-control-md w-full ${INNER}`,

    action: `dock-action liquid-touch ui-sheen center h-control-md w-full ${INNER} gap-2 px-4 text-body font-medium cursor-pointer select-none`,
    actionActive: PRIMARY,
    actionFill: "min-w-0 flex-1 justify-center whitespace-nowrap",
    actionLabel: "truncate",
    actionMuted: TONE_MUTED,
    actionRow: "flex w-full items-center gap-2.5",
    actionStack: "flex flex-col gap-2.5",
    actionSurface: WELL,
  },
  styles: {
    stack: {
      zIndex: Z_INDEX.DOCK,
      maxWidth: "100vw",
      contain: "layout",
      borderRadius: RADIUS.shell,
    },
    backdrop: { zIndex: Z_INDEX.DOCK_BACKDROP },
    cardFooter: { zIndex: Z_INDEX.DOCK_CARD_CONTENT },
    bannerRoot: { zIndex: Z_INDEX.DOCK_CARD_BACKGROUND },
    iconBadge: { zIndex: Z_INDEX.DOCK_CARD_BADGE },
    iconOverlay: { zIndex: Z_INDEX.DOCK_CARD_BADGE },
    scrubber: { zIndex: Z_INDEX.DOCK_CARD_MEDIA },
    controls: { zIndex: Z_INDEX.DOCK_SURFACE_POPOVER },
    controlButton: { zIndex: Z_INDEX.DOCK_SURFACE_CONTROL },
    controlHeaderButton: { zIndex: Z_INDEX.DOCK_SURFACE_CONTROL },
    breadcrumbs: { zIndex: Z_INDEX.DOCK_BREADCRUMBS },
  },
  motion: dockMotion,
});

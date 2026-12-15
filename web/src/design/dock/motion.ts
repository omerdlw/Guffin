import type {
  DockMotion,
  DockSurfacePhaseMotion,
} from "@omerdlw/base-framework/dock";
import { gpuTransform } from "@omerdlw/base-framework/utils";
import {
  at,
  away,
  cover,
  here,
  leave,
  light,
  spring,
  SPRINGS,
  STAGGER,
} from "../tokens/motion";
import { feel } from "@/motion/core/math";

const DOCK_WIDTH = 520;

const DOCK_PADDING = 12;

/** A card or the deck sliding to its new place. */
const SLIDE = spring("smooth");
const FAN = spring("smooth");
const NUDGE = spring("snappy");

/* A longer way takes longer, between a snappy and a heavy arrival. */
const resize = (distancePx: number) => ({
  ...spring("smooth"),
  visualDuration: Math.min(
    SPRINGS.smooth.duration,
    Math.max(
      SPRINGS.snappy.duration,
      SPRINGS.smooth.duration * Math.sqrt(Math.max(distancePx, 0) / 233),
    ),
  ),
});

/* Things come in as one: a fade, no travel, no wait for a neighbour. */
const fade = (enter = spring("snappy")) => ({
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: enter },
  exit: { opacity: 0, transition: leave("touch") },
});

const SURFACE_IN = spring("snappy");
const SURFACE_OUT = leave("touch");

const HEADER_RETURN = spring("snappy");

const REST_PHASE: DockSurfacePhaseMotion = {
  deck: null,
  transform: null,
  scale: 1,
  body: SURFACE_IN,
  header: spring("snappy"),
  headerReturn: null,
};

const INHALE = 0.985;

const controlSlot = {
  hidden: { opacity: 0, width: 0, marginRight: -2, transform: at(0, 0.6) },
  visible: {
    opacity: 1,
    width: "auto",
    marginRight: 0,
    transform: at(),
    transition: {
      width: NUDGE,
      marginRight: NUDGE,
      transform: spring("snappy"),
      opacity: cover(),
    },
  },
  exit: {
    opacity: 0,
    width: 0,
    marginRight: -2,
    transform: at(0, 0.6),
    transition: {
      opacity: leave("touch"),
      width: spring("snappy"),
      marginRight: spring("snappy"),
      transform: leave("touch"),
    },
  },
};

export const dockMotion: DockMotion = {
  transitions: {
    stack: spring("snappy"),
    expand: SLIDE,
    surfaceExit: SURFACE_OUT,
    layout: NUDGE,
    card: SLIDE,
    cardExpanded: FAN,
    cardPeek: NUDGE,
    fade: light(),
    text: spring("snappy"),
    headerSwap: spring("snappy"),
    actionDismiss: leave("touch"),
    icon: spring("snappy"),
    badge: spring("snappy"),
    hud: spring("snappy"),
    press: spring("touch"),
    scrubberTooltip: spring("touch"),
    scrubberFollow: { ...feel({ duration: 0.266, bounce: 0 }), mass: 1 },
    mediaVolume: spring("touch"),
  },
  variants: {
    fade: fade(),
    textCrossfade: fade(),
    description: (opacity = 0.7) => ({
      hidden: { opacity: 0 },
      visible: { opacity, transition: spring("snappy") },
      exit: { opacity: 0, transition: leave("touch") },
    }),
    headerSwap: fade(spring("snappy")),
    headerRestore: {
      hidden: { opacity: 0 },
      visible: { opacity: 1, transition: HEADER_RETURN },
      exit: { opacity: 0, transition: SURFACE_OUT },
    },
    extensionShelf: {},
    actionDismiss: {
      hidden: away(0, 0.96),
      visible: here(),
      exit: {
        ...away(0, 0.96),
        transition: leave("touch"),
      },
    },
    commandBar: {
      hidden: away(0, 0.9),
      visible: { ...here(), transition: spring("snappy") },
      exit: {
        ...away(0, 0.9),
        transition: leave("touch"),
      },
    },
    icon: {
      hidden: away(0, 0.84),
      visible: { ...here(), transition: spring("snappy") },
      exit: { ...away(0, 1.12), transition: leave("touch") },
    },
    badge: {
      hidden: away(0, 0.5),
      visible: {
        ...here(),
        transition: {
          transform: spring("snappy"),
          opacity: cover(),
        },
      },
      exit: { ...away(0, 0.7), transition: leave("touch") },
    },
    hud: fade(),
    scrubberTooltip: {
      hidden: away(0, 0.94),
      visible: { ...here(), transition: spring("touch") },
      exit: { ...away(0, 0.94), transition: leave("touch") },
    },
    breadcrumbs: {
      hidden: away(0, 0.96),
      visible: { ...here(), transition: spring("snappy") },
      exit: {
        ...away(0, 0.98),
        transition: leave("touch"),
      },
    },
    compact: {
      hidden: away(0, 0.92),
      visible: { ...here(), transition: spring("snappy") },
      exit: { ...away(0, 0.96), transition: leave("touch") },
    },
    backdrop: {
      hidden: { opacity: 0 },
      visible: { opacity: 1, transition: light() },
      exit: { opacity: 0, transition: leave("snappy") },
    },
    surfaceBody: {
      hidden: { opacity: 0 },
      visible: { opacity: 1 },
      exit: { opacity: 0 },
    },
    controlsContainer: {
      hidden: (y: unknown = 0) => ({
        opacity: 0,
        transform: at(Number(y) || 0, 0.92),
      }),
      visible: (y: unknown = 0) => ({
        opacity: 1,
        transform: at(Number(y) || 0),
        transition: {
          opacity: cover(),
          transform: spring("snappy"),
        },
      }),
      exit: (y: unknown = 0) => ({
        opacity: 0,
        transform: at(Number(y) || 0, 0.96),
        transition: {
          opacity: leave("touch"),
          transform: leave("touch"),
        },
      }),
    },
    controlsAction: controlSlot,
    controlsBack: controlSlot,
    controlsClose: {
      hidden: away(0, 0.6),
      visible: {
        ...here(),
        transition: {
          transform: spring("snappy"),
          opacity: cover(),
        },
      },
      exit: { ...away(0, 0.6), transition: leave("touch") },
    },
    press: { idle: {}, hover: {}, tap: {} },
    mediaVolumeThumb: {
      idle: { scale: 1, transition: spring("touch") },
      dragging: { scale: 1.3, transition: spring("touch") },
    },
    cardContent: {
      hidden: { opacity: 0 },
      visible: { opacity: 1 },
    },
  },
  phases: {
    idle: REST_PHASE,
    dismissAction: {
      ...REST_PHASE,
      transform: spring("touch"),
      scale: INHALE,
      header: leave("touch"),
    },
    expandBody: {
      ...REST_PHASE,
      deck: spring("smooth"),
      transform: spring("smooth"),
      body: SURFACE_IN,
    },
    open: { ...REST_PHASE, deck: resize },
    anticipation: {
      ...REST_PHASE,
      deck: resize,
      transform: spring("touch"),
      scale: INHALE,
    },
    collapseBody: {
      ...REST_PHASE,
      deck: SLIDE,
      transform: spring("smooth"),
      headerReturn: HEADER_RETURN,
    },
    restoreHeader: { ...REST_PHASE, deck: SLIDE },
  },
  deck: {
    elevation: {
      rest: "none",
      elevated: "none",
    },
    peek: () => ({ lift: 0, scale: 1 }),
    exit: ({ y, scale }) => ({
      opacity: 0,
      transform: gpuTransform(y, scale ?? 1),
      transition: leave("touch"),
    }),
    tapScale: 0.98,
    heightVar: false,
    stacking: {
      collapsed: {
        offsetY: -10,
        scale: 0.88,
        opacityStep: 0.2,
        opacityMin: 0.1,
      },
      expanded: { offsetY: -(48 + DOCK_PADDING * 2 + 4) },
      shelf: { offsetY: 0, scale: 1 },
      visible: { stack: 1, extensions: 2, status: 1 },
    },
    breadcrumbOffset: -44,
    fullscreenOpacity: 0,
    origin: "50% 100%",
    resizeFallback: 260,
    width: DOCK_WIDTH,
    padding: DOCK_PADDING,
  },
  opacity: { banner: 0.95, description: 0.7 },
  drag: {
    elastic: { top: 0.05, bottom: 0.5 },
    range: [0, 180],
    opacity: [1, 0.55],
    scale: [1, 0.94],
    dismiss: { offset: 65, velocity: 400 },
  },
  skeleton: "",
  timings: {
    dismissAction: SPRINGS.touch.duration,
    anticipation: STAGGER * 3,
    expandBody: SPRINGS.snappy.duration,
    collapseBody: SPRINGS.touch.duration,
    restoreHeader: SPRINGS.touch.duration,
    expandStagger: 0,
    expandStaggerCap: 0,
    peekStagger: 0,
    peekStaggerCap: 0,
    staggerExponent: 1,
    pendingSkeleton: STAGGER * 3,
  },
};

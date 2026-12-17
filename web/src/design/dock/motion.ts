import type {
  DockMotion,
  DockSurfacePhaseMotion,
} from "@omerdlw/base-framework/dock";
import { gpuTransform } from "@omerdlw/base-framework/utils";
import {
  at,
  away,
  cover as baseCover,
  EASE_EXIT,
  here,
  leave as baseLeave,
  light,
  size as baseSize,
  spring as baseSpring,
  SPRINGS,
  STAGGER,
  tween,
} from "../tokens/motion";
import type { SpringName } from "@/motion/choreography/pace";
import { feel } from "@/motion/core/math";

const DOCK_WIDTH = 520;

const DOCK_PADDING = 12;

/*
 * The dock's tempo: every move in it takes this much longer than the named
 * spring it is on, so the deck, its cards and its controls read as one
 * unhurried piece. The phase timings below are on the same tempo, so the
 * choreography's steps still meet the moves they wait for.
 */
const PACE = 1.3;
const paced = (seconds: number) => Math.round(seconds * PACE * 1000) / 1000;

const spring = (name: SpringName, delay = 0) => ({
  ...baseSpring(name, delay),
  visualDuration: paced(SPRINGS[name].duration),
});
const size = (name: SpringName, delay = 0) => ({
  ...baseSize(name, delay),
  visualDuration: paced(SPRINGS[name].duration),
});
const leave = (name: SpringName) => {
  const { duration } = baseLeave(name);
  return tween(paced(duration), EASE_EXIT);
};
const cover = (delay = 0) => {
  const { duration, ease } = baseCover(delay);
  return tween(paced(duration), ease, delay);
};

/** A card or the deck sliding to its new place. */
const SLIDE = spring("smooth");
const FAN = spring("smooth");
/*
 * A size: the deck's width and height, a slot opening, a layout move. On the
 * snappy spring's time but never past its mark: the deck's size is laid out
 * every frame, and a swing past the mark laid the card's text and glass out
 * twice, so the dock shook as it settled.
 */
const NUDGE = size("snappy");

/*
 * The deck's size through a surface's whole open and close: one spring, so
 * the phases of the choreography move the deck's mark but never change how it
 * travels, and the open reads as one movement.
 */
const DECK = size("smooth");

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

/*
 * The controls above the deck are glass. A glass reads the page through its
 * nearest ancestor that is not fully opaque, so a wrapper fading around one
 * cut it off from the page: it showed bare tint until the fade ended, then
 * snapped to glass. The wrappers fade a number instead (`--dock-control`,
 * `--dock-controls`) and each control fades itself (`.dock-controls` in
 * styles/dock.css).
 */
const CONTROL = "--dock-control";
const CONTROLS = "--dock-controls";

const controlSlot = {
  hidden: { [CONTROL]: 0, width: 0, marginRight: -2, transform: at(0, 0.6) },
  visible: {
    [CONTROL]: 1,
    width: "auto",
    marginRight: 0,
    transform: at(),
    transition: {
      width: NUDGE,
      marginRight: NUDGE,
      transform: spring("snappy"),
      [CONTROL]: cover(),
    },
  },
  exit: {
    [CONTROL]: 0,
    width: 0,
    marginRight: -2,
    transform: at(0, 0.6),
    transition: {
      [CONTROL]: leave("touch"),
      width: NUDGE,
      marginRight: NUDGE,
      transform: leave("touch"),
    },
  },
};

/*
 * A surface's header rises out of the card's edge on the deck's own spring,
 * and rides that edge as the deck grows. It moves by transform alone: a height
 * of its own stepped a pixel at a time and stalled whenever the surface was
 * busy drawing its rows.
 */
const headerSlot = {
  hidden: { [CONTROL]: 0, transform: at(12, 0.96) },
  visible: {
    [CONTROL]: 1,
    transform: at(),
    transition: { transform: DECK, [CONTROL]: cover() },
  },
  exit: {
    [CONTROL]: 0,
    transform: at(12, 0.96),
    transition: { transform: DECK, [CONTROL]: leave("touch") },
  },
};

export const dockMotion: DockMotion = {
  transitions: {
    stack: NUDGE,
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
        [CONTROLS]: 0,
        transform: at(Number(y) || 0),
      }),
      visible: (y: unknown = 0) => ({
        [CONTROLS]: 1,
        transform: at(Number(y) || 0),
        transition: {
          [CONTROLS]: cover(),
          transform: spring("snappy"),
        },
      }),
      exit: (y: unknown = 0) => ({
        [CONTROLS]: 0,
        transform: at(Number(y) || 0, 0.96),
        transition: {
          [CONTROLS]: leave("touch"),
          transform: leave("touch"),
        },
      }),
    },
    controlsAction: headerSlot,
    controlsBack: controlSlot,
    controlsClose: {
      hidden: { [CONTROL]: 0, transform: at(0, 0.6) },
      visible: {
        [CONTROL]: 1,
        transform: at(),
        transition: {
          transform: spring("snappy"),
          [CONTROL]: cover(),
        },
      },
      exit: { [CONTROL]: 0, transform: at(0, 0.6), transition: leave("touch") },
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
  /*
   * The deck never scales: it holds the dock's glass, and glass under a
   * scaling ancestor is refitted and redrawn every frame of the scale.
   */
  phases: {
    idle: REST_PHASE,
    dismissAction: {
      ...REST_PHASE,
      deck: DECK,
      transform: spring("touch"),
      header: leave("touch"),
    },
    expandBody: {
      ...REST_PHASE,
      deck: DECK,
      transform: spring("smooth"),
      body: SURFACE_IN,
    },
    open: { ...REST_PHASE, deck: DECK },
    anticipation: {
      ...REST_PHASE,
      deck: DECK,
      transform: spring("touch"),
    },
    collapseBody: {
      ...REST_PHASE,
      deck: DECK,
      transform: spring("smooth"),
      headerReturn: HEADER_RETURN,
    },
    restoreHeader: { ...REST_PHASE, deck: DECK },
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
    dismissAction: paced(SPRINGS.touch.duration),
    anticipation: paced(STAGGER * 3),
    expandBody: paced(SPRINGS.snappy.duration),
    collapseBody: paced(SPRINGS.touch.duration),
    restoreHeader: paced(SPRINGS.touch.duration),
    expandStagger: 0,
    expandStaggerCap: 0,
    peekStagger: 0,
    peekStaggerCap: 0,
    staggerExponent: 1,
    pendingSkeleton: paced(STAGGER * 3),
  },
};

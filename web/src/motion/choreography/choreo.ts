import { MASK_KEEP } from "@/design/tokens/colour";

export type Bezier = readonly [number, number, number, number];
export type Curve = Bezier | `linear(${string})`;

type Offset = number | string;

export interface Look {
  x?: Offset;
  y?: Offset;
  scale?: number | string | readonly [number, number];
  rotate?: number | string;
  tilt?: number | string;
  opacity?: number;
  bright?: number | string;
  saturate?: number | string;
  /** Out of focus, in pixels. Entrances only. */
  blur?: number;
  clip?: string;
  /** A soft edge that passes over and leaves the whole thing. Entrances only. */
  veil?: "down" | "across";
}

interface Beat extends Look {
  duration: number;
  ease?: Curve;
  delay?: number;
  stagger?: number;
}

export interface Enter {
  on: "load" | "view" | "ready";
  from: Look;
  duration: number;
  /**
   * Seconds added for each line the piece is set in (the stage counts them
   * as it plays): a long paragraph is read as calmly as a short one.
   */
  lines?: number;
  delay?: number;
  ease?: Curve;
  stagger?: number;
  wrap?: number;
  /**
   * A CSS count, positive for a piece that starts beyond what the eye can see
   * (a carousel card past its row): it arrives at once, unanimated, so it
   * opens no layer while the page scrolls.
   */
  beyond?: string;
  along?: "self" | "section";
  budget?: number;
  /** Seconds the opacity takes beside a move; by default only its first beat. */
  cover?: number;
  /**
   * When it starts, relative to another entrance (resolved before compiling,
   * `score.ts`). A `delay` beside it is added on top.
   */
  cue?: Cue;
  /**
   * The section whose scene it plays in: it waits for that section and counts
   * from the section's start, on the scene's own clock.
   */
  scene?: string;
  /**
   * In view, but held to the opening's score: when it is on screen as the page
   * opens it waits for this beat; seen later, it plays as it is seen. Resolved
   * into `floor` before compiling.
   */
  hold?: Cue;
  /** Seconds into the opening before which a held entrance may not start. */
  floor?: number;
}

/**
 * Relative time. `at` alone is absolute on its clock; `with` starts at a
 * fraction (0..1) of another entrance's span; `after` starts when it ends.
 * `gap` shifts either, and may be negative to overlap.
 */
export type Cue =
  | { at: number }
  | { with: string; at?: number; gap?: number }
  | { after: string; gap?: number };

interface Drift {
  /** Where the scrubbed move ends; left out, it ends at rest. */
  to?: Look;
  /** Where it starts; left out, it starts at rest. */
  from?: Look;
  range: readonly [string, string];
  on?: "page" | "view";
  ease?: Curve;
}

export interface TextMoves {
  by: "word" | "char";
  mask?: boolean;
  order?: "forward" | "center" | "random";
  stagger: number;
  line?: number;
  budget?: number;
  enter: Enter;
}

interface Leave {
  to: Look;
  duration: number;
  ease?: Curve;
}

export const LEAVING = "-x";

const STAGGER_CAP = 8;

export type Followed =
  | "color"
  | "background-color"
  | "transform"
  | "translate"
  | "scale"
  | "opacity"
  | "filter"
  | "width"
  | "height"
  | "flex-grow"
  | "visibility"
  | "grid-template-rows";

interface Follow {
  of: readonly Followed[];
  duration: number;
  ease?: Curve;
  delay?: number;
}

export interface Moves {
  enter?: Enter;
  leave?: Leave;
  follow?: Follow;
  scroll?: Drift;
  hover?: Beat;
  press?: Beat;
  rest?: { duration: number; ease?: Curve; delay?: number; stagger?: number };
  origin?: string;
  text?: TextMoves;
  slots?: Partial<Record<Slot, Omit<Moves, "slots" | "text">>>;
}

const KINDS = {
  media: '[data-kind="media"]',
  button: ".choreo-button",
  arrow: ".choreo-arrow",
  segmented: ".choreo-segmented",
} as const;

const SLOTS = {
  frame: '[data-slot="frame"]',
  image: '[data-slot="frame"] img',
  caption: '[data-slot="caption"]',
  picture: '[data-slot="picture"]',
  screen: '[data-slot="screen"]',
  pill: "[data-pill]",
  tab: '[role="tab"]',
  rule: '[data-slot="rule"]',
  thumb: '[data-slot="thumb"]',
  actions: '[data-slot="actions"]',
  icon: '[data-slot="icon"]',
  folder: '[data-slot="folder"]',
  deck: '[data-slot="deck"]',
  leaf: '[data-slot="leaf"]',
  flap: '[data-slot="flap"]',
  spine: '[data-slot="spine"]',
  shade: '[data-slot="shade"]',
  spill: '[data-slot="spill"]',
  reel: '[data-slot="reel"]',
  avatar: '[data-slot="avatar"]',
  poster: '[data-slot="poster"]',
  bar: '[data-slot="bar"]',
  control: ".choreo-button",
  face: ".choreo-button > *",
} as const;

type Kind = keyof typeof KINDS;
type Slot = keyof typeof SLOTS;

export interface Choreography<P extends string, S extends string> {
  parts?: Partial<Record<P, Moves>>;
  sections?: Partial<Record<S, Moves>>;
  kinds?: Partial<Record<Kind, Moves>>;
}

const STANDARD: Curve = [0.2, 0, 0, 1];

/** Opacity only covers the start of a move, never the whole of it. */
const COVER = 0.12;

const curve = (c: Curve = STANDARD) =>
  typeof c === "string" ? c : `cubic-bezier(${c.join(", ")})`;
const offset = (v: Offset | undefined) =>
  v === undefined ? "0" : typeof v === "number" ? `${v}px` : v;
const seconds = (s: number) => `${Math.round(s * 1000)}ms`;
const degrees = (v: number | string) => (typeof v === "number" ? `${v}deg` : v);

const VEIL = {
  across: { to: "right", size: "250% 100%", from: "100% 0", rest: "4% 0" },
  down: { to: "bottom", size: "100% 250%", from: "0 100%", rest: "0 4%" },
} as const;

/** The mask is the same at both ends, so only its position moves. */
function veiled(veil: NonNullable<Look["veil"]>, at: "from" | "rest") {
  const { to, size, [at]: position } = VEIL[veil];
  return [
    `mask-image: linear-gradient(to ${to}, ${MASK_KEEP} 46%, transparent 60%)`,
    "mask-repeat: no-repeat",
    "mask-clip: no-clip",
    `mask-size: ${size}`,
    `mask-position: ${position}`,
  ];
}

function declare(look: Look, reduced: boolean): string[] {
  const out: string[] = [];
  if (look.opacity !== undefined) out.push(`opacity: ${look.opacity}`);
  if (reduced) return out;
  if (look.x !== undefined || look.y !== undefined)
    out.push(`translate: ${offset(look.x)} ${offset(look.y)}`);
  if (look.scale !== undefined)
    out.push(
      `scale: ${typeof look.scale === "object" ? look.scale.join(" ") : look.scale}`,
    );
  if (look.tilt !== undefined) out.push(`rotate: x ${degrees(look.tilt)}`);
  else if (look.rotate !== undefined)
    out.push(`rotate: ${degrees(look.rotate)}`);
  const filters: string[] = [];
  if (look.bright !== undefined) filters.push(`brightness(${look.bright})`);
  if (look.saturate !== undefined) filters.push(`saturate(${look.saturate})`);
  if (look.blur !== undefined) filters.push(`blur(${look.blur}px)`);
  if (filters.length) out.push(`filter: ${filters.join(" ")}`);
  if (look.clip !== undefined) out.push(`clip-path: ${look.clip}`);
  if (look.veil) out.push(...veiled(look.veil, "from"));
  return out;
}

function properties(looks: (Look | undefined)[], reduced: boolean) {
  const used = new Set<string>();
  for (const look of looks) {
    if (!look) continue;
    for (const line of declare(look, reduced)) used.add(line.split(":")[0]!);
  }
  return [...used];
}

const property = (line: string) => line.split(":")[0]!;

const rule = (selector: string, lines: string[]) =>
  lines.length ? `${selector}{${lines.join(";")}}` : "";

interface Place {
  root: string;
  host: string;
  target: string;
}

const below = (outer: string, inner: string) => inner.slice(outer.length + 1);

function gate(place: Place, enter: Enter): string {
  const { root, host, target } = place;
  const played = `${root}[data-play]`;
  const inside = (selector: string) => `${played} ${below(root, selector)}`;
  if (enter.on === "load") return inside(target);
  if (enter.on === "ready")
    return `${inside(target)}:is([data-ready], [data-ready] *)`;
  /*
   * Positive: a section's flip matches its own pieces, never every descendant.
   * Sections nest (the page's view holds the shelf, the shelf the cast): a
   * seen outer one must not open a piece whose own section is still unseen.
   * The exclusion names the piece, not `*`, so a flip still restyles only it.
   */
  if (enter.along === "section") {
    const piece = below(root, target);
    return `${played} [data-section][data-seen] ${piece}:not([data-section]:not([data-seen]) ${piece})`;
  }
  return host === target
    ? `${inside(target)}[data-seen]`
    : `${inside(host)}[data-seen] ${below(host, target)}`;
}

const LEAVING_OUT = ":not([data-leaving], [data-leaving] *)";

/**
 * A piece that waits on its own `data-seen` rests on its own attribute, plus
 * the root's `data-play` (flipped once): the flip restyles that one node.
 */
function heldBy(place: Place, enter: Enter): string | undefined {
  const { root, host, target } = place;
  if (enter.on !== "view" || enter.along === "section" || host !== target)
    return undefined;
  return (
    `${target}:not([data-seen])${LEAVING_OUT}, ` +
    `${root}:not([data-play]) ${below(root, target)}${LEAVING_OUT}`
  );
}

interface Track {
  keyframes: string;
  shorthand: string;
  /** How many animations the shorthand lists. */
  count?: number;
  timeline?: string;
  range?: string;
  gate?: string;
  /** Where the resting `from` holds; defaults to everything the gate misses. */
  held?: string;
  hold?: string[];
  props: string[];
}

function enterTrack(
  place: Place,
  name: string,
  enter: Enter,
  reduced: boolean,
  order = "var(--i, 0)",
  line = 0,
  text = false,
): Track | null {
  const from = declare(enter.from, reduced);
  if (!from.length) return null;
  const duration = reduced ? Math.min(enter.duration, 0.3) : enter.duration;
  /* A budget already bounds the spread, so a long row can sweep through. */
  const at = enter.wrap
    ? `mod(${order}, ${enter.wrap})`
    : text || enter.budget
      ? order
      : `min(${order}, ${STAGGER_CAP - 1})`;
  const wait = seconds(
    reduced ? Math.min(enter.delay ?? 0, 0.3) : (enter.delay ?? 0),
  );
  /* What streams in after the opening began has already waited that long. */
  const parts = [
    enter.on === "load" && enter.delay
      ? `max(0s, ${wait} - var(--late, 0s))`
      : wait,
  ];
  const cued = enter.on === "view";
  const own = cued && enter.along !== "section" && !text;
  if (!own && enter.stagger && enter.budget)
    parts.push(
      `${at} * min(${seconds(enter.stagger)}, ${seconds(enter.budget)} / max(var(--n, 1) - 1, 1))`,
    );
  else if (!own && enter.stagger)
    parts.push(`${at} * ${seconds(enter.stagger)}`);
  if (line) parts.push(`var(--i, 0) * ${seconds(line)}`);
  const gone = enter.beyond ? `(1 - clamp(0, ${enter.beyond}, 1))` : null;
  const paced = (value: string) => {
    const timed = cued ? `${value} * var(--pace, 1)` : value;
    return gone ? `${timed} * ${gone}` : timed;
  };
  const inner =
    parts.length > 1 ? `(${parts.join(" + ")})` : (parts[0] as string);
  /*
   * Held to the score: what has already been open longer waits less. A piece
   * that plays along its section is held too: its section's `--since` says
   * how long the opening had run when the section came into view.
   */
  const floor =
    cued && !reduced && enter.floor !== undefined
      ? `max(0s, ${seconds(enter.floor)} - var(--since, 1000s)) + `
      : "";
  const cue = cued
    ? enter.along === "section"
      ? `${floor}var(--lead, 0s)`
      : `${floor}var(--cue, 0s)`
    : null;
  const delay = cue
    ? `calc(${cue} + ${paced(inner)})`
    : parts.length > 1
      ? `calc(${inner})`
      : inner;
  const span =
    enter.lines && !reduced
      ? `(${seconds(duration)} + var(--lines, 3) * ${seconds(enter.lines)})`
      : seconds(duration);
  const length =
    cued || gone || span !== seconds(duration) ? `calc(${paced(span)})` : span;
  const to = reduced
    ? []
    : [
        ...(enter.from.clip === undefined ? [] : ["clip-path: inset(0 0 0 0)"]),
        ...(enter.from.veil ? veiled(enter.from.veil, "rest") : []),
      ];
  const fades = from.filter((entry) => property(entry) === "opacity");
  const covered = fades.length > 0 && fades.length < from.length;
  const moved = covered
    ? from.filter((entry) => property(entry) !== "opacity")
    : from;
  const main = `${name} ${length} ${curve(enter.ease)} ${delay} backwards`;
  const cover = seconds(reduced ? COVER : (enter.cover ?? COVER));
  const fade = cued || gone ? `calc(${paced(cover)})` : cover;
  return {
    keyframes:
      `@keyframes ${name}{from{${moved.join(";")}}${to.length ? `to{${to.join(";")}}` : ""}}` +
      (covered ? `@keyframes ${name}-o{from{${fades.join(";")}}}` : ""),
    shorthand: covered
      ? `${main}, ${name}-o ${fade} ${curve([0, 0, 1, 1])} ${delay} backwards`
      : main,
    count: covered ? 2 : 1,
    gate: gate(place, enter),
    held: heldBy(place, enter),
    hold: from,
    props: from.map(property),
  };
}

function driftTrack(
  name: string,
  drift: Drift,
  reduced: boolean,
): Track | null {
  if (reduced) return null;
  const to = drift.to ? declare(drift.to, false) : [];
  const from = drift.from ? declare(drift.from, false) : [];
  if (!to.length && !from.length) return null;
  const frames =
    (from.length ? `from{${from.join(";")}}` : "") +
    (to.length ? `to{${to.join(";")}}` : "");
  return {
    keyframes: `@keyframes ${name}{${frames}}`,
    shorthand: `${name} ${curve(drift.ease ?? [0, 0, 1, 1])} both`,
    timeline: drift.on === "view" ? "view(block)" : "scroll(root block)",
    range: `${drift.range[0]} ${drift.range[1]}`,
    props: [...new Set([...from, ...to].map(property))],
  };
}

function trackRules(selector: string, tracks: (Track | null)[]): string {
  const all = tracks.filter((t): t is Track => t !== null);
  if (!all.length) return "";
  const free = all.filter((t) => !t.gate);
  const gated = all.filter((t) => t.gate);
  const open = (track: Track) => all.filter((t) => !t.gate || t === track);

  const each = (list: Track[], value: (track: Track) => string) =>
    list
      .flatMap((track) => Array<string>(track.count ?? 1).fill(value(track)))
      .join(", ");

  const declare = (list: Track[], timelines: boolean) => [
    `animation: ${list.length ? list.map((t) => t.shorthand).join(", ") : "none"}`,
    ...(timelines && list.length
      ? [
          `animation-timeline: ${each(list, (t) => t.timeline ?? "auto")}`,
          `animation-range: ${each(list, (t) => t.range ?? "normal")}`,
        ]
      : []),
  ];
  const emit = (timelines: boolean) => {
    const usable = (list: Track[]) =>
      timelines ? list : list.filter((t) => !t.timeline);
    let css =
      usable(free).length || gated.length
        ? rule(selector, declare(usable(free), timelines))
        : "";
    for (const track of gated)
      css += rule(track.gate!, declare(usable(open(track)), timelines));
    return css;
  };
  const holds = gated
    .map((t) => {
      const later = all
        .slice(all.indexOf(t) + 1)
        .filter((o) => !o.gate)
        .flatMap((o) => o.props);
      const lines = (t.hold ?? []).filter(
        (line) => !later.includes(property(line)),
      );
      return rule(
        t.held ??
          `${selector}:not(${t.gate}, [data-leaving], [data-leaving] *)`,
        lines.map((line) => `${line} !important`),
      );
    })
    .join("");

  const css = all.map((t) => t.keyframes).join("") + holds + emit(false);
  if (!all.some((t) => t.timeline)) return css;
  return `${css}@supports (animation-timeline: view()){${emit(true)}}`;
}

const SOFT = [
  "color",
  "background-color",
  "border-color",
  "outline-color",
  "outline-offset",
  "text-decoration-color",
  "fill",
  "stroke",
  "box-shadow",
];

function stateRules(
  host: string,
  target: string,
  moves: Omit<Moves, "slots" | "text">,
  reduced: boolean,
): string {
  const props = [
    ...new Set([
      ...properties([moves.hover, moves.press], reduced),
      ...(moves.follow?.of ?? []),
    ]),
  ];
  if (!props.length) return "";

  const lead = moves.hover ?? moves.press;
  const rest = moves.rest ??
    moves.follow ?? { duration: lead!.duration * 1.5, ease: lead!.ease };
  const soft = SOFT.filter((p) => !props.includes(p));
  const delayed =
    !reduced &&
    [rest, moves.hover, moves.press].some(
      (beat) => beat?.delay || (beat && "stagger" in beat && beat.stagger),
    );
  const wait = (beat: { delay?: number; stagger?: number }) =>
    beat.stagger
      ? `calc(${seconds(beat.delay ?? 0)} + var(--i, 0) * ${seconds(beat.stagger)})`
      : seconds(beat.delay ?? 0);
  const timing = (
    beat: { duration: number; ease?: Curve; delay?: number; stagger?: number },
    pace: "in" | "out",
  ) => [
    `transition-duration: ${[
      ...props.map(() =>
        seconds(reduced ? Math.min(beat.duration, 0.2) : beat.duration),
      ),
      ...soft.map(() => `var(--soft-${pace})`),
    ].join(", ")}`,
    `transition-timing-function: ${[
      ...props.map(() => curve(beat.ease)),
      ...soft.map(() => "var(--soft-ease)"),
    ].join(", ")}`,
    ...(delayed
      ? [
          `transition-delay: ${[
            ...props.map(() => wait(beat)),
            ...soft.map(() => "0s"),
          ].join(", ")}`,
        ]
      : []),
  ];

  let css = rule(target, [
    `transition-property: ${[...props, ...soft].join(", ")}`,
    ...timing(rest, "out"),
    ...(moves.origin ? [`transform-origin: ${moves.origin}`] : []),
  ]);

  const at = (state: string) =>
    host === target
      ? `${host}${state} `
      : `${host}${state} ${target.slice(host.length + 1)}`;
  const swap = (state: string) => at(state).trim();

  /* A group still landing (`data-arriving`, `arrival.ts`) is not hovered yet. */
  if (moves.hover)
    css += `@media (hover: hover){${rule(
      swap(":hover:not([data-arriving] *)"),
      [...declare(moves.hover, reduced), ...timing(moves.hover, "in")],
    )}}`;
  /*
   * What only a pointer could uncover would be an invisible focus stop. Asked
   * as focus within under the keyboard, not `:has(:focus-visible)`: a `:has()`
   * made every node the page added restyle the whole document.
   */
  if (moves.hover?.opacity !== undefined)
    css += rule(`html[data-keyboard] ${swap(":focus-within")}`, [
      ...declare(moves.hover, reduced),
      ...timing(moves.hover, "in"),
    ]);
  if (moves.press)
    css += rule(swap(":not(:disabled, [aria-disabled='true']):active"), [
      ...declare(moves.press, reduced),
      ...timing(moves.press, "in"),
    ]);
  return css;
}

function leaveRules(
  target: string,
  name: string,
  leave: Leave,
  reduced: boolean,
): string {
  const to = declare(leave.to, reduced);
  if (!to.length) return "";
  const duration = reduced ? Math.min(leave.duration, 0.3) : leave.duration;
  return (
    `@keyframes ${name}{to{${to.join(";")}}}` +
    rule(`${target}[data-leaving]`, [
      `animation: ${name} ${seconds(duration)} ${curve(leave.ease)} forwards`,
      "animation-play-state: running",
      "animation-timeline: auto",
      "pointer-events: none",
    ])
  );
}

function textRules(
  place: Place,
  name: string,
  text: TextMoves,
  reduced: boolean,
): string {
  const { target } = place;
  const unit = text.by === "word" ? "[data-w]" : "[data-c]";
  const order = text.by === "word" ? "var(--w, 0)" : "var(--c, 0)";
  let css = rule(`${target} [data-w], ${target} [data-c]`, [
    "display: inline-block",
  ]);
  if (text.mask && !reduced)
    css += rule(`${target} [data-m]`, [
      "display: inline-block",
      "overflow: clip",
      "padding-block: 0.12em",
      "margin-block: -0.12em",
    ]);
  const inner = { ...place, host: target, target: `${target} ${unit}` };
  css += trackRules(inner.target, [
    enterTrack(
      inner,
      name,
      { ...text.enter, stagger: text.stagger, budget: text.budget },
      reduced,
      order,
      text.line ?? 0,
      true,
    ),
  ]);
  return css;
}

function movesRules(
  place: Place,
  name: string,
  moves: Moves,
  reduced: boolean,
): string {
  const { host, target } = place;
  let css = trackRules(target, [
    moves.enter ? enterTrack(place, name, moves.enter, reduced) : null,
    moves.scroll ? driftTrack(`${name}-d`, moves.scroll, reduced) : null,
  ]);
  css += stateRules(host, target, moves, reduced);
  if (moves.leave)
    css += leaveRules(target, `${name}${LEAVING}`, moves.leave, reduced);
  if (moves.text) css += textRules(place, `${name}-t`, moves.text, reduced);

  for (const [slot, slotMoves] of Object.entries(moves.slots ?? {})) {
    if (!slotMoves) continue;
    css += movesRules(
      { ...place, host: target, target: `${target} ${SLOTS[slot as Slot]}` },
      `${name}-${slot}`,
      slotMoves,
      reduced,
    );
  }
  return css;
}

export function compile<P extends string, S extends string>(
  scope: string,
  choreo: Choreography<P, S>,
): string {
  const root = `[data-choreo="${scope}"]`;
  const groups: [
    string,
    Partial<Record<string, Moves>> | undefined,
    (k: string) => string,
  ][] = [
    ["p", choreo.parts, (k) => `[data-part="${k}"]`],
    ["s", choreo.sections, (k) => `[data-section="${k}"]`],
    ["k", choreo.kinds, (k) => KINDS[k as Kind]],
  ];

  const build = (reduced: boolean) => {
    let css = "";
    for (const [tag, group, select] of groups)
      for (const [key, moves] of Object.entries(group ?? {})) {
        if (!moves) continue;
        const target = `${root} ${select(key)}`;
        css += movesRules(
          { root, host: target, target },
          `c-${scope}-${tag}-${key}${reduced ? "-r" : ""}`,
          moves,
          reduced,
        );
      }
    return css;
  };

  return `@media (prefers-reduced-motion: no-preference){${build(false)}}@media (prefers-reduced-motion: reduce){${build(true)}}`;
}

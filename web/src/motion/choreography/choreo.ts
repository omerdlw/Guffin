export type Bezier = readonly [number, number, number, number];
type Curve = Bezier | `linear(${string})`;

type Offset = number | string;

interface Look {
  x?: Offset;
  y?: Offset;
  scale?: number | string | readonly [number, number];
  rotate?: number | string;
  opacity?: number;
  bright?: number | string;
  saturate?: number | string;
}

interface Beat extends Look {
  duration: number;
  ease?: Curve;
  delay?: number;
}

/** The picture coming up once it is ready (`data-ready`). */
export interface Enter {
  on: "ready";
  from: Look;
  duration: number;
  delay?: number;
  ease?: Curve;
  /** Seconds the opacity takes beside a move; by default only its first beat. */
  cover?: number;
}

interface Drift {
  /** Where the scrubbed move ends; left out, it ends at rest. */
  to?: Look;
  /** Where it starts; left out, it starts at rest. */
  from?: Look;
  range: readonly [string, string];
  on?: "page" | "view";
  ease?: Curve;
}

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
  follow?: Follow;
  scroll?: Drift;
  hover?: Beat;
  press?: Beat;
  rest?: { duration: number; ease?: Curve; delay?: number };
  origin?: string;
  slots?: Partial<Record<Slot, Omit<Moves, "slots">>>;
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
  tab: '[role="tab"]',
  thumb: '[data-slot="thumb"]',
  icon: '[data-slot="icon"]',
  leaf: '[data-slot="leaf"]',
  shade: '[data-slot="shade"]',
  spine: '[data-slot="spine"]',
  folder: '[data-slot="folder"]',
  spill: '[data-slot="spill"]',
} as const;

type Kind = keyof typeof KINDS;
type Slot = keyof typeof SLOTS;

export interface Choreography<P extends string> {
  parts?: Partial<Record<P, Moves>>;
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
  if (look.rotate !== undefined) out.push(`rotate: ${degrees(look.rotate)}`);
  const filters: string[] = [];
  if (look.bright !== undefined) filters.push(`brightness(${look.bright})`);
  if (look.saturate !== undefined) filters.push(`saturate(${look.saturate})`);
  if (filters.length) out.push(`filter: ${filters.join(" ")}`);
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

/** The picture plays once it is ready. */
const gate = ({ target }: Place) =>
  `${target}:is([data-ready], [data-ready] *)`;

interface Track {
  keyframes: string;
  shorthand: string;
  /** How many animations the shorthand lists. */
  count?: number;
  timeline?: string;
  range?: string;
  gate?: string;
  hold?: string[];
  props: string[];
}

function enterTrack(
  place: Place,
  name: string,
  enter: Enter,
  reduced: boolean,
): Track | null {
  const from = declare(enter.from, reduced);
  if (!from.length) return null;
  const duration = seconds(
    reduced ? Math.min(enter.duration, 0.3) : enter.duration,
  );
  const delay = seconds(
    reduced ? Math.min(enter.delay ?? 0, 0.3) : (enter.delay ?? 0),
  );
  const fades = from.filter((entry) => property(entry) === "opacity");
  const covered = fades.length > 0 && fades.length < from.length;
  const moved = covered
    ? from.filter((entry) => property(entry) !== "opacity")
    : from;
  const main = `${name} ${duration} ${curve(enter.ease)} ${delay} backwards`;
  const cover = seconds(reduced ? COVER : (enter.cover ?? COVER));
  return {
    keyframes:
      `@keyframes ${name}{from{${moved.join(";")}}}` +
      (covered ? `@keyframes ${name}-o{from{${fades.join(";")}}}` : ""),
    shorthand: covered
      ? `${main}, ${name}-o ${cover} ${curve([0, 0, 1, 1])} ${delay} backwards`
      : main,
    count: covered ? 2 : 1,
    gate: gate(place),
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
  /* Until it plays, the picture rests where its entrance starts. */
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
        `${selector}:not(${t.gate})`,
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
  moves: Omit<Moves, "slots">,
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
    !reduced && [rest, moves.hover, moves.press].some((beat) => beat?.delay);
  const timing = (
    beat: { duration: number; ease?: Curve; delay?: number },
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
            ...props.map(() => seconds(beat.delay ?? 0)),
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

  if (moves.hover)
    css += `@media (hover: hover){${rule(swap(":hover"), [
      ...declare(moves.hover, reduced),
      ...timing(moves.hover, "in"),
    ])}}`;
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

export function compile<P extends string>(
  scope: string,
  choreo: Choreography<P>,
): string {
  const root = `[data-choreo="${scope}"]`;
  const groups: [
    string,
    Partial<Record<string, Moves>> | undefined,
    (k: string) => string,
  ][] = [
    ["p", choreo.parts, (k) => `[data-part="${k}"]`],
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

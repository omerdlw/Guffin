import type { Choreography, Cue, Enter, Moves, TextMoves } from "./choreo";

/*
 * The score: a page writes when things start relative to each other, and this
 * turns it into plain delays before the stage compiles. The stylesheet stays
 * static; nothing waits at runtime.
 *
 * Names: a part or section by its key (`"title"`), a slot after a dot
 * (`"backdrop.screen"`), a part's split text as `"title.text"`, a mark by its
 * key. Where a part, section and kind share a key, qualify it:
 * `"part:cast"`, `"section:cast"`, `"kind:button"`.
 *
 * Clocks: `load` and `ready` entrances share the opening's clock; entrances in
 * a `scene` share that section's clock; any other in-view entrance is its own.
 * A cue may only point within its clock.
 */

/** Named beats with no length of their own: a downbeat to hang cues on. */
export type Marks = Record<string, Cue>;

/** Today's stagger cap: the eighth item stops adding to a row's spread. */
const SPREAD = 7;

interface Entry {
  name: string;
  enter: Enter;
  clock: string;
  span: number;
  text?: TextMoves;
}

const clockOf = (name: string, enter: Enter) =>
  enter.scene !== undefined
    ? `scene ${enter.scene}`
    : enter.on === "view" && enter.hold === undefined
      ? `view ${name}`
      : "opening";

const spanOf = (enter: Enter, text?: TextMoves) => {
  const stagger = text?.stagger ?? enter.stagger ?? 0;
  const budget = text?.budget ?? enter.budget;
  /* A piece timed by its lines is taken at three: its usual length. */
  return enter.duration + (enter.lines ?? 0) * 3 + (budget ?? stagger * SPREAD);
};

const hasCue = (value: unknown): boolean => {
  if (!value || typeof value !== "object") return false;
  const enter = value as Partial<Enter>;
  if (
    enter.cue !== undefined ||
    enter.scene !== undefined ||
    enter.hold !== undefined
  )
    return true;
  return Object.values(value).some(hasCue);
};

export function resolve<P extends string, S extends string>(
  choreo: Choreography<P, S>,
  marks: Marks = {},
  scope = "stage",
): Choreography<P, S> {
  if (!hasCue(choreo) && !Object.keys(marks).length) return choreo;
  return score(choreo, marks, scope).choreo;
}

/**
 * The whole score: the stage with plain delays, and `at`, which tells when a
 * cue falls on the opening's clock (for what plays outside the stage, such as
 * the dock).
 */
export function score<P extends string, S extends string>(
  choreo: Choreography<P, S>,
  marks: Marks = {},
  scope = "stage",
): { choreo: Choreography<P, S>; at: (cue: Cue) => number } {
  const fail = (message: string): never => {
    throw new Error(`[motion] ${scope}: ${message}`);
  };

  const entries = new Map<string, Entry>();
  const ambiguous = new Set<string>();
  const add = (names: string[], entry: Omit<Entry, "name">) => {
    const [qualified, plain] = names as [string, string];
    entries.set(qualified, { ...entry, name: qualified });
    if (entries.has(plain) || ambiguous.has(plain)) {
      entries.delete(plain);
      ambiguous.add(plain);
    } else entries.set(plain, { ...entry, name: plain });
  };

  const groups = [
    ["part", choreo.parts],
    ["section", choreo.sections],
    ["kind", choreo.kinds],
  ] as const;

  for (const [group, record] of groups)
    for (const [key, moves] of Object.entries(
      (record ?? {}) as Record<string, Moves | undefined>,
    )) {
      if (!moves) continue;
      const at = (suffix = "") => [
        `${group}:${key}${suffix}`,
        `${key}${suffix}`,
      ];
      if (moves.enter)
        add(at(), {
          enter: moves.enter,
          clock: clockOf(key, moves.enter),
          span: spanOf(moves.enter),
        });
      if (moves.text)
        add(at(".text"), {
          enter: moves.text.enter,
          clock: clockOf(`${key}.text`, moves.text.enter),
          span: spanOf(moves.text.enter, moves.text),
          text: moves.text,
        });
      for (const [slot, slotMoves] of Object.entries(moves.slots ?? {}))
        if (slotMoves?.enter)
          add(at(`.${slot}`), {
            enter: slotMoves.enter,
            clock: clockOf(`${key}.${slot}`, slotMoves.enter),
            span: spanOf(slotMoves.enter),
          });
    }

  for (const name of Object.keys(marks))
    if (entries.has(name) || ambiguous.has(name))
      fail(`the mark "${name}" has the name of a role`);

  const starts = new Map<string, number>();
  const clocks = new Map<string, string | null>();
  const visiting: string[] = [];

  const lookup = (name: string) => {
    if (ambiguous.has(name))
      fail(`"${name}" names more than one role; qualify it (part:, section:, kind:)`);
    return entries.get(name);
  };

  /** A cue's start and the clock it is on (null: an absolute mark, any clock). */
  const place = (cue: Cue): [number, string | null] => {
    if (!("with" in cue) && !("after" in cue)) return [cue.at, null];
    const ref = "with" in cue ? cue.with : cue.after;
    const target = lookup(ref);
    if (
      "after" in cue &&
      target?.text &&
      target.text.budget === undefined &&
      target.text.stagger > 0
    )
      fail(
        `"${ref}" is split text without a budget, so when it ends is unknown; give it a budget`,
      );
    const start = time(ref);
    const span = lookup(ref)?.span ?? 0;
    const offset = "with" in cue ? (cue.at ?? 0) * span : span;
    return [start + offset + (cue.gap ?? 0), clocks.get(ref) ?? null];
  };

  function time(name: string): number {
    const known = starts.get(name);
    if (known !== undefined) return known;
    if (visiting.includes(name))
      fail(`a cue loops: ${[...visiting, name].join(" → ")}`);
    const entry = lookup(name);
    const mark = marks[name];
    if (!entry && !mark) fail(`no role or mark is called "${name}"`);
    visiting.push(name);

    let start: number;
    let clock: string | null;
    if (mark) [start, clock] = place(mark);
    else {
      const { enter } = entry!;
      clock = entry!.clock;
      if (enter.hold && enter.cue)
        fail(`"${name}" is both held and cued; a held entrance takes its place from the hold`);
      if (enter.hold && enter.on !== "view")
        fail(`"${name}" is held but plays on ${enter.on}; only in-view entrances are held`);
      if (enter.hold) {
        const [at, on] = place(enter.hold);
        if (on !== null && on !== "opening")
          fail(`"${name}" is held to another clock (${on}); a hold is on the opening`);
        start = at + (enter.delay ?? 0);
      } else if (enter.cue) {
        const [at, on] = place(enter.cue);
        if (on !== null && on !== clock)
          fail(`"${name}" (${clock}) is cued on another clock (${on})`);
        start = at + (enter.delay ?? 0);
      } else start = enter.delay ?? 0;
    }

    visiting.pop();
    starts.set(name, Math.max(0, start));
    clocks.set(name, clock);
    return Math.max(0, start);
  }

  const settled = (name: string, enter: Enter): Enter => {
    if (
      enter.cue === undefined &&
      enter.scene === undefined &&
      enter.hold === undefined
    )
      return enter;
    const { cue, scene, hold, ...rest } = enter;
    if (hold !== undefined) {
      /* Its own delay stays its own; the floor is where the score puts it. */
      const floor = time(name) - (rest.delay ?? 0);
      return { ...rest, floor: Math.max(0, floor) };
    }
    const out: Enter = { ...rest, delay: time(name) };
    if (scene !== undefined) {
      out.on = "view";
      /* The scene's own section leads it: it waits for itself, not an ancestor. */
      if (name === `section:${scene}`) delete out.along;
      else out.along = "section";
    }
    return out;
  };

  const rebuild = (group: string, record: Record<string, Moves | undefined>) =>
    Object.fromEntries(
      Object.entries(record).map(([key, moves]) => {
        if (!moves) return [key, moves];
        const name = (suffix = "") => `${group}:${key}${suffix}`;
        const out: Moves = { ...moves };
        if (moves.enter) out.enter = settled(name(), moves.enter);
        if (moves.text)
          out.text = {
            ...moves.text,
            enter: settled(name(".text"), moves.text.enter),
          };
        if (moves.slots)
          out.slots = Object.fromEntries(
            Object.entries(moves.slots).map(([slot, slotMoves]) => [
              slot,
              slotMoves?.enter
                ? { ...slotMoves, enter: settled(name(`.${slot}`), slotMoves.enter) }
                : slotMoves,
            ]),
          );
        return [key, out];
      }),
    );

  const at = (cue: Cue) => {
    const [start, on] = place(cue);
    if (on !== null && on !== "opening")
      fail(`a beat outside the stage is cued on another clock (${on})`);
    return Math.max(0, start);
  };

  const resolved = {
    ...choreo,
    ...(choreo.parts && {
      parts: rebuild("part", choreo.parts as Record<string, Moves>),
    }),
    ...(choreo.sections && {
      sections: rebuild("section", choreo.sections as Record<string, Moves>),
    }),
    ...(choreo.kinds && {
      kinds: rebuild("kind", choreo.kinds as Record<string, Moves>),
    }),
  } as Choreography<P, S>;
  return { choreo: resolved, at };
}

/** The sections a stage's scenes play in: each needs its own start. */
export function scenes(choreo: Choreography<string, string> | undefined) {
  const found = new Set<string>();
  const walk = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    const scene = (value as Partial<Enter>).scene;
    if (typeof scene === "string") found.add(scene);
    for (const inner of Object.values(value)) walk(inner);
  };
  walk(choreo);
  return [...found];
}

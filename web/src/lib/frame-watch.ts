/**
 * A running record of how the site draws, in development, always on.
 *
 * `npm run dev` writes it to `web/frames.log` (scripts/frames-collector.mjs):
 * browse freely, then read the file. Started some other way, the lines go to
 * the console instead. Every line carries the time and the page it happened on:
 *  - `load`: a full page load, with time to first byte, DOM ready, load and the
 *    largest paint;
 *  - `nav`: a move between pages, with when the new address took and when the
 *    page settled, and the long frames on the way;
 *  - `frame`: every long animation frame (Chrome's Long Animation Frames API),
 *    with each script in it, how long it ran and how much of that was spent
 *    forcing style and layout;
 *  - `scroll`: at the end of each scroll, how many frames it drew, how many
 *    came late and the worst one;
 *  - `layout`: a read of size or position (getBoundingClientRect, offsetWidth,
 *    scrollTop…) that made the browser lay the page out first and took 3ms or
 *    more, with the element and the code that asked;
 *  - `page`: the tab was hidden or shown, so a quiet stretch reads as such.
 *
 * Lines are sent one batch at a time; a batch the collector does not take is
 * kept and sent again, and the console says so once.
 */

const SINK = process.env.NEXT_PUBLIC_FRAMES_URL;
const FLUSH_MS = 1000;
const SCROLL_REST_MS = 250;
/** A frame this much longer than the screen's own is late. */
const LATE = 1.5;
/** A move between pages has settled after this long with no long frame. */
const NAV_QUIET_MS = 1500;
/** A move between pages is reported by now, settled or not. */
const NAV_MOST_MS = 8000;
/** The largest paint is reported this long after load, or at the first move. */
const LCP_WAIT_MS = 5000;
/** A layout read this slow gets a line of its own. */
const LAYOUT_LINE_MS = 3;
/** A layout read this slow counts toward a move's forced layout. */
const LAYOUT_COUNT_MS = 0.5;
/** A batch stays under this, so a beacon on the way out is taken whole. */
const MOST_BATCH = 48_000;

interface ScriptTiming {
  duration: number;
  forcedStyleAndLayoutDuration: number;
  invoker: string;
  sourceCharPosition: number;
  sourceFunctionName: string;
  sourceURL: string;
}

interface LongFrame extends PerformanceEntry {
  blockingDuration: number;
  renderStart: number;
  scripts: ScriptTiming[];
  styleAndLayoutStart: number;
}

interface Move {
  from: string;
  to: string;
  kind: string;
  at: number;
  landedAt: number | null;
  frames: LongFrame[];
  layoutMs: number;
  layoutReads: number;
  quietSince: number;
}

const round = (ms: number) => Math.round(ms);
const here = () => location.pathname + location.search;

let queue: string[] = [];
let sending = false;
let warned = false;

/** Takes the oldest lines off the queue, up to one batch. */
function batch(): string[] {
  let size = 0;
  let count = 0;
  while (count < queue.length) {
    size += queue[count]!.length + 1;
    if (count && size > MOST_BATCH) break;
    count += 1;
  }
  return queue.splice(0, count);
}

function flush(leaving = false) {
  if (!SINK || !queue.length) return;
  if (leaving) {
    while (queue.length) {
      const lines = batch();
      if (!navigator.sendBeacon(SINK, lines.join("\n") + "\n")) {
        queue.unshift(...lines);
        return;
      }
    }
    return;
  }
  if (sending) return;
  sending = true;
  const lines = batch();
  fetch(SINK, {
    body: lines.join("\n") + "\n",
    method: "POST",
    mode: "no-cors",
  })
    .then(() => {
      if (warned) console.info("[frames] collector reached again");
      warned = false;
    })
    .catch((error: unknown) => {
      queue.unshift(...lines);
      if (!warned)
        console.warn(
          `[frames] could not reach the collector at ${SINK}, keeping` +
            ` ${queue.length} lines to send again (${String(error)})`,
        );
      warned = true;
    })
    .finally(() => {
      sending = false;
    });
}

function write(kind: string, text: string) {
  const time = new Date().toISOString().slice(11, 23);
  const line = `${time} ${kind.padEnd(6)} ${here()}  ${text}`;
  if (!SINK) {
    console.info(`[frames] ${line}`);
    return;
  }
  queue.push(line);
}

function where(script: ScriptTiming): string {
  const name = script.sourceFunctionName || "anonymous";
  const file = script.sourceURL || "(inline)";
  return `${name} @ ${file}:${script.sourceCharPosition}`;
}

function describe(entry: LongFrame): string {
  const end = entry.startTime + entry.duration;
  const layout =
    entry.styleAndLayoutStart > 0 ? end - entry.styleAndLayoutStart : 0;
  const render = entry.renderStart > 0 ? end - entry.renderStart : 0;
  const scripts = entry.scripts
    .toSorted((a, b) => b.duration - a.duration)
    .map((script) => {
      const forced = round(script.forcedStyleAndLayoutDuration);
      return (
        `${where(script)} ${round(script.duration)}ms` +
        (forced ? ` (forced layout ${forced}ms)` : "") +
        ` [${script.invoker}]`
      );
    });
  return (
    `${round(entry.duration)}ms at ${round(entry.startTime)}ms` +
    ` (blocking ${round(entry.blockingDuration)}ms, render ${round(render)}ms,` +
    ` style+layout ${round(layout)}ms)` +
    (scripts.length ? ` | ${scripts.join(" | ")}` : " | no script over 5ms")
  );
}

/* ---- moves between pages ---- */

let move: Move | null = null;

function finishMove(now: number) {
  if (!move) return;
  const { frames } = move;
  const longest = frames.reduce((most, f) => Math.max(most, f.duration), 0);
  const blocking = frames.reduce((sum, f) => sum + f.blockingDuration, 0);
  write(
    "nav",
    `${move.from} -> ${move.to} (${move.kind}): address at ` +
      (move.landedAt === null
        ? "never"
        : `${round(move.landedAt - move.at)}ms`) +
      `, settled at ${round(Math.min(now, move.quietSince) - move.at)}ms,` +
      ` ${frames.length} long frames, longest ${round(longest)}ms,` +
      ` blocking ${round(blocking)}ms in all,` +
      ` forced layout ${round(move.layoutMs)}ms in ${move.layoutReads} reads`,
  );
  move = null;
}

function followMove() {
  const now = performance.now();
  if (!move) return;
  if (move.landedAt === null && here() === move.to) {
    move.landedAt = now;
    move.quietSince = now;
  }
  const quiet = move.landedAt !== null && now - move.quietSince >= NAV_QUIET_MS;
  if (quiet || now - move.at >= NAV_MOST_MS) {
    finishMove(now);
    return;
  }
  requestAnimationFrame(followMove);
}

/** Next calls this as a move between pages starts (instrumentation-client). */
export function noteMove(url: string, kind: string): void {
  if (typeof window === "undefined") return;
  if (move) finishMove(performance.now());
  reportLcp();
  const to = new URL(url, location.href);
  move = {
    at: performance.now(),
    frames: [],
    from: here(),
    kind,
    layoutMs: 0,
    layoutReads: 0,
    landedAt: null,
    quietSince: Infinity,
    to: to.pathname + to.search,
  };
  requestAnimationFrame(followMove);
}

/* ---- full loads ---- */

let lcp = 0;
let lcpDone = false;

function reportLcp() {
  if (lcpDone) return;
  lcpDone = true;
  if (lcp) write("load", `largest paint ${round(lcp)}ms`);
}

function watchLoad() {
  const report = () => {
    const [nav] = performance.getEntriesByType(
      "navigation",
    ) as PerformanceNavigationTiming[];
    write(
      "load",
      `${innerWidth}x${innerHeight}@${devicePixelRatio}x` +
        (nav
          ? `, first byte ${round(nav.responseStart)}ms,` +
            ` DOM ready ${round(nav.domContentLoadedEventEnd)}ms,` +
            ` load ${round(nav.loadEventEnd || performance.now())}ms`
          : ""),
    );
  };
  if (document.readyState === "complete") setTimeout(report);
  else addEventListener("load", () => setTimeout(report), { once: true });

  if (
    PerformanceObserver.supportedEntryTypes.includes("largest-contentful-paint")
  ) {
    new PerformanceObserver((list) => {
      const last = list.getEntries().at(-1);
      if (last) lcp = last.startTime;
    }).observe({ buffered: true, type: "largest-contentful-paint" });
    setTimeout(reportLcp, LCP_WAIT_MS);
  }
}

/* ---- long frames ---- */

function watchLongFrames() {
  if (!PerformanceObserver.supportedEntryTypes.includes("long-animation-frame"))
    return;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as LongFrame[]) {
      write("frame", describe(entry));
      if (move && entry.startTime + entry.duration >= move.at) {
        move.frames.push(entry);
        if (move.landedAt !== null)
          move.quietSince = entry.startTime + entry.duration;
      }
    }
  }).observe({ buffered: true, type: "long-animation-frame" });
}

/* ---- scrolls ---- */

function watchScrolls() {
  let deltas: number[] = [];
  let last = 0;
  let began = 0;
  let restAt = 0;
  let raf = 0;

  const report = () => {
    if (deltas.length < 3) return;
    const sorted = deltas.toSorted((a, b) => a - b);
    /* The screen's own frame: the quick end of what this scroll drew. */
    const screen = sorted[Math.floor(sorted.length * 0.1)]!;
    const late = deltas.filter((d) => d > screen * LATE);
    const dropped = late.reduce(
      (sum, d) => sum + Math.max(0, Math.round(d / screen) - 1),
      0,
    );
    write(
      "scroll",
      `${round(performance.now() - began)}ms: ${deltas.length} frames` +
        ` at ~${round(1000 / screen)}Hz, ${late.length} late (~${dropped} dropped),` +
        ` worst ${round(sorted.at(-1)!)}ms, at y=${round(scrollY)}`,
    );
  };

  const tick = (now: number) => {
    if (last) deltas.push(now - last);
    last = now;
    if (performance.now() < restAt) {
      raf = requestAnimationFrame(tick);
      return;
    }
    raf = 0;
    report();
  };

  addEventListener(
    "scroll",
    () => {
      restAt = performance.now() + SCROLL_REST_MS;
      if (raf) return;
      deltas = [];
      last = 0;
      began = performance.now();
      raf = requestAnimationFrame(tick);
    },
    { capture: true, passive: true },
  );
}

/* ---- layout reads ---- */

function named(target: unknown): string {
  if (!(target instanceof Element))
    return target instanceof Range
      ? "range"
      : target instanceof Document
        ? "document"
        : "?";
  const slot = target.getAttribute("data-slot");
  const kind = target.classList[0];
  return (
    target.tagName.toLowerCase() +
    (target.id ? `#${target.id}` : "") +
    (kind ? `.${kind}` : "") +
    (slot ? `[data-slot=${slot}]` : "")
  );
}

/** The few calls that asked, as `function (file:line:column)`, outermost last. */
function caller(): string {
  /*
   * The first three are this file's own (caller, noteRead, the wrapped
   * read): bundled, they carry no "frame-watch" in their name to drop by.
   */
  const stack = new Error().stack?.split("\n").slice(4) ?? [];
  return stack
    .filter((line) => !line.includes("frame-watch"))
    .slice(0, 5)
    .map((line) => {
      const call = line.trim().replace(/^at /, "");
      const place = /\(?([^()\s]+):(\d+):(\d+)\)?$/.exec(call);
      if (!place) return call;
      const open = call.lastIndexOf("(");
      const name = (open > 0 ? call.slice(0, open).trim() : "") || "anonymous";
      const file = place[1]!.split("/").at(-1)!.split("?")[0];
      return `${name} (${file}:${place[2]}:${place[3]})`;
    })
    .join(" < ");
}

function noteRead(api: string, target: unknown, ms: number) {
  if (ms < LAYOUT_COUNT_MS) return;
  if (move) {
    move.layoutMs += ms;
    move.layoutReads += 1;
  }
  if (ms >= LAYOUT_LINE_MS)
    write("layout", `${round(ms)}ms ${api} on ${named(target)} | ${caller()}`);
}

/**
 * Times every read that can make the browser lay the page out. Only the first
 * read after a change pays; the rest are cheap and leave no line.
 */
function watchLayoutReads() {
  const methods: [object, string][] = [
    [Element.prototype, "getBoundingClientRect"],
    [Element.prototype, "getClientRects"],
    [Range.prototype, "getBoundingClientRect"],
    [Range.prototype, "getClientRects"],
    /* What lies under the pointer is found on a laid-out page too. */
    [Document.prototype, "elementFromPoint"],
    [Document.prototype, "elementsFromPoint"],
  ];
  for (const [owner, name] of methods) {
    const original = (owner as Record<string, unknown>)[name];
    if (typeof original !== "function") continue;
    Object.defineProperty(owner, name, {
      configurable: true,
      value: function (this: unknown, ...args: unknown[]) {
        const start = performance.now();
        const result: unknown = original.apply(this, args);
        noteRead(name, this, performance.now() - start);
        return result;
      },
      writable: true,
    });
  }
  const getters: [object, string[]][] = [
    [
      HTMLElement.prototype,
      ["offsetWidth", "offsetHeight", "offsetTop", "offsetLeft"],
    ],
    [
      Element.prototype,
      [
        "clientWidth",
        "clientHeight",
        "clientTop",
        "clientLeft",
        "scrollWidth",
        "scrollHeight",
        "scrollTop",
        "scrollLeft",
      ],
    ],
  ];
  for (const [owner, names] of getters)
    for (const name of names) {
      const own = Object.getOwnPropertyDescriptor(owner, name);
      const read = own?.get;
      if (!own?.configurable || !read) continue;
      Object.defineProperty(owner, name, {
        ...own,
        get(this: unknown) {
          const start = performance.now();
          const value: unknown = read.call(this);
          noteRead(name, this, performance.now() - start);
          return value;
        },
      });
    }
}

let watching = false;

export function watchFrames(): void {
  if (typeof window === "undefined" || watching) return;
  watching = true;
  console.info(
    SINK
      ? "[frames] recording to web/frames.log"
      : "[frames] recording to the console (start with npm run dev for the file)",
  );
  write("open", navigator.userAgent);
  watchLoad();
  watchLongFrames();
  watchScrolls();
  watchLayoutReads();
  addEventListener("visibilitychange", () =>
    write("page", document.hidden ? "hidden" : "shown"),
  );
  if (SINK) {
    setInterval(() => flush(), FLUSH_MS);
    addEventListener("pagehide", () => {
      finishMove(performance.now());
      reportLcp();
      flush(true);
    });
  }
}

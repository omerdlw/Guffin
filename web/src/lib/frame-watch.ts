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
 *    came late and the worst one.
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
  quietSince: number;
}

const round = (ms: number) => Math.round(ms);
const here = () => location.pathname + location.search;

let queue: string[] = [];

function flush(leaving = false) {
  if (!queue.length || !SINK) return;
  const body = queue.join("\n") + "\n";
  queue = [];
  if (leaving && navigator.sendBeacon(SINK, body)) return;
  void fetch(SINK, {
    body,
    keepalive: true,
    method: "POST",
    mode: "no-cors",
  }).catch(() => {});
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
      ` blocking ${round(blocking)}ms in all`,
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

export function watchFrames(): void {
  if (typeof window === "undefined") return;
  console.info(
    SINK
      ? "[frames] recording to web/frames.log"
      : "[frames] recording to the console (start with npm run dev for the file)",
  );
  write("open", navigator.userAgent);
  watchLoad();
  watchLongFrames();
  watchScrolls();
  if (SINK) {
    setInterval(flush, FLUSH_MS);
    addEventListener("pagehide", () => {
      finishMove(performance.now());
      reportLcp();
      flush(true);
    });
  }
}

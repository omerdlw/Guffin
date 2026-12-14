/**
 * Which frames the page dropped, and what held them. Development only, and only
 * when asked: open any page with `?frames` (remembered until `?frames=off`).
 *
 * Two reports land in the console:
 *  - every long animation frame (Chrome's Long Animation Frames API), on one
 *    line with its slowest scripts, how long each took and how much of that
 *    was spent forcing style and layout;
 *  - at the end of each scroll, how many frames it drew, how many came late and
 *    the worst one.
 */

const KEY = "guffin:frames";
const SCROLL_REST_MS = 250;
/** A frame this much longer than the screen's own is late. */
const LATE = 1.5;
/** The slowest scripts named for each long frame. */
const TOP_SCRIPTS = 4;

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

const round = (ms: number) => Math.round(ms);

function asked(): boolean {
  try {
    const flag = new URLSearchParams(location.search).get("frames");
    if (flag === "off") localStorage.removeItem(KEY);
    else if (flag !== null) localStorage.setItem(KEY, "1");
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function where(script: ScriptTiming): string {
  const file = script.sourceURL.split("/").pop()?.split("?")[0] || "(inline)";
  const name = script.sourceFunctionName || "anonymous";
  return `${name} @ ${file}:${script.sourceCharPosition}`;
}

function watchLongFrames() {
  if (!PerformanceObserver.supportedEntryTypes.includes("long-animation-frame"))
    return;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as LongFrame[]) {
      const end = entry.startTime + entry.duration;
      const layout =
        entry.styleAndLayoutStart > 0 ? end - entry.styleAndLayoutStart : 0;
      const render = entry.renderStart > 0 ? end - entry.renderStart : 0;
      /* One plain line: forwarded dev logs keep text, not groups or tables. */
      const scripts = entry.scripts
        .toSorted((a, b) => b.duration - a.duration)
        .slice(0, TOP_SCRIPTS)
        .map((script) => {
          const layoutMs = round(script.forcedStyleAndLayoutDuration);
          return (
            `${where(script)} ${round(script.duration)}ms` +
            (layoutMs ? ` (forced layout ${layoutMs}ms)` : "") +
            ` [${script.invoker}]`
          );
        });
      console.info(
        `[frames] ${round(entry.duration)}ms frame at ${round(entry.startTime)}ms` +
          ` (blocking ${round(entry.blockingDuration)}ms, render ${round(render)}ms, style+layout ${round(layout)}ms)` +
          (scripts.length
            ? ` | ${scripts.join(" | ")}`
            : " | no script over 5ms"),
      );
    }
  }).observe({ buffered: true, type: "long-animation-frame" });
}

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
    const worst = sorted.at(-1)!;
    const line =
      `[frames] scroll ${round(performance.now() - began)}ms: ${deltas.length} frames` +
      ` at ~${round(1000 / screen)}Hz, ${late.length} late (~${dropped} dropped), worst ${round(worst)}ms`;
    (late.length ? console.warn : console.info)(line);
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
  if (typeof window === "undefined" || !asked()) return;
  console.info(
    "[frames] watching long frames and scrolls; open with ?frames=off to stop",
  );
  watchLongFrames();
  watchScrolls();
}

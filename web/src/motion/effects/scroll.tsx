"use client";

import { useEffect } from "react";
import { REDUCED_MOTION_QUERY } from "@/motion/core/engine";
import { useEngine } from "@/motion/core/react";
import { createInertia, INERTIA } from "@/motion/effects/inertia";

const UNITS: Readonly<Record<number, number>> = { 1: 16, 2: 800 };
/** A pause this long ends a run of wheel events: the next run is judged anew. */
const GESTURE_MS = 240;
/** The longest frame the glide steps over: a stall does not become a jump. */
const LONGEST_STEP = 1 / 30;
/** The step a glide's first frame takes when its clock has not moved yet. */
const FIRST_STEP = 1 / 60;
/** Further than this from what we wrote, someone else moved the page. */
const DRIFT_PX = 1;

/*
 * A mouse wheel turns in notches; a trackpad or a free-spinning wheel sends a
 * stream of small, uneven pixel steps with its own momentum. Those already
 * scroll smoothly on the compositor, off the main thread: taking them over
 * would only add lag and let every busy frame show as a stutter.
 */
const notched = (event: WheelEvent): boolean => {
  if (event.deltaMode !== 0) return true;
  const legacy = (event as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY;
  if (typeof legacy === "number" && legacy !== 0)
    return legacy % 120 === 0 && Math.abs(event.deltaY) >= 50;
  return Number.isInteger(event.deltaY) && Math.abs(event.deltaY) >= 50;
};

const scrollsIn = (node: Element, down: boolean): boolean => {
  const { overflowY } = getComputedStyle(node);
  if (!/(auto|scroll|overlay)/.test(overflowY)) return false;
  if (node.scrollHeight <= node.clientHeight + 1) return false;
  return down
    ? node.scrollTop + node.clientHeight < node.scrollHeight - 1
    : node.scrollTop > 0;
};

const insideScroller = (start: EventTarget | null, down: boolean): boolean => {
  for (
    let node = start instanceof Element ? start : null;
    node && node !== document.documentElement && node !== document.body;
    node = node.parentElement
  )
    if (scrollsIn(node, down)) return true;
  return false;
};

/**
 * The wheel moves the page by less and lets it arrive: a lighter, steadier
 * scroll. Anything that is not a plain wheel over the page is left alone.
 *
 * The arrival is our own: notches move a target, and one rAF loop, alive only
 * while the page is on its way, writes the spring's position once a frame
 * (`inertia.ts`). The page's scroll position stays the truth, so scroll
 * timelines, sticky and observers see an ordinary scroll. Any scroll the loop
 * did not write (keys, the scrollbar, an anchor, find-in-page, focus, code)
 * ends the glide where the page stands.
 */
export function SteadyScroll(): null {
  const engine = useEngine();
  useEffect(() => {
    const quiet = window.matchMedia(REDUCED_MOTION_QUERY);
    const touch = window.matchMedia("(pointer: coarse)");
    // the current run of wheel events, and whether it is a notched wheel's
    let runAt = -Infinity;
    let runNotched = false;

    let reach = 0;
    const measure = () => {
      reach = Math.max(0, engine.extent.get() - engine.viewport.get().height);
    };
    measure();
    const stopExtent = engine.extent.subscribe(measure);
    const stopViewport = engine.viewport.subscribe(measure);

    const inertia = createInertia(INERTIA, window.scrollY);
    let frame = 0;
    let lastAt = 0;
    let written = window.scrollY;

    const stop = () => {
      if (!frame) return;
      cancelAnimationFrame(frame);
      frame = 0;
      inertia.resync(window.scrollY);
    };

    const tick = (now: number) => {
      frame = 0;
      const at = window.scrollY;
      if (
        Math.abs(at - written) > DRIFT_PX ||
        document.body.style.overflow === "hidden"
      ) {
        inertia.resync(at);
        return;
      }
      /* The first frame after a notch may carry a stamp older than the notch:
       * step it a frame's length anyway, so the page moves on that frame. */
      const elapsed = (now - lastAt) / 1000;
      const dt = Math.min(LONGEST_STEP, elapsed > 0 ? elapsed : FIRST_STEP);
      lastAt = now;
      const { y, moving } = inertia.step(dt, reach);
      window.scrollTo({ top: y, behavior: "instant" });
      written = window.scrollY;
      if (moving) frame = requestAnimationFrame(tick);
    };

    const glide = () => {
      if (frame) return;
      lastAt = performance.now();
      written = window.scrollY;
      frame = requestAnimationFrame(tick);
    };

    /*
     * Whether the page itself may take this run. Asked once a run, and again
     * only if the wheel turns the other way: each question reads computed
     * style, and on a page this size one forced style pass costs a frame.
     */
    let runFree = false;
    let runDown = true;
    const free = (event: WheelEvent) =>
      !quiet.matches &&
      !touch.matches &&
      document.body.style.overflow !== "hidden" &&
      getComputedStyle(document.body).overflowY !== "hidden" &&
      getComputedStyle(document.documentElement).overflowY !== "hidden" &&
      !document.querySelector("[role='dialog'], [aria-modal='true']") &&
      !insideScroller(event.target, event.deltaY > 0);

    const wheel = (event: WheelEvent) => {
      const now = performance.now();
      const down = event.deltaY > 0;
      if (now - runAt > GESTURE_MS) {
        runNotched = notched(event);
        runFree = runNotched && free(event);
        runDown = down;
      } else if (runNotched && down !== runDown) {
        runFree = free(event);
        runDown = down;
      }
      runAt = now;
      if (
        !runNotched ||
        !runFree ||
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
      ) {
        stop();
        return;
      }
      event.preventDefault();
      const unit = UNITS[event.deltaMode] ?? 1;
      inertia.push(event.deltaY * unit, frame ? inertia.y : window.scrollY, reach);
      glide();
    };

    /* A hand on the keys, the pointer or the screen takes the page back. */
    const hand = () => stop();
    const quietly = { passive: true } as const;

    window.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", hand);
    window.addEventListener("pointerdown", hand, quietly);
    window.addEventListener("touchstart", hand, quietly);
    window.addEventListener("focusin", hand);
    return () => {
      stop();
      stopExtent();
      stopViewport();
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", hand);
      window.removeEventListener("pointerdown", hand);
      window.removeEventListener("touchstart", hand);
      window.removeEventListener("focusin", hand);
    };
  }, [engine]);

  return null;
}

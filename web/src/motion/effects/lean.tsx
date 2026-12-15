"use client";

import { useEffect } from "react";
import { FINE_POINTER, REDUCED_MOTION_QUERY } from "@/motion/core/engine";

const CARD = '[data-choreo="home"] [data-kind="media"]';

/** Writes where the pointer is on a poster (-1..1) for the tilt and the sheen (home.css reads it). */
export function Lean(): null {
  useEffect(() => {
    const fine = matchMedia(FINE_POINTER);
    const calm = matchMedia(REDUCED_MOTION_QUERY);
    if (!fine.matches || calm.matches) return;

    let card: HTMLElement | null = null;
    let frame = 0;
    let pointer: [number, number] = [0, 0];

    const reset = (element: HTMLElement | null) => {
      element?.style.removeProperty("--tx");
      element?.style.removeProperty("--ty");
    };
    /* One read and one write a frame, however many moves the frame holds. */
    const write = () => {
      frame = 0;
      if (!card) return;
      const box = card.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return;
      const x = ((pointer[0] - box.left) / box.width) * 2 - 1;
      const y = ((pointer[1] - box.top) / box.height) * 2 - 1;
      card.style.setProperty("--tx", x.toFixed(3));
      card.style.setProperty("--ty", y.toFixed(3));
    };
    const move = (event: PointerEvent) => {
      const next =
        (event.target as Element | null)?.closest<HTMLElement>(CARD) ?? null;
      if (next !== card) {
        reset(card);
        card = next;
      }
      if (!card) return;
      pointer = [event.clientX, event.clientY];
      if (!frame) frame = requestAnimationFrame(write);
    };
    const leave = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      reset(card);
      card = null;
    };

    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    return () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
      leave();
    };
  }, []);

  return null;
}

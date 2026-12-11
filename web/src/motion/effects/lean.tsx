"use client";

import { useEffect } from "react";

const CARD = '[data-choreo="home"] [data-kind="media"]';

/** Writes where the pointer is on a poster (-1..1) for the tilt and the sheen (home.css reads it). */
export function Lean(): null {
  useEffect(() => {
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    if (!fine.matches || calm.matches) return;

    let card: HTMLElement | null = null;
    let frame = 0;
    let at: [number, number] = [0, 0];

    const reset = (element: HTMLElement | null) => {
      element?.style.removeProperty("--tx");
      element?.style.removeProperty("--ty");
    };
    const write = () => {
      frame = 0;
      if (!card) return;
      card.style.setProperty("--tx", at[0].toFixed(3));
      card.style.setProperty("--ty", at[1].toFixed(3));
    };
    const move = (event: PointerEvent) => {
      const next =
        (event.target as Element | null)?.closest<HTMLElement>(CARD) ?? null;
      if (next !== card) {
        reset(card);
        card = next;
      }
      if (!card) return;
      const box = card.getBoundingClientRect();
      at = [
        ((event.clientX - box.left) / box.width) * 2 - 1,
        ((event.clientY - box.top) / box.height) * 2 - 1,
      ];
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

"use client";

import {
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useRef,
} from "react";
import {
  animate,
  motion,
  type MotionValue,
  useMotionValue,
  useSpring,
  useTransform,
} from "motion/react";
import { glare } from "@/design/tokens/colour";
import { cn } from "@/design/tokens/recipe";
import { feel } from "@/motion/core/math";
import { FINE_POINTER } from "@/motion/core/engine";
import { layoutBox } from "@/motion/core/layout-box";
import { cursorProps } from "./cursor-props";

interface TiltLight {
  glow: MotionValue<number>;
  x: MotionValue<number>;
  y: MotionValue<number>;
}

const TILT_LEAN = 9;

const TILT_GLARE_RADIUS = 560;

const SPRING = {
  type: "spring",
  ...feel({ duration: 0.786, bounce: 0.14 }),
  mass: 1,
} as const;

const GLOW_EASE = [0.36, 0.08, 0.08, 1] as const;

export function Tilt({
  children,
  className,
  frameClassName,
}: {
  children: ReactNode | ((light: TiltLight) => ReactNode);
  className?: string;
  frameClassName?: string;
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const glow = useMotionValue(0);
  const sx = useSpring(x, SPRING);
  const sy = useSpring(y, SPRING);
  const rotateY = useTransform(sx, [-0.5, 0.5], [-TILT_LEAN, TILT_LEAN]);
  const rotateX = useTransform(sy, [-0.5, 0.5], [TILT_LEAN, -TILT_LEAN]);
  const gx = useTransform(sx, [-0.5, 0.5], [0, 100]);
  const gy = useTransform(sy, [-0.5, 0.5], [0, 100]);
  const size = useRef({ height: 0, width: 0 });
  const glareX = useTransform(
    sx,
    (v) => (v + 0.5) * size.current.width - TILT_GLARE_RADIUS,
  );
  const glareY = useTransform(
    sy,
    (v) => (v + 0.5) * size.current.height - TILT_GLARE_RADIUS,
  );

  const measure = (element: HTMLElement) => {
    const box = element.getBoundingClientRect();
    size.current = { height: box.height, width: box.width };
    return box;
  };
  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse") return;
    const box = measure(event.currentTarget);
    x.set((event.clientX - box.left) / box.width - 0.5);
    y.set((event.clientY - box.top) / box.height - 0.5);
  };
  const onEnter = (event: ReactPointerEvent<HTMLDivElement>) => {
    measure(event.currentTarget);
    animate(glow, 1, { duration: 0.809, ease: GLOW_EASE });
  };
  const onLeave = () => {
    x.set(0);
    y.set(0);
    animate(glow, 0, { duration: 1.309, ease: GLOW_EASE });
  };

  return (
    <div
      className={cn("rounded-sheet perspective-[1400px]", className)}
      {...cursorProps({ mode: "card", label: "" })}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      onPointerMove={onMove}
    >
      <motion.div
        className={cn("relative w-full rounded-sheet", frameClassName)}
        style={{ rotateX, rotateY }}
      >
        {typeof children === "function"
          ? children({ glow, x: gx, y: gy })
          : children}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
          style={{ opacity: glow }}
        >
          <motion.div
            className="absolute top-0 left-0"
            style={{
              background: `radial-gradient(circle closest-side, ${glare(0.18)}, transparent 55%)`,
              height: TILT_GLARE_RADIUS * 2,
              width: TILT_GLARE_RADIUS * 2,
              x: glareX,
              y: glareY,
            }}
          />
        </motion.div>
      </motion.div>
    </div>
  );
}

const TILT_REFERENCE = 280;

const CARD = ".cine-card";
const FRAME = "[data-slot='frame']";

export function CardTilt(): null {
  useEffect(() => {
    const fine = matchMedia(FINE_POINTER);
    let frame: HTMLElement | null = null;
    let raf = 0;
    let tilt = { x: 0, y: 0 };

    const rest = (element: HTMLElement | null) => {
      element?.style.removeProperty("--tilt-x");
      element?.style.removeProperty("--tilt-y");
    };

    const draw = () => {
      raf = 0;
      if (!frame) return;
      frame.style.setProperty("--tilt-x", tilt.x.toFixed(3));
      frame.style.setProperty("--tilt-y", tilt.y.toFixed(3));
    };

    const onMove = (event: PointerEvent) => {
      if (!fine.matches || event.pointerType !== "mouse") return;
      const card = (event.target as Element | null)?.closest<HTMLElement>(CARD);
      const next = card?.querySelector<HTMLElement>(FRAME) ?? null;
      if (next !== frame) {
        rest(frame);
        frame = next;
      }
      if (!frame) return;
      /*
       * Measured as the pointer moves, where the last tilt is already laid
       * out; measured in the frame, after other writers, the same read lays
       * the page out again on every move. The box is the untilted one: the
       * tilted rect moves with the tilt, and a corner would chase itself.
       */
      const box = layoutBox(frame);
      if (box.width === 0 || box.height === 0) return;
      /*
       * A fixed angle swings a wide card's corners much further than a small
       * one's, so the lean falls with size: past TILT_REFERENCE the card
       * leans less in proportion, and the corners travel about the same.
       */
      const calm = Math.min(
        1,
        TILT_REFERENCE / Math.max(box.width, box.height),
      );
      tilt = {
        x:
          calm *
          Math.max(
            -0.5,
            Math.min(0.5, (event.clientX - box.left) / box.width - 0.5),
          ),
        y:
          calm *
          Math.max(
            -0.5,
            Math.min(0.5, (event.clientY - box.top) / box.height - 0.5),
          ),
      };
      if (!raf) raf = requestAnimationFrame(draw);
    };

    const onLeave = (event: PointerEvent) => {
      if (!frame) return;
      const to = event.relatedTarget as Element | null;
      if (to && frame.closest(CARD)?.contains(to)) return;
      rest(frame);
      frame = null;
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerout", onLeave, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      rest(frame);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerout", onLeave);
    };
  }, []);

  return null;
}

"use client";

import {
  createContext,
  type JSX,
  type ReactNode,
  use,
  useEffect,
  useRef,
  useState,
} from "react";
import { extractPaletteFromImage } from "@omerdlw/base-framework/ambient";
import "./glow.css";

/*
 * The house light (`glow.css`): the room takes the colour of what is being
 * looked at. A page wraps itself in `Glow`; a chapter with a picture drops a
 * `Lamp` in it. When a chapter crosses the middle of the screen its lamp is
 * lit and the room crosses over to that picture's tone; a lamp with no
 * picture puts the house light out (the reel lights the room on its own).
 *
 * Nothing here renders while the page scrolls. One observer watches a line
 * across the middle of the screen; what it reports is written straight onto
 * the two layers (a colour and an attribute), so React is never asked.
 */

interface Room {
  watch: (host: Element, src: string | null) => () => void;
  close: () => void;
}

const RoomContext = createContext<Room | null>(null);

/** The middle of the screen, as a line: a chapter is lit while it covers it. */
const MIDDLE = "-50% 0px -50% 0px";

/*
 * The room's state lives in a plain closure, outside React: the observer and
 * the crossfade write to the two layers directly.
 */
function openRoom(): Room & {
  hang: (index: 0 | 1, node: HTMLElement | null) => void;
} {
  const layers: [HTMLElement | null, HTMLElement | null] = [null, null];
  const lamps = new Map<Element, string | null>();
  let lit: Element | null = null;
  let shown: string | null = null;
  let front = 0;
  let asked = 0;

  const show = async (src: string | null) => {
    if (src === shown) return;
    shown = src;
    const ask = ++asked;
    const [a, b] = layers;
    if (!a || !b) return;
    if (!src) {
      delete a.dataset.on;
      delete b.dataset.on;
      return;
    }
    const palette = await extractPaletteFromImage(src).catch(() => null);
    if (ask !== asked || !palette) return;
    const next = layers[front === 0 ? 1 : 0];
    const last = layers[front];
    if (!next || !last) return;
    // the room takes the picture's light where the picture has it: the top
    // of the frame from above, its sides from either side
    const vivid = palette.roles.vibrant.color;
    const region = (name: "top" | "left" | "right") =>
      palette.regions[name].strength > 0.2
        ? palette.regions[name].color
        : vivid;
    next.style.setProperty("--glow", region("top"));
    next.style.setProperty("--glow-left", region("left"));
    next.style.setProperty("--glow-right", region("right"));
    // a grey picture lights the room less than a coloured one
    next.style.setProperty(
      "--glow-presence",
      String(Math.round((0.45 + palette.presence * 0.55) * 100) / 100),
    );
    next.dataset.on = "";
    delete last.dataset.on;
    front = front === 0 ? 1 : 0;
  };

  let observer: IntersectionObserver | null = null;
  const observe = () => {
    observer ??= new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          lit = entry.target;
          void show(lamps.get(entry.target) ?? null);
        }
      },
      { rootMargin: MIDDLE },
    );
    return observer;
  };

  return {
    hang(index, node) {
      layers[index] = node;
    },
    watch(host, src) {
      lamps.set(host, src);
      const watcher = observe();
      watcher.observe(host);
      // a lamp that changes its picture while it is lit relights the room
      if (lit === host) void show(src);
      return () => {
        watcher.unobserve(host);
        lamps.delete(host);
        if (lit === host) lit = null;
      };
    },
    close() {
      observer?.disconnect();
      observer = null;
      shown = null;
      lit = null;
      asked++;
      for (const layer of layers) delete layer?.dataset.on;
    },
  };
}

export function Glow({ children }: { children: ReactNode }): JSX.Element {
  const [room] = useState(openRoom);

  useEffect(() => () => room.close(), [room]);

  return (
    <RoomContext value={room}>
      <div aria-hidden="true" className="cine-glow">
        <i ref={(node) => room.hang(0, node)} />
        <i ref={(node) => room.hang(1, node)} />
      </div>
      {children}
    </RoomContext>
  );
}

/**
 * Lights the room with `src` while the element it sits in crosses the middle
 * of the screen; `null` puts the house light out there. It renders nothing
 * visible and measures nothing: the observer does.
 */
export function Lamp({ src }: { src: string | null }): JSX.Element {
  const room = use(RoomContext);
  const anchor = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const host = anchor.current?.parentElement;
    if (!host || !room) return;
    return room.watch(host, src);
  }, [room, src]);

  return <span hidden ref={anchor} />;
}

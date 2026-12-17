import {
  type PointerEvent,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import {
  DRAG_SLOP,
  drive,
  type Goal,
  reducedMotion,
} from "@/design/liquid-glass.theme";

/*
 * A thumb that turns to glass (spec, section 7): the pointer, the drag and the
 * spring loop. The control owns its state, focus and ARIA; this owns movement.
 */

export interface ThumbHeld {
  /** The finger rests on the thumb. */
  pressed: boolean;
  dragging: boolean;
  /** Crossing to a new place: the thumb stays glass until it lands. */
  trip: boolean;
  /** The pointer, in the track's own coordinates. */
  pointerX: number;
}

export interface Thumb {
  goals: () => readonly Goal[];
  draw: () => void;
  local: (clientX: number) => number;
  /** A press begins at `at`; false leaves it alone. */
  press: (at: number, target: Element) => boolean;
  /** The press ends. Set `held.trip` if the thumb has somewhere to go. */
  release: (cancel: boolean) => void;
  /** The chosen value changed from outside. */
  sync: () => void;
  stop?: () => void;
}

export interface ThumbParts {
  held: ThumbHeld;
  wake: () => void;
}

export function useGlassThumb(
  root: RefObject<HTMLElement | null>,
  create: (parts: ThumbParts, element: HTMLElement) => Thumb | null,
  { chosen, count }: { chosen: unknown; count: number },
) {
  const latest = useRef(create);
  useLayoutEffect(() => {
    latest.current = create;
  });

  const engine = useRef<{
    down: (event: PointerEvent<HTMLElement>) => void;
    move: (event: PointerEvent<HTMLElement>) => void;
    up: (event: PointerEvent<HTMLElement>, cancel: boolean) => void;
    sync: () => void;
  } | null>(null);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const reduced = reducedMotion();
    const held: ThumbHeld = {
      pressed: false,
      dragging: false,
      trip: false,
      pointerX: 0,
    };
    let startX = 0;
    let pointer: number | null = null;
    let thumb: Thumb | null = null;

    const motion = drive(
      () => thumb?.goals() ?? [],
      () => thumb?.draw(),
      () => reduced.matches,
    );
    thumb = latest.current({ held, wake: () => motion.wake() }, element);
    if (!thumb) return () => motion.stop();
    const own = thumb;

    engine.current = {
      down(event) {
        if (event.button !== 0 || pointer !== null) return;
        const at = own.local(event.clientX);
        if (!own.press(at, event.target as Element)) return;
        pointer = event.pointerId;
        startX = held.pointerX = at;
        element.setPointerCapture(event.pointerId);
        motion.wake();
      },
      move(event) {
        if (event.pointerId !== pointer) return;
        held.pointerX = own.local(event.clientX);
        if (!held.dragging && Math.abs(held.pointerX - startX) > DRAG_SLOP) {
          held.dragging = true;
        }
        if (held.dragging) motion.wake();
      },
      up(event, cancel) {
        if (event.pointerId !== pointer) return;
        pointer = null;
        if (element.hasPointerCapture(event.pointerId)) {
          element.releasePointerCapture(event.pointerId);
        }
        own.release(cancel);
        held.pressed = held.dragging = false;
        motion.wake();
      },
      sync() {
        own.sync();
        motion.wake();
      },
    };

    return () => {
      own.stop?.();
      motion.stop();
      engine.current = null;
    };
  }, [root, count]);

  useEffect(() => {
    engine.current?.sync();
  }, [chosen]);

  return {
    onLostPointerCapture: (event: PointerEvent<HTMLElement>) =>
      engine.current?.up(event, false),
    onPointerCancel: (event: PointerEvent<HTMLElement>) =>
      engine.current?.up(event, true),
    onPointerDown: (event: PointerEvent<HTMLElement>) =>
      engine.current?.down(event),
    onPointerMove: (event: PointerEvent<HTMLElement>) =>
      engine.current?.move(event),
    onPointerUp: (event: PointerEvent<HTMLElement>) =>
      engine.current?.up(event, false),
  };
}

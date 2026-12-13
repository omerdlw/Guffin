"use client";

import { useCallback } from "react";
import { LEAVING } from "@/motion/choreography/choreo";

/** What `arriving` needs of an animation. */
export interface ArrivalAnimation {
  name: string;
  playState: AnimationPlayState;
  /** On the page's clock, not driven by the scroll. */
  onPage: boolean;
}

/**
 * Whether an entrance is still under way: one in flight, or one waiting out
 * its cue (an animation in its delay is already `running`).
 */
export const arriving = (animations: readonly ArrivalAnimation[]): boolean =>
  animations.some(
    ({ name, playState, onPage }) =>
      onPage && playState === "running" && !name.endsWith(LEAVING),
  );

const entrances = (node: Element): ArrivalAnimation[] =>
  node
    .getAnimations({ subtree: true })
    .filter((animation) => animation instanceof CSSAnimation)
    .map((animation) => ({
      name: (animation as CSSAnimation).animationName,
      playState: animation.playState,
      onPage: animation.timeline === document.timeline,
    }));

/**
 * Marks `data-arriving` on a group while its pieces are still coming in, so
 * its hover waits for them to land (the CSS gates on the attribute) and the
 * stage does not cut an entrance short under the pointer. Read only when it
 * matters: a pointer coming over, and an entrance starting or ending.
 *
 * A callback ref, not an effect: the group may mount after its owner (inside
 * a swap), and an effect on a ref object would never see it.
 */
export function useArrival(): (node: HTMLElement | null) => (() => void) | void {
  return useCallback((node: HTMLElement | null) => {
    if (!node) return;
    const check = () =>
      node.toggleAttribute("data-arriving", arriving(entrances(node)));
    const settle = () => {
      if (node.hasAttribute("data-arriving")) check();
    };
    node.addEventListener("pointerover", check);
    node.addEventListener("animationstart", check);
    node.addEventListener("animationend", settle);
    node.addEventListener("animationcancel", settle);
    return () => {
      node.removeEventListener("pointerover", check);
      node.removeEventListener("animationstart", check);
      node.removeEventListener("animationend", settle);
      node.removeEventListener("animationcancel", settle);
      node.removeAttribute("data-arriving");
    };
  }, []);
}

export interface LayoutBox {
  bottom: number;
  height: number;
  left: number;
  right: number;
  top: number;
  width: number;
}

/**
 * Where an element sits before its own tilt. A rotated element's bounding
 * rect grows and shrinks with the rotation, and anything that aims the
 * rotation or the cursor at that rect then chases its own tail: a corner
 * tips away, the pointer reads outside, the tilt flips back. A rotation about
 * the centre leaves the centre where it was, and the layout size is not
 * touched by a transform, so the two together stay still while it tilts.
 */
export function layoutBox(element: HTMLElement): LayoutBox {
  const rect = element.getBoundingClientRect();
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  if (width === 0 || height === 0) return rect;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  return {
    bottom: cy + height / 2,
    height,
    left: cx - width / 2,
    right: cx + width / 2,
    top: cy - height / 2,
    width,
  };
}

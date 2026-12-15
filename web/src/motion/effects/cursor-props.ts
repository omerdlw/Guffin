/**
 * The one way a page speaks to the cursor (chapter 6.9). Spread what this
 * returns on the element; the attributes it writes are the cursor's own and
 * never spelled by hand.
 */

export type CursorMode =
  | "action"
  | "blocked"
  | "card"
  | "drag"
  | "idle"
  | "inside"
  | "none"
  | "point"
  | "text"
  | "wrap";

export interface CursorOptions {
  /** What the cursor becomes over this element. */
  mode?: CursorMode;
  /** The words a card's cursor carries; "" keeps it wordless. */
  label?: string;
  /** "ink" wraps what is painted, "snug" keeps an action's glass tight. */
  fit?: "ink" | "snug";
  /** The element whose box a card's cursor wraps, inside a card. */
  frame?: boolean;
  /** The element takes the cursor itself: no tooltip or lens of its own answers. */
  owned?: boolean;
  /** The surface the cursor treats as a stage (the backdrop projection). */
  stage?: boolean;
}

export type CursorAttributes = Partial<
  Record<`data-cursor${string}`, string | undefined>
>;

/**
 * Only the attributes asked for: an element can take two of these spreads
 * (a control's mode, a tooltip's ownership) without one blanking the other.
 */
export function cursorProps({
  fit,
  frame,
  label,
  mode,
  owned,
  stage,
}: CursorOptions): CursorAttributes {
  const props: CursorAttributes = {};
  if (mode !== undefined) props["data-cursor"] = mode;
  if (fit !== undefined) props["data-cursor-fit"] = fit;
  if (frame) props["data-cursor-frame"] = "";
  if (label !== undefined) props["data-cursor-label"] = label;
  if (owned) props["data-cursor-owned"] = "";
  if (stage) props["data-cursor-stage"] = "";
  return props;
}

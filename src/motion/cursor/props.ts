export type CursorMode =
  | "action"
  | "blocked"
  | "card"
  | "drag"
  | "idle"
  | "inside"
  | "none"
  | "point"
  | "text";

interface CursorOptions {
  mode?: CursorMode;
  label?: string;
  fit?: "ink" | "snug";
  frame?: boolean;
  owned?: boolean;
  stage?: boolean;
}

type CursorAttributes = Partial<
  Record<`data-cursor${string}`, string | undefined>
>;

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

import type { JSX } from "react";
import "./grain.css";

export type GrainDose = "projection" | "titles" | "fine";

/**
 * The emulsion over a page (`grain.css`). It sits above the page and under
 * the dock, takes no pointer and says nothing to a screen reader. `layer` is
 * the page's stacking value for it, from `Z_INDEX`.
 */
export function Grain({
  dose,
  layer,
}: {
  dose: GrainDose;
  layer: number;
}): JSX.Element {
  return (
    <div
      aria-hidden="true"
      className="cine-grain"
      data-grain={dose}
      style={{ zIndex: layer }}
    />
  );
}

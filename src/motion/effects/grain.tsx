import type { JSX } from "react";
import "./grain.css";

type GrainDose = "projection" | "titles" | "fine";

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

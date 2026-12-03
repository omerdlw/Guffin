"use client";

import { preload } from "react-dom";
import { createHold } from "@/shared/use-store";

interface RoomProps {
  black?: boolean;
  grain?: boolean;
  grainClassName?: string;
}

const GLASS =
  "radial-gradient(ellipse 125% 105% at 50% 45%, transparent 60%, rgb(var(--vignette-rgb) / var(--vignette-a)))";

const HOUSE_LEVEL = 0.618;

const GRAIN_TILE = "/grain.png";

const GRAIN_SIZE = 256;

const house = createHold();

export const houseDown = house.held;

export const useShowing = house.useHold;

function HouseLights() {
  const down = house.useHeld();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 bg-page"
      style={{ opacity: down ? HOUSE_LEVEL : 0 }}
    />
  );
}

function Grain({ className }: { className?: string }) {
  preload(GRAIN_TILE, { as: "image", fetchPriority: "high" });

  return (
    <div
      aria-hidden="true"
      className={className ?? "pointer-events-none fixed inset-0 z-0 size-full"}
      style={{
        backgroundImage: `url(${GRAIN_TILE})`,
        backgroundSize: `${GRAIN_SIZE}px`,
      }}
    />
  );
}

export function Room({
  black = false,
  grain = true,
  grainClassName,
}: RoomProps) {
  return (
    <>
      {black || !grain ? null : <Grain className={grainClassName} />}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20"
        data-part="vignette"
        style={{ background: GLASS }}
      />
      <HouseLights />
    </>
  );
}

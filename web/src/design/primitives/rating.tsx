"use client";

import { type JSX, useId, useState } from "react";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { cn } from "@/design/tokens/recipe";

export const STAR_PATH =
  "M12.74 3.98 L14.26 8.05 Q14.47 8.60 15.06 8.63 L19.40 8.82 Q21.51 8.91 19.85 10.23 L16.45 12.93 Q15.99 13.30 16.15 13.87 L17.31 18.05 Q17.88 20.09 16.12 18.92 L12.49 16.53 Q12 16.20 11.51 16.53 L7.88 18.92 Q6.12 20.09 6.69 18.05 L7.85 13.87 Q8.01 13.30 7.55 12.93 L4.15 10.23 Q2.49 8.91 4.60 8.82 L8.94 8.63 Q9.53 8.60 9.74 8.05 L11.26 3.98 Q12 2 12.74 3.98Z";

const STARS = [1, 2, 3, 4, 5];

function fillWidth(star: number, value: number | null): number {
  if (value === null) return 0;
  if (value >= star) return 24;
  return value >= star - 0.5 ? 12 : 0;
}

/*
 * Five stars in halves: a radio group, so the arrows move by half a star.
 * Choosing the chosen score again clears it.
 */
export function Rating({
  disabled = false,
  onChange,
  value,
}: {
  disabled?: boolean;
  onChange: (value: number | null) => void;
  value: number | null;
}): JSX.Element {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value;
  // clip ids are document-wide: two ratings on one page must not share them
  const clip = useId();

  const half = (score: number, side: string) => (
    <Radio.Root
      aria-label={`${score} stars`}
      className={cn(
        "absolute inset-y-0 w-1/2 cursor-pointer data-disabled:cursor-not-allowed",
        side,
      )}
      nativeButton
      onClick={(event) => {
        if (value !== score) return;
        event.preventBaseUIHandler();
        onChange(null);
      }}
      onMouseEnter={() => setHover(score)}
      render={<button type="button" />}
      value={score}
    />
  );

  return (
    <RadioGroup
      aria-label="Rating"
      className={cn("flex items-center gap-1.5", disabled && "opacity-50")}
      disabled={disabled}
      onMouseLeave={() => setHover(null)}
      onValueChange={(next) => onChange(next as number)}
      value={value ?? ""}
    >
      {STARS.map((star) => (
        <div
          className="group/star relative size-control-md sm:size-control-lg"
          key={star}
        >
          <svg
            aria-hidden
            className="ui-glyph pointer-events-none absolute inset-0 size-full group-active/star:scale-95"
            viewBox="0 0 24 24"
          >
            <defs>
              <clipPath id={`${clip}-star-${star}`}>
                <rect
                  height="24"
                  style={{ width: fillWidth(star, shown) }}
                  x="0"
                  y="0"
                />
              </clipPath>
            </defs>
            <path className="fill-fill-pressed" d={STAR_PATH} />
            <path
              className="fill-rated"
              clipPath={`url(#${clip}-star-${star})`}
              d={STAR_PATH}
            />
          </svg>
          {half(star - 0.5, "left-0")}
          {half(star, "right-0")}
        </div>
      ))}
    </RadioGroup>
  );
}

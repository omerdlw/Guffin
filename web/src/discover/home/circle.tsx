"use client";

import type { JSX } from "react";
import { formatCompact } from "@/lib/format";
import { CAPTION_CLASS, type SocialTitle } from "./model";
import { FacesCaption } from "./parts";
import { Icon } from "@/design/primitives/icon";

export function WaitingCaption({ title }: { title: SocialTitle }): JSX.Element {
  return (
    <span className={CAPTION_CLASS}>
      <FacesCaption
        faces={title.faces}
        label={`${formatCompact(title.friends)} friend${title.friends === 1 ? "" : "s"} watched`}
      />
      {title.rating ? (
        <span className="ml-auto inline-flex shrink-0 items-center gap-0.5">
          <Icon className="text-rated" icon="solar:star-bold" size={11} />
          {title.rating.toFixed(1)}
        </span>
      ) : null}
    </span>
  );
}

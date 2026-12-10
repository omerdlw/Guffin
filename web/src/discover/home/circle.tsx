"use client";

import type { JSX } from "react";
import { Icon } from "@/design";
import { RADIUS } from "@/design/tokens";
import { formatCompact } from "@/lib/format";
import {
  CAPTION_CLASS,
  type Circle,
  type SocialTitle,
  POSTER_SIZES,
} from "./model";
import { FacesCaption, Shelf, TitlePoster } from "./parts";

function WaitingCaption({ title }: { title: SocialTitle }): JSX.Element {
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

/** The shelves that exist because of who you follow and what you love. */
export function HomeCircle({ circle }: { circle: Circle }): JSX.Element {
  return (
    <>
      {circle.waiting.length > 0 ? (
        <Shelf title="On your watchlist, and friends have seen it">
          {circle.waiting.map((title) => (
            <TitlePoster
              caption={<WaitingCaption title={title} />}
              detail="on your watchlist"
              key={`${title.media}:${title.id}`}
              radius={RADIUS.card}
              sizes={POSTER_SIZES}
              title={title}
            />
          ))}
        </Shelf>
      ) : null}
      {circle.shared.length > 0 ? (
        <Shelf title="Your friends are into">
          {circle.shared.map((title) => (
            <TitlePoster
              caption={
                <FacesCaption
                  faces={title.faces}
                  label={`${formatCompact(title.friends)} friends`}
                />
              }
              key={`${title.media}:${title.id}`}
              title={title}
            />
          ))}
        </Shelf>
      ) : null}
      {circle.matches.length > 0 ? (
        <Shelf title="Loved by people with your taste">
          {circle.matches.map((title) => (
            <TitlePoster
              caption={
                <FacesCaption
                  faces={title.faces}
                  label={`${formatCompact(title.fans)} like-minded`}
                />
              }
              key={`${title.media}:${title.id}`}
              title={title}
            />
          ))}
        </Shelf>
      ) : null}
      {circle.picks ? (
        <Shelf title={`Because you liked ${circle.picks.because}`}>
          {circle.picks.titles.map((title) => (
            <TitlePoster key={`${title.media}:${title.id}`} title={title} />
          ))}
        </Shelf>
      ) : null}
    </>
  );
}

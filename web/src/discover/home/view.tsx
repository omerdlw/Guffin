import type { JSX } from "react";
import type { AmbientPalette } from "@omerdlw/base-framework/ambient";
import { DockClear } from "@/design";
import { CONTAINER_CLASS, HOME, PAGE_CLASS } from "@/design/tokens";
import {
  CANON_LIMIT,
  chapterOrder,
  type ChapterId,
  type HomeFeed,
} from "./model";
import { HomeStage } from "./theme";
import { HomeLists, HomeMembers } from "./community";
import { HomeCanon, HomeWatch } from "./films";
import { HomeJoin, HomeManifesto } from "./guest";
import { HomeForYou, HomeTv } from "./for-you";
import { HomeContinue, HomeGreeting } from "./library";
import { HomeReel } from "./reel";
import { HomeReviews } from "./reviews";
import { HomeSeriesShelf } from "./series";
import { HomeTrailers } from "./trailers";

export function HomeView({
  feed,
  palette = null,
}: {
  feed: HomeFeed;
  palette?: AmbientPalette | null;
}): JSX.Element {
  const { circle, mode } = feed;
  const series = mode === "series";
  const order = chapterOrder(feed);
  const numberOf = (id: ChapterId) => order.indexOf(id) + 1 || undefined;

  return (
    <HomeStage
      backdrop={feed.features[0]?.backdropPath ?? null}
      palette={palette}
    >
      <main
        id="main"
        className={`home-page ui-scene overflow-x-clip ${PAGE_CLASS}`}
        data-cinematic=""
        data-mode={mode}
        key={mode}
      >
        <DockClear extra="2rem" />
        <h1 className="sr-only">
          {series ? "Guffin series" : "Guffin movies"}
        </h1>
        <div className={CONTAINER_CLASS}>
          <HomeReel
            features={feed.features}
            mode={mode}
            username={circle?.username ?? null}
          />

          <div className={HOME.chapters}>
            {circle ? (
              <>
                {circle.library && circle.username ? (
                  <HomeGreeting
                    library={circle.library}
                    name={circle.name}
                    username={circle.username}
                  />
                ) : null}
                {series ? <HomeContinue shows={circle.continuing} /> : null}
              </>
            ) : (
              <HomeManifesto
                films={[
                  ...feed.popular,
                  ...feed.rated,
                  ...feed.theatres,
                  ...feed.trending,
                  ...feed.top,
                ]}
                pulse={feed.pulse}
              />
            )}
            <HomeForYou feed={feed} number={numberOf("for-you")} />
            {series ? <HomeTv feed={feed} number={numberOf("tv")} /> : null}
            <HomeTrailers
              number={numberOf("trailers")}
              trailers={feed.trailers}
            />
            <HomeWatch
              number={numberOf("watch")}
              popular={feed.popular}
              rising={feed.rising}
              soon={feed.soon}
              theatres={feed.theatres}
            />
            {series ? (
              <>
                <HomeSeriesShelf
                  title="Trending this week"
                  titles={feed.trending}
                />
                <HomeSeriesShelf
                  text="The best-rated series of all time, ready to binge."
                  title="Worth the binge"
                  titles={feed.top}
                />
              </>
            ) : null}
            <HomeCanon films={feed.rated} number={numberOf("canon")} />
            <HomeReviews number={numberOf("reviews")} reviews={feed.reviews} />
            <HomeLists lists={feed.lists} number={numberOf("community")} />
            <HomeMembers
              members={feed.members}
              title={
                circle && circle.following > 0
                  ? "People you may know"
                  : "Reviewers to follow"
              }
            />
            <HomeJoin
              films={feed.rated.slice(CANON_LIMIT)}
              members={feed.pulse.members}
            />
          </div>
        </div>
      </main>
    </HomeStage>
  );
}

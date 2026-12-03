import type { JSX } from "react";
import type { AmbientPalette } from "@omerdlw/base-framework/ambient";
import { DockClear } from "@/ui";
import { CONTAINER_CLASS, HOME, PAGE_CLASS } from "@/ui/tokens";
import { CANON_LIMIT, type HomeFeed } from "../model";
import { HomeStage } from "../motion";
import { HomeCircle, HomeDiary } from "./circle-sections";
import { HomeLists, HomeMembers } from "./community-sections";
import { HomeCanon, HomeWatch } from "./film-sections";
import { HomeJoin, HomeManifesto } from "./guest-sections";
import { HomeReel } from "./reel";
import { HomeReviews } from "./review-sections";

export function HomeView({
  feed,
  palette = null,
}: {
  feed: HomeFeed;
  palette?: AmbientPalette | null;
}): JSX.Element {
  const { circle } = feed;

  return (
    <HomeStage
      backdrop={feed.features[0]?.backdropPath ?? null}
      palette={palette}
    >
      <main
        id="main"
        className={`home-page ui-scene overflow-x-clip ${PAGE_CLASS}`}
        data-cinematic=""
      >
        <DockClear extra="2rem" />
        <h1 className="sr-only">Guffin</h1>
        <div className={CONTAINER_CLASS}>
          <HomeReel
            features={feed.features}
            username={circle?.username ?? null}
          />

          <div className={HOME.chapters}>
            {circle ? (
              <HomeCircle circle={circle} />
            ) : (
              <HomeManifesto
                films={[...feed.popular, ...feed.rated, ...feed.theatres]}
                pulse={feed.pulse}
              />
            )}
            <HomeDiary logs={feed.logged} />
            <HomeWatch
              popular={feed.popular}
              soon={feed.soon}
              theatres={feed.theatres}
            />
            <HomeCanon films={feed.rated} />
            <HomeReviews reviews={feed.reviews} />
            <HomeLists lists={feed.lists} />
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

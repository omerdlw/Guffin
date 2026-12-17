import type { JSX } from "react";
import type { AmbientPalette } from "@omerdlw/base-framework/ambient";
import { CONTAINER_CLASS, PAGE_CLASS } from "@/design/tokens";
import { HOME } from "@/discover/home/classes";
import { CANON_LIMIT, type HomeFeed } from "./model";
import { HomeStage } from "./theme";
import { HomeCommunity } from "./community";
import { HomeCanon, HomeWatch } from "./films";
import { HomeJoin, HomeManifesto } from "./guest";
import { HomeForYou, HomeTv } from "./for-you";
import { HomeContinue, HomeGreeting } from "./library";
import { HomeReel } from "./reel";
import { HomeReviews } from "./reviews";
import { HomeTrailers } from "./trailers";
import { DockClear } from "@/design/dock/control";

export function HomeView({
  feed,
  palette = null,
}: {
  feed: HomeFeed;
  palette?: AmbientPalette | null;
}): JSX.Element {
  const { circle, mode } = feed;
  const series = mode === "series";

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
            greeting={
              circle?.library && circle.username ? (
                <HomeGreeting
                  library={circle.library}
                  name={circle.name}
                  username={circle.username}
                />
              ) : null
            }
            mode={mode}
            username={circle?.username ?? null}
          />

          {/*
           * The programme, in acts: what is yours, what is showing, the
           * canon on its own, and the house. Chapters inside an act sit
           * closer than the acts do (`HOME.act`).
           */}
          <div className={HOME.chapters}>
            <div className={HOME.act}>
              {circle ? (
                series ? (
                  <HomeContinue shows={circle.continuing} />
                ) : null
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
              <HomeForYou feed={feed} />
              {series ? <HomeTv feed={feed} /> : null}
            </div>
            <div className={HOME.act}>
              <HomeTrailers trailers={feed.trailers} />
              <HomeWatch
                popular={feed.popular}
                rising={feed.rising}
                soon={feed.soon}
                theatres={feed.theatres}
                top={feed.top}
                trending={feed.trending}
              />
            </div>
            <HomeCanon films={feed.rated} />
            <div className={HOME.act}>
              <HomeReviews reviews={feed.reviews} />
              <HomeCommunity
                lists={feed.lists}
                members={feed.members}
                membersTitle={
                  circle && circle.following > 0
                    ? "People you may know"
                    : "Reviewers to follow"
                }
              />
            </div>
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

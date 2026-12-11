"use client";

import { type JSX, type ReactNode, useState } from "react";
import { Carousel, Segmented } from "@/design";
import { RADIUS, TONE } from "@/design/tokens";
import { formatCompact } from "@/lib/format";
import {
  CHAPTERS,
  type ForYouTab,
  forYouTabs,
  type HomeFeed,
  POSTER_SIZES,
  ROW_ITEM_CLASS,
  type TvTab,
  tvTabs,
} from "./model";
import { WaitingCaption } from "./circle";
import { ActivityCaption, VERB } from "./live";
import { ChapterHead, FacesCaption, TitlePoster, useSlideCue } from "./parts";
import { FreshCaption, NEW_CHIP, ReturningCaption, WHAT } from "./series";
import { HomeSection, HomeSwap } from "./theme";

interface Tab<K extends string> {
  key: K;
  label: string;
}

/** One chapter, one carousel, a tab for each source. */
function TabbedRow<K extends string>({
  ariaLabel,
  children,
  label,
  number,
  tabs,
  text,
  title,
}: {
  ariaLabel: string;
  children: (tab: K) => ReactNode;
  label: string;
  number?: number;
  tabs: Tab<K>[];
  text?: string;
  title: string;
}): JSX.Element | null {
  const [chosen, setChosen] = useState<K | null>(null);
  const current = tabs.find((tab) => tab.key === chosen) ?? tabs[0];
  const cue = useSlideCue(current ? tabs.indexOf(current) : 0);
  if (!current) return null;

  return (
    <HomeSection className="flex w-full flex-col" cue="row">
      <ChapterHead
        actions={
          tabs.length > 1 ? (
            <Segmented
              ariaLabel={ariaLabel}
              items={tabs}
              onChange={setChosen}
              value={current.key}
            />
          ) : null
        }
        label={label}
        number={number}
        text={text}
        title={title}
      />
      <HomeSwap cue={cue} id={current.key}>
        <Carousel
          arrowClassName={TONE.arrows}
          itemClassName={ROW_ITEM_CLASS}
          label={current.label}
          part="slide"
        >
          {children(current.key)}
        </Carousel>
      </HomeSwap>
    </HomeSection>
  );
}

const FOR_YOU_LABEL: Record<Exclude<ForYouTab, "picks">, string> = {
  friends: "Friends",
  matches: "Your taste",
  now: "Happening now",
  shared: "Your circle",
  waiting: "On your watchlist",
};

/** Everything that exists because of who you follow and what you love. */
export function HomeForYou({
  feed,
  number,
}: {
  feed: HomeFeed;
  number?: number;
}): JSX.Element | null {
  const { circle } = feed;
  const keys = forYouTabs(feed);
  const tabs = keys.map((key) => ({
    key,
    label:
      key === "picks"
        ? `Because you liked ${circle?.picks?.because ?? "it"}`
        : FOR_YOU_LABEL[key],
  }));
  if (tabs.length === 0) return null;

  const live = (entries: HomeFeed["live"]) =>
    entries.map((entry) => (
      <TitlePoster
        caption={<ActivityCaption entry={entry} />}
        detail={`${entry.author.displayName} ${VERB[entry.action]}`}
        key={entry.id}
        title={entry.subject}
      />
    ));

  return (
    <TabbedRow
      ariaLabel="Titles for you"
      label={circle ? "For you" : "Happening now"}
      number={number}
      tabs={tabs}
      text={circle ? undefined : CHAPTERS.live.text}
      title={circle ? "For you" : CHAPTERS.live.title}
    >
      {(tab) => {
        if (!circle) return live(feed.live);
        switch (tab) {
          case "friends":
            return live(circle.activity);
          case "now":
            return live(feed.live);
          case "waiting":
            return circle.waiting.map((title) => (
              <TitlePoster
                caption={<WaitingCaption title={title} />}
                detail="on your watchlist"
                key={`${title.media}:${title.id}`}
                radius={RADIUS.card}
                sizes={POSTER_SIZES}
                title={title}
              />
            ));
          case "shared":
            return circle.shared.map((title) => (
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
            ));
          case "matches":
            return circle.matches.map((title) => (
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
            ));
          case "picks":
            return (circle.picks?.titles ?? []).map((title) => (
              <TitlePoster key={`${title.media}:${title.id}`} title={title} />
            ));
        }
      }}
    </TabbedRow>
  );
}

const TV_TABS: Record<TvTab, Tab<TvTab>> = {
  fresh: { key: "fresh", label: "New episodes" },
  returning: { key: "returning", label: "Coming back" },
};

/** Series mode: what aired this week and what is on its way back. */
export function HomeTv({
  feed,
  number,
}: {
  feed: HomeFeed;
  number?: number;
}): JSX.Element | null {
  const tabs = tvTabs(feed).map((key) => TV_TABS[key]);
  if (tabs.length === 0) return null;

  return (
    <TabbedRow
      ariaLabel="This week on TV"
      label="This week"
      number={number}
      tabs={tabs}
      text="Episodes from the last week, and shows with a new season or a premiere on the calendar."
      title="This week on TV"
    >
      {(tab) =>
        tab === "fresh"
          ? feed.fresh.map((episode) => (
              <TitlePoster
                caption={<FreshCaption episode={episode} />}
                detail={`S${episode.season} E${episode.episode}`}
                key={episode.id}
                overlay={
                  episode.following ? (
                    <span className={NEW_CHIP}>New</span>
                  ) : null
                }
                sizes={POSTER_SIZES}
                title={episode}
              />
            ))
          : feed.returning.map((show) => (
              <TitlePoster
                caption={<ReturningCaption show={show} />}
                detail={WHAT[show.kind](show)}
                key={show.id}
                sizes={POSTER_SIZES}
                title={show}
              />
            ))
      }
    </TabbedRow>
  );
}

"use client";

import type { JSX } from "react";
import { Button, cn, DockLink, Icon, Image } from "@/design";
import { HEADLINE_BOX, HOME, MOVIE_HERO, RADIUS, TONE } from "@/design/tokens";
import { useOpenSignIn } from "@/social/account/auth/provider";
import { tmdbImageUrl } from "@/lib/tmdb";
import { formatCompact, formatWhole } from "@/lib/format";
import { TOP_100_HREF, titleHref } from "@/lib/site";
import {
  FAN_LIMIT,
  type HomeFeed,
  type HomeTitle,
  WALL_COLUMNS,
  WALL_LIMIT,
} from "./model";
import { HomePart, HomeSection, HomeText } from "./theme";
import { GuestOnly, TitlePoster } from "./parts";

type Pulse = HomeFeed["pulse"];

const WALL_FADE = "mask-y-from-80%";
const WALL_COLUMN_CLASS =
  "flex min-w-0 flex-col gap-3 self-center even:translate-y-[-9%] odd:translate-y-[9%]";

function Wall({ films }: { films: HomeTitle[] }): JSX.Element {
  const posters = films
    .filter(
      (film, index) =>
        film.posterPath &&
        films.findIndex(
          (other) => other.id === film.id && other.media === film.media,
        ) === index,
    )
    .slice(0, WALL_LIMIT);
  const columns = Array.from({ length: WALL_COLUMNS }, (_, column) =>
    posters.filter((_, index) => index % WALL_COLUMNS === column),
  );

  return (
    <div
      className={cn(WALL_FADE, HOME.wall, "relative min-w-0 overflow-hidden")}
    >
      <div className="absolute inset-0 grid grid-cols-4 gap-3">
        {columns.map((column, columnIndex) => (
          <ul className={WALL_COLUMN_CLASS} key={columnIndex}>
            {column.map((film) => (
              <HomePart
                as="li"
                className="relative aspect-poster w-full shrink-0 overflow-hidden rounded-tile bg-surface-raised"
                index={posters.indexOf(film)}
                key={`${film.media}:${film.id}`}
                name="slice"
              >
                <DockLink
                  aria-label={film.title}
                  className="absolute inset-0 block"
                  data-slot="frame"
                  href={titleHref(film.media, film.id)}
                >
                  <Image
                    alt=""
                    className="object-cover"
                    sizes="(min-width: 1024px) 140px, 25vw"
                    src={tmdbImageUrl("poster", film.posterPath, "w342")!}
                    wrapperClassName="absolute inset-0"
                  />
                </DockLink>
              </HomePart>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

const FIGURE_FLOOR = 25;

function Figures({ pulse }: { pulse: Pulse }): JSX.Element | null {
  const figures = [
    { label: "Members", value: pulse.members, floor: 1 },
    { label: "Public lists", value: pulse.lists, floor: 1 },
    { label: "Watched this week", value: pulse.events, floor: FIGURE_FLOOR },
    { label: "Reviews this week", value: pulse.reviews, floor: FIGURE_FLOOR },
  ].filter((figure) => figure.value >= figure.floor);
  if (figures.length === 0) return null;

  return (
    <dl className="flex items-stretch divide-x divide-border-strong">
      {figures.map((figure, index) => (
        <HomePart
          className="flex flex-col gap-1 px-5 first:pl-0 sm:px-7"
          index={index}
          key={figure.label}
          name="figure"
        >
          <dt className={`order-last ${MOVIE_HERO.scoreLabel}`}>
            {figure.label}
          </dt>
          <dd className={MOVIE_HERO.scoreValue}>
            {formatCompact(figure.value)}
          </dd>
        </HomePart>
      ))}
    </dl>
  );
}

export function HomeManifesto({
  films,
  pulse,
}: {
  films: HomeTitle[];
  pulse: Pulse;
}): JSX.Element {
  const openSignIn = useOpenSignIn();

  return (
    <GuestOnly>
      <HomeSection
        className={`grid w-full grid-cols-1 items-center gap-x-16 gap-y-12 ${HOME.manifesto}`}
        cue="manifesto"
      >
        <div className="flex min-w-0 flex-col items-start gap-fib-5">
          <HomeText
            as="p"
            className={`${TONE.label} text-accent`}
            part="tag"
            text="Films and series, together"
          />
          <h2 className="text-balance text-content">
            <HomeText
              as="span"
              className={`${HEADLINE_BOX} block font-zuume type-display-md leading-none font-bold uppercase sm:type-display-lg`}
              part="finale"
              text="Everything you’ve watched."
            />
            <HomeText
              as="span"
              className={`${HEADLINE_BOX} block font-zuume type-display-md leading-none font-bold text-content-tertiary uppercase sm:type-display-lg`}
              index={1}
              part="finale"
              text="Everything you’ll watch next."
            />
          </h2>
          <HomeText
            as="p"
            className="max-w-synopsis type-base text-pretty text-content-secondary sm:type-prose"
            part="pitch"
            text="Keep the films and series you’ve seen, the ones you want to see and what you thought of them, all on one profile. See what your friends are watching and find your next favourite."
          />
          <HomePart
            className="flex flex-wrap items-center gap-x-6 gap-y-4"
            name="cta"
          >
            <Button
              intent="primary"
              onClick={openSignIn}
              shape="pill"
              size="lg"
            >
              Build your library
              <span className="font-normal opacity-70">· it’s free</span>
            </Button>
            <DockLink
              className="inline-flex items-center gap-1.5"
              href={TOP_100_HREF}
              variant="label"
            >
              Explore the top 100
              <Icon icon="solar:alt-arrow-right-linear" size={14} />
            </DockLink>
          </HomePart>
          <div className="mt-fib-3 w-full border-t border-border pt-fib-5">
            <Figures pulse={pulse} />
          </div>
        </div>
        <Wall films={films} />
      </HomeSection>
    </GuestOnly>
  );
}

export function HomeJoin({
  films,
  members,
}: {
  films: HomeTitle[];
  members: number;
}): JSX.Element {
  const openSignIn = useOpenSignIn();
  const fan = films.filter((film) => film.posterPath).slice(0, FAN_LIMIT);

  return (
    <GuestOnly>
      <HomeSection
        className="flex w-full flex-col items-center text-center"
        cue="join"
      >
        {fan.length === FAN_LIMIT ? (
          <ul className="mb-fib-7 flex items-start justify-center gap-2 sm:gap-3">
            {fan.map((film, index) => (
              <HomePart
                as="li"
                className={HOME.fanPoster}
                index={index}
                key={`${film.media}:${film.id}`}
                name="fan"
              >
                <span className={cn("block", HOME.fanTilt[index])}>
                  <TitlePoster
                    radius={RADIUS.card}
                    sizes="128px"
                    title={film}
                  />
                </span>
              </HomePart>
            ))}
          </ul>
        ) : null}
        <div className="flex flex-col items-center gap-fib-5">
          <HomeText
            as="p"
            className={`${TONE.label} text-accent`}
            part="tag"
            text="Roll credits"
          />
          <HomeText
            as="h2"
            className={`${HEADLINE_BOX} font-zuume type-display-lg leading-none font-bold text-balance text-content uppercase sm:type-display-xl lg:type-display-2xl`}
            part="finale"
            text="Start your library tonight"
          />
          <HomeText
            as="p"
            className="max-w-synopsis type-base text-pretty text-content-secondary sm:type-prose"
            part="pitch"
            text={`${
              members > 0
                ? `Join ${formatWhole(members)} members who keep track of what they watch.`
                : "Keep track of what you watch."
            } It’s free, and your first title takes a minute to add.`}
          />
          <HomePart className="mt-fib-2" name="cta">
            <Button
              intent="primary"
              onClick={openSignIn}
              shape="pill"
              size="lg"
            >
              Create your account
            </Button>
          </HomePart>
        </div>
      </HomeSection>
    </GuestOnly>
  );
}

"use client";

import { type CSSProperties, Suspense, use } from "react";
import { useModal } from "@omerdlw/base-framework/modal";
import { cn, DockLink, Icon, Image, tipProps, Tooltip, Button } from "@/design";
import { nested, RADIUS } from "@/design/tokens";
import { useArrival } from "@/motion/choreography/arrival";
import {
  DetailExpose,
  detailPart,
  DetailSection,
  DetailSwap,
} from "@/screen/detail/theme";
import { tmdbImageUrl } from "@/lib/tmdb";
import { movieHref, personHref, seriesHref } from "@/lib/site";
import {
  CAST,
  CAST_SEATS,
  type KnownForMap,
  FEATURED_PEOPLE,
  type PeopleTab,
  type PersonEntry,
} from "./model";
import { PeopleModal } from "./people.modal";

interface MoviePeopleProps {
  cast: PersonEntry[];
  crew: PersonEntry[];
  knownFor?: Promise<KnownForMap>;
  now?: boolean;
}

const MOVIE_COMPACT_PEOPLE = 3;

const STACK = {
  "--photo": "40cqi",
  "--grow": "2.86",
  "--pad": "0.375rem",
  "--poster": "7.5cqi",
} as CSSProperties;

const CARD_RADIUS = nested(RADIUS.shell, 6);

function KnownForLeaves({
  knownFor,
  personId,
  tab,
}: {
  knownFor: Promise<KnownForMap>;
  personId: number;
  tab: PeopleTab;
}) {
  const titles = use(knownFor)[tab][personId] ?? [];
  return titles.map((title, index) => (
    <Tooltip
      data-cursor-owned=""
      key={title.id}
      position="bottom"
      text={title.title}
      triggerClassName={"block"}
    >
      <DockLink
        aria-label={title.title}
        className={
          "block aspect-poster w-(--poster) origin-top -translate-y-4 scale-[0.82] overflow-hidden rounded-thumb bg-fill opacity-0 ring-1 ring-border outline-none *:size-full"
        }
        data-cursor="card"
        data-cursor-label=""
        data-slot="leaf"
        href={
          title.kind === "series" ? seriesHref(title.id) : movieHref(title.id)
        }
        style={{ "--i": index } as CSSProperties}
      >
        <Image
          alt=""
          className="object-cover"
          sizes="56px"
          src={tmdbImageUrl("poster", title.posterPath, "w500")}
        />
      </DockLink>
    </Tooltip>
  ));
}

function CastCard({
  index,
  knownFor,
  person,
  tab,
}: {
  index: number;
  knownFor?: Promise<KnownForMap>;
  person: PersonEntry;
  tab: PeopleTab;
}) {
  const seat = CAST_SEATS[index]!;
  const photoPath = person.profilePath;
  const src = tmdbImageUrl("profile", photoPath, "original");

  return (
    <li
      {...detailPart("person")}
      className={CAST.seat}
      data-lead={index === 0 ? "" : undefined}
      style={
        {
          "--i": index,
          order: seat.order,
          "--gather": `${-seat.x}cqi`,
        } as CSSProperties
      }
    >
      <div className={CAST.holder} data-slot="deck">
        <div
          aria-hidden="true"
          className="cast-frame rounded-shell bg-surface/80 ring-1 ring-border-strong ring-inset"
          data-slot="folder"
        />
        <DockLink
          aria-label={`${person.name}, ${person.subtitle}`}
          className={
            "absolute inset-0 overflow-hidden bg-fill outline-offset-2"
          }
          href={personHref(person.id)}
          style={{ borderRadius: CARD_RADIUS }}
        >
          {src ? (
            <span className={"cast-photo *:size-full"} data-slot="picture">
              <Image
                alt=""
                className="object-cover object-top"
                sizes="(min-width: 768px) 280px, 40vw"
                src={src}
              />
            </span>
          ) : (
            <span className={"absolute inset-0 grid place-items-center"}>
              <Icon
                className="text-content-quaternary"
                icon="solar:user-bold"
                size={32}
              />
            </span>
          )}
          <span
            aria-hidden="true"
            className={
              "cast-shade pointer-events-none absolute inset-0 bg-surface"
            }
            data-slot="shade"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-surface/80 via-surface/30 to-transparent"
          />
          <span
            aria-hidden="true"
            className={
              "pointer-events-none absolute inset-y-3.5 left-1/2 -translate-x-1/2 rotate-180 overflow-hidden"
            }
          >
            <span
              className={cn(
                "cast-spine block h-full truncate [writing-mode:vertical-rl]",
                "text-footnote font-semibold tracking-label text-content uppercase",
              )}
              data-slot="spine"
            >
              {person.name}
            </span>
          </span>
          <span
            className={
              "cast-caption pointer-events-none absolute bottom-3.5 left-1/2 overflow-hidden px-3"
            }
          >
            <span
              className={
                "cast-lines flex flex-col items-center gap-0.5 text-center"
              }
              data-slot="caption"
            >
              <DetailExpose
                as="span"
                className={cn(
                  "block max-w-full truncate text-callout font-semibold text-content",
                )}
                index={index}
                part="credit"
                text={person.name}
                truncate
              />
              <DetailExpose
                as="span"
                className="block max-w-full truncate text-caption tracking-label text-content-secondary uppercase"
                index={index}
                part="credit"
                text={person.subtitle}
                truncate
              />
            </span>
          </span>
        </DockLink>
        {knownFor ? (
          <div
            className={
              "cast-shelf absolute top-[calc(100%+var(--pad))] left-1/2 flex -translate-x-1/2 gap-[1cqi]"
            }
          >
            <Suspense fallback={null}>
              <KnownForLeaves
                knownFor={knownFor}
                personId={person.id}
                tab={tab}
              />
            </Suspense>
          </div>
        ) : null}
      </div>
    </li>
  );
}

function CreditRoll({
  compact,
  first,
  more,
  onMore,
}: {
  compact: PersonEntry[];
  first: number;
  more: number;
  onMore: () => void;
}) {
  return (
    <div className={CAST.roll}>
      {compact.map((person, index) => (
        <span
          className={"inline-flex items-baseline gap-x-2.5 whitespace-nowrap"}
          key={person.id}
        >
          {index === 0 ? (
            <span
              {...detailPart("cameo")}
              className={"text-content-tertiary lowercase"}
            >
              with
            </span>
          ) : null}
          <CreditName index={first + index} person={person} />
          {index < compact.length - 1 ? (
            <span
              {...detailPart("cameo")}
              aria-hidden="true"
              className={"text-content-quaternary lowercase"}
            >
              ·
            </span>
          ) : null}
        </span>
      ))}
      {more > 0 ? (
        <Button
          {...detailPart("cameo")}
          aria-label="Show full cast and crew"
          className={
            "relative inline-flex items-center gap-1 text-content-tertiary lowercase outline-offset-4"
          }
          style={{ "--i": first + compact.length } as CSSProperties}
          data-cursor-fit="ink"
          onClick={onMore}
        >
          {compact.length > 0 ? "and " : ""}
          {more} more
          <Icon icon="solar:alt-arrow-right-linear" size={14} />
        </Button>
      ) : null}
    </div>
  );
}

function CreditName({ index, person }: { index: number; person: PersonEntry }) {
  return (
    <DockLink
      {...detailPart("cameo")}
      aria-label={`${person.name}, ${person.subtitle}`}
      className={
        "relative inline-flex items-center gap-1 text-content outline-offset-4 before:absolute before:-inset-x-1 before:-top-1 before:-bottom-2.5 before:content-[''] hover:z-2"
      }
      data-cursor-fit="ink"
      href={personHref(person.id)}
      style={{ "--i": index } as CSSProperties}
      {...tipProps(person.name, {
        image: tmdbImageUrl("profile", person.profilePath, "h632"),
        side: "bottom",
      })}
    >
      {person.name}
    </DockLink>
  );
}

export function DetailPeople({
  cast,
  crew,
  knownFor,
  now = true,
}: MoviePeopleProps) {
  const [openModal] = useModal(PeopleModal);
  /* A card is only hovered once the cast has landed. */
  const stack = useArrival();
  const tab: PeopleTab = cast.length > 0 ? "cast" : "crew";
  const people = tab === "cast" ? cast : crew;
  if (people.length === 0) return null;

  const featured = people.slice(0, FEATURED_PEOPLE);
  const compact = people.slice(
    FEATURED_PEOPLE,
    FEATURED_PEOPLE + MOVIE_COMPACT_PEOPLE,
  );
  const more = people.length - featured.length - compact.length;
  const showCrew = tab === "cast" && crew.length > 0;

  const open = (initialTab: PeopleTab) => {
    void openModal({ cast, crew, initialTab });
  };

  return (
    <DetailSection className={CAST.section} cue="shelf" now={now}>
      <DetailSwap
        className="flex flex-col gap-3"
        cue="cast"
        id={tab}
        intro="casting"
        now={now}
      >
        <ul className={CAST.stack} ref={stack} style={STACK}>
          {featured.map((person, index) => (
            <CastCard
              index={index}
              key={person.id}
              knownFor={knownFor}
              person={person}
              tab={tab}
            />
          ))}
        </ul>

        {compact.length > 0 || more > 0 || showCrew ? (
          <div className={CAST.foot}>
            <CreditRoll
              compact={compact}
              first={featured.length}
              more={more}
              onMore={() => open(tab)}
            />
            {showCrew ? (
              <Button
                {...detailPart("cameo")}
                aria-label="Show the crew"
                className={
                  "relative col-start-3 inline-flex items-center gap-1 justify-self-end text-content-tertiary uppercase"
                }
                data-cursor-fit="ink"
                onClick={() => open("crew")}
                style={
                  {
                    "--i": featured.length + compact.length + 1,
                  } as CSSProperties
                }
              >
                Crew
                <Icon icon="solar:alt-arrow-right-linear" size={14} />
              </Button>
            ) : null}
          </div>
        ) : null}
      </DetailSwap>
    </DetailSection>
  );
}

"use client";

import { type ReactNode, Suspense, use } from "react";
import {
  cn,
  ExternalLink,
  HighlightGroup,
  Icon,
  Tooltip,
  useHighlight,
} from "@/design";
import { PERSON_HERO, personNameClass } from "@/design/tokens";
import { useSeen } from "@/social/diary/hooks";
import { Image } from "@/design";
import { Part } from "@/motion/choreography/stage";
import { Tilt } from "@/motion/effects/tilt";
import { type Awards, type PersonDetails, tmdbImageUrl } from "@/lib/tmdb";
import type { LifeFacts, SocialLink } from "./model";
import { PersonPart } from "./theme";
import { PERSON_FALLBACK_ICON } from "./chrome";

function lifeFacts(
  role: string | null,
  { age, born, died, place }: LifeFacts,
): string[] {
  const dates =
    born && died
      ? `${born} – ${died}`
      : born
        ? `Born ${born}`
        : died
          ? `Died ${died}`
          : null;
  const years = age === null ? null : died ? `Aged ${age}` : `Age ${age}`;
  return [role, dates, place, years].filter((fact): fact is string =>
    Boolean(fact),
  );
}

function Stat({
  index,
  label,
  value,
}: {
  index: number;
  label: string;
  value: ReactNode;
}) {
  return (
    <PersonPart as="li" className={PERSON_HERO.stat} index={index} name="stat">
      <span className={PERSON_HERO.statValue}>{value}</span>
      <span className={PERSON_HERO.statLabel}>{label}</span>
    </PersonPart>
  );
}

function AwardStat({
  awards,
  index,
}: {
  awards: Promise<Awards | null>;
  index: number;
}) {
  const resolved = use(awards);
  if (!resolved || resolved.organizations.length === 0) return null;
  const { wins } = resolved;
  const nominations = wins + resolved.nominations;
  return wins > 0 ? (
    <Stat
      index={index}
      label={wins === 1 ? "Win" : "Wins"}
      value={
        <>
          <Icon className="text-rated" icon="solar:cup-star-bold" size={14} />
          {wins}
        </>
      }
    />
  ) : (
    <Stat
      index={index}
      label={nominations === 1 ? "Nomination" : "Nominations"}
      value={String(nominations)}
    />
  );
}

function SeenStat({ index, total }: { index: number; total: number }) {
  const { known, watched } = useSeen();
  if (!known || total === 0) return null;
  return (
    <Stat
      index={index}
      label="Seen"
      value={
        <>
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-watched"
          />
          {watched.size}
          <span className="text-content-quaternary">/{total}</span>
        </>
      }
    />
  );
}

function AccountLink({
  index,
  link,
  name,
}: {
  index: number;
  link: SocialLink;
  name: string;
}) {
  const highlight = useHighlight(link.key, "rounded-full bg-fill-hover");

  return (
    <li className="relative isolate">
      {highlight.node}
      <PersonPart index={index} name="link">
        <Tooltip position="top" text={link.label}>
          <ExternalLink
            aria-label={`${name} on ${link.label}`}
            className="center relative z-10 size-control-chrome rounded-full text-content-tertiary hover:text-content"
            href={link.url}
            referrerPolicy="no-referrer"
            {...highlight.props}
          >
            <Icon icon={link.icon} size={20} />
          </ExternalLink>
        </Tooltip>
      </PersonPart>
    </li>
  );
}

function AccountLinks({
  links,
  name,
}: {
  links: readonly SocialLink[];
  name: string;
}) {
  return (
    <HighlightGroup>
      <ul aria-label="Profiles" className={PERSON_HERO.links}>
        {links.map((link, index) => (
          <AccountLink index={index} key={link.key} link={link} name={name} />
        ))}
      </ul>
    </HighlightGroup>
  );
}

function Portrait({
  person,
}: {
  person: Pick<PersonDetails, "id" | "name" | "profilePath">;
}) {
  const path = person.profilePath;

  return (
    <ArtworkPrint
      alt={person.name}
      className={PERSON_HERO.portrait}
      fallbackIcon={PERSON_FALLBACK_ICON}
      frameClassName={PERSON_HERO.portraitFrame}
      part="portrait"
      src={tmdbImageUrl("profile", path, "h632")}
    />
  );
}

export function PersonCover({
  awards,
  facts,
  films,
  links,
  person,
  role,
  seenTotal,
  span,
}: {
  awards: Promise<Awards | null>;
  facts: LifeFacts;
  films: number;
  links: readonly SocialLink[];
  person: Pick<PersonDetails, "id" | "name" | "profilePath">;
  role: string | null;
  seenTotal: number;
  span: { first: number; last: number } | null;
}) {
  const life = lifeFacts(role, facts);

  return (
    <header className={PERSON_HERO.head}>
      <Portrait person={person} />

      <PersonPart
        as="h1"
        className={cn(personNameClass(person.name), PERSON_HERO.name)}
        name="name"
      >
        {person.name}
      </PersonPart>

      {life.length > 0 ? (
        <PersonPart as="ul" className={PERSON_HERO.facts} name="life">
          {life.map((fact) => (
            <li className={PERSON_HERO.fact} key={fact}>
              {fact}
            </li>
          ))}
        </PersonPart>
      ) : null}

      <ul aria-label="Career" className={PERSON_HERO.stats}>
        {films > 0 ? (
          <Stat
            index={0}
            label={films === 1 ? "Film" : "Films"}
            value={String(films)}
          />
        ) : null}
        {span && span.last > span.first ? (
          <Stat index={1} label="Career" value={`${span.first}–${span.last}`} />
        ) : null}
        <Suspense fallback={null}>
          <AwardStat awards={awards} index={2} />
        </Suspense>
        <SeenStat index={3} total={seenTotal} />
      </ul>

      {links.length > 0 ? (
        <AccountLinks links={links} name={person.name} />
      ) : null}
    </header>
  );
}

function ArtworkPrint({
  alt,
  className = "w-full shrink-0",
  fallbackIcon,
  frameClassName,
  part,
  src,
}: {
  alt: string;
  className?: string;
  fallbackIcon: string;
  frameClassName: string;
  part: string;
  src: string | null;
}) {
  return (
    <Tilt
      className={className}
      frameClassName={`overflow-hidden ${frameClassName}`}
    >
      {() => (
        <Part
          className="absolute inset-0 overflow-hidden rounded-[inherit]"
          name={part}
        >
          <div className="absolute inset-0">
            <Image
              alt={alt}
              className="object-cover"
              fallback={
                <div className="center h-full w-full text-content-quaternary ring-1 ring-border ring-inset">
                  <Icon icon={fallbackIcon} size={40} />
                </div>
              }
              fetchPriority="high"
              loading="eager"
              sizes="(min-width: 1280px) 384px, (min-width: 1024px) 320px, 320px"
              src={src}
            />
          </div>
        </Part>
      )}
    </Tilt>
  );
}

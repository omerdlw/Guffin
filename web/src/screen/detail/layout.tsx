import type { CSSProperties, JSX, ReactNode } from "react";
import {
  cn,
  COLUMNS_CLASS,
  DETAIL,
  FILM_CONTAINER_CLASS,
  HEADER_CLASS,
  HERO_HEADER_CLASS,
  MOVIE_HERO,
  PAGE_CLASS,
  pageBodyClass,
  TONE,
} from "@/design/tokens";
import { type Awards, tmdbImageUrl } from "@/lib/tmdb";
import {
  type AwardsGrouping,
  type AwardsLook,
  AwardsView,
} from "@/screen/detail/awards";
import { hasAwards } from "@/screen/detail/awards-data";
import type { Fact, FactName } from "./model";
import {
  DetailExpose,
  DetailHeader,
  DetailPart,
  DetailSection,
  DetailWallStage,
} from "./theme";
import { DockClear } from "@/design/dock/control";
import { FactLink } from "@/design/dock/link";
import { Image } from "@/design/primitives/image";
import { tipProps } from "@/design/primitives/tip";
import { Tooltip } from "@/design/primitives/tooltip";

const STAGE_LOOK: AwardsLook = {
  button: "rounded-full",
  poster: "rounded-thumb",
  shape: "pill",
};

function FactNames({
  index,
  max,
  names,
}: {
  index: number;
  max: number;
  names: readonly FactName[];
}) {
  const visible = names.slice(0, max);
  const hidden = names.slice(max);
  return (
    <>
      {visible.map((name, at) => {
        const text = (
          <DetailExpose index={index} part="value" text={name.text} />
        );
        return (
          <span key={`${name.text}-${at}`}>
            {name.href ? (
              <DetailPart as="span" index={index} name="value">
                <FactLink
                  href={name.href}
                  label={name.text}
                  {...tipProps(name.text, { image: name.image, side: "top" })}
                >
                  {text}
                </FactLink>
              </DetailPart>
            ) : (
              text
            )}
          </span>
        );
      })}
      {hidden.length > 0 ? (
        <Tooltip
          position="top"
          text={hidden.map((name) => name.text).join(", ")}
          triggerClassName="inline-block cursor-help"
        >
          <DetailExpose
            className="text-footnote font-bold text-content-secondary"
            index={index}
            part="value"
            text={`+${hidden.length}`}
          />
        </Tooltip>
      ) : null}
    </>
  );
}

function FactText({ children, index }: { children: string; index: number }) {
  return <DetailExpose index={index} part="value" text={children} />;
}

export const namesFact = (
  label: string,
  max: number,
  names: readonly FactName[],
): Fact => ({
  label,
  value: (index) => <FactNames index={index} max={max} names={names} />,
});

export const textFact = (label: string, text: string): Fact => ({
  label,
  value: (index) => <FactText index={index}>{text}</FactText>,
});

export function DetailCredits({
  facts,
}: {
  facts: readonly Fact[];
}): JSX.Element | null {
  if (facts.length === 0) return null;
  return (
    <dl className={MOVIE_HERO.credits}>
      {facts.map((fact, index) => (
        <DetailPart
          className={MOVIE_HERO.credit}
          index={index}
          key={fact.label}
          name="row"
        >
          <dt className={MOVIE_HERO.creditLabel}>
            <DetailExpose index={index} part="label" text={fact.label} />
          </dt>
          <dd className={MOVIE_HERO.creditValue}>{fact.value(index)}</dd>
        </DetailPart>
      ))}
    </dl>
  );
}

export function DetailHeroFacts({
  certificate = null,
  facts,
  genres = "",
}: {
  certificate?: string | null;
  facts: readonly string[];
  genres?: string;
}): JSX.Element {
  const lead = certificate ? 1 : 0;
  return (
    <ul className={MOVIE_HERO.facts}>
      {certificate ? (
        <DetailPart as="li" className={MOVIE_HERO.fact} index={0} name="meta">
          <span
            aria-label={`Rated ${certificate}`}
            className={MOVIE_HERO.plate}
          >
            {certificate}
          </span>
        </DetailPart>
      ) : null}
      {facts.map((fact, index) => (
        <DetailPart
          as="li"
          className={MOVIE_HERO.fact}
          index={lead + index}
          key={fact}
          name="meta"
        >
          {fact}
        </DetailPart>
      ))}
      {genres ? (
        <DetailPart
          as="li"
          className={cn(MOVIE_HERO.fact, MOVIE_HERO.genres)}
          index={lead + facts.length}
          name="meta"
        >
          {genres}
        </DetailPart>
      ) : null}
    </ul>
  );
}

export function DetailLayout({
  after,
  backdrop,
  className,
  header,
  hero = false,
  intermission,
  main,
  tall = false,
  wall,
}: {
  after?: ReactNode;
  backdrop: ReactNode | null;
  className: string;
  header: ReactNode;
  hero?: boolean;
  intermission: ReactNode;
  main: ReactNode;
  tall?: boolean;
  wall: ReactNode;
}): JSX.Element {
  return (
    <main
      id="main"
      className={`${className} ui-scene overflow-x-clip ${PAGE_CLASS}`}
      data-cinematic=""
    >
      <DockClear extra="2rem" />
      {intermission}
      <DetailWallStage wall={wall}>
        <div className={FILM_CONTAINER_CLASS}>
          {backdrop}

          <div className={pageBodyClass(Boolean(backdrop), tall)}>
            <div className={COLUMNS_CLASS}>
              <header className={hero ? HERO_HEADER_CLASS : HEADER_CLASS}>
                {header}
              </header>

              {main}
            </div>

            {after}
          </div>
        </div>
      </DetailWallStage>
    </main>
  );
}

const LOGO_WIDTH = 500;

/** A flat one-colour logo is heavier than a drawn one of the same size. */
const MONO_SPAN = 0.86;

export function DetailLogo({
  logo,
  title,
}: {
  logo: { aspect: number; mono: boolean; path: string };
  title: string;
}): JSX.Element {
  const span = Math.sqrt(logo.aspect) * (logo.mono ? MONO_SPAN : 1);
  return (
    <DetailPart name="logo">
      <Image
        alt={title}
        className={cn(DETAIL.logoArea, logo.mono && DETAIL.logoMono)}
        fit="contain"
        height={Math.round(LOGO_WIDTH / logo.aspect)}
        layout="intrinsic"
        priority
        src={tmdbImageUrl("logo", logo.path, "w500")}
        srcSet={`${tmdbImageUrl("logo", logo.path, "w500")} 1x, ${tmdbImageUrl("logo", logo.path, "original")} 2x`}
        style={{ "--logo-span": span.toFixed(3) } as CSSProperties}
        width={LOGO_WIDTH}
      />
    </DetailPart>
  );
}

export function Heading({
  actions,
  progress,
  title,
}: {
  actions?: ReactNode;
  progress?: number;
  title: string;
}) {
  return (
    <DetailHeader
      actions={actions}
      nameClassName={`min-w-0 ${TONE.label} text-content-secondary`}
      part="header"
      progress={progress}
      title={title}
    />
  );
}

export async function DetailAwards({
  awards,
  groupings,
  showRecipients = false,
}: {
  awards: Promise<Awards | null>;
  groupings: readonly AwardsGrouping[];
  showRecipients?: boolean;
}): Promise<JSX.Element | null> {
  const resolved = await awards;
  if (!hasAwards(resolved)) return null;

  return (
    <DetailSection className="flex w-full flex-col" cue="awards">
      <Heading title="Awards" />
      <DetailPart name="awards">
        <AwardsView
          awards={resolved}
          groupings={groupings}
          look={STAGE_LOOK}
          showRecipients={showRecipients}
        />
      </DetailPart>
    </DetailSection>
  );
}

export function DetailReviewsLayout({
  backdrop,
  className,
  header,
  intermission,
  main,
}: {
  backdrop: ReactNode | null;
  className: string;
  header: ReactNode;
  intermission: ReactNode;
  main: ReactNode;
}): JSX.Element {
  return (
    <main
      id="main"
      className={`${className} ui-scene overflow-x-clip ${PAGE_CLASS}`}
      data-cinematic=""
    >
      <DockClear extra="2rem" />
      {intermission}
      <DetailWallStage wall={null}>
        <div className={FILM_CONTAINER_CLASS}>
          {backdrop}
          <div
            className={`${pageBodyClass(Boolean(backdrop), "short")} mx-auto max-w-3xl items-center`}
          >
            <header className="relative flex w-full min-w-0 flex-col items-center text-center">
              {header}
            </header>
            <div className="flex w-full min-w-0 flex-col">{main}</div>
          </div>
        </div>
      </DetailWallStage>
    </main>
  );
}

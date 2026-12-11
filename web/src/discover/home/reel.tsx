"use client";

import { type JSX, type ReactNode, useEffect, useRef, useState } from "react";
import { BackdropProjection, Button, cn, Icon, Image } from "@/design";
import { DETAIL, HOME, MOVIE_HERO, TONE } from "@/design/tokens";
import { useAuth, useOpenSignIn } from "@/social/account/auth/provider";
import { AvatarStack } from "@/social/follows/social-proof";
import { tmdbImageUrl } from "@/lib/tmdb";
import { formatCompact, formatRuntime } from "@/lib/format";
import { accountHref, titleHref } from "@/lib/site";
import {
  ambientImage,
  type Feature,
  type HomeMode,
  REEL_BLEED,
  REEL_CLASS,
  REEL_MARK_BOX,
  REEL_MASK,
} from "./model";
import { HomeDock, ModeDock } from "./dock";
import {
  HomePart,
  HomeSection,
  HomeSwap,
  HomeText,
  useHomeLead,
} from "./theme";

const BLEED = REEL_BLEED;

const SCRIM_FADE = "mask-b-from-40%";

const original = (path: string) => tmdbImageUrl("backdrop", path, "original")!;

const PICK_LINE =
  "relative mt-1 block h-0.5 overflow-hidden rounded-full bg-border-strong group-hover:bg-content-quaternary";

const pad = (number: number) => String(number).padStart(2, "0");

const REEL_CUT = 1.618;

const featureKey = (film: Feature) => `${film.media}:${film.id}`;

const openLabel = (film: Feature) =>
  film.media === "series" ? "Open series" : "Open film";

function useInView() {
  const root = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(Boolean(entry?.isIntersecting)),
      { threshold: 0.25 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return { inView, root };
}

const MARK_BOX = REEL_MARK_BOX;

const logoSources = (path: string) => ({
  full: tmdbImageUrl("logo", path, "original")!,
  w500: tmdbImageUrl("logo", path, "w500")!,
});

function useWarmMarks(features: Feature[]) {
  useEffect(() => {
    for (const film of features) {
      if (!film.logo) continue;
      const { full, w500 } = logoSources(film.logo.path);
      const mark = new window.Image();
      mark.decoding = "async";
      mark.srcset = `${w500} 1x, ${full} 2x`;
      mark.src = w500;
    }
  }, [features]);
}

function Title({ cut, film }: { cut: boolean; film: Feature }): JSX.Element {
  if (!film.logo) {
    return (
      <div className="mt-5 min-w-0">
        <HomeText
          as="h2"
          className={HOME.reelTitle}
          part={cut ? "cutRack" : "headline"}
          text={film.title}
        />
      </div>
    );
  }
  const { full, w500 } = logoSources(film.logo.path);
  return (
    <HomePart as="h2" className="mt-5 flex" name={cut ? "cutLogo" : "logo"}>
      <img
        alt={film.title}
        className={cn(
          "h-auto w-auto object-contain object-left-bottom",
          HOME.reelLogo,
          film.logo.mono && `${HOME.reelLogoMono} ${DETAIL.logoLit}`,
        )}
        decoding="async"
        height={Math.round(500 / film.logo.aspect)}
        src={w500}
        srcSet={`${w500} 1x, ${full} 2x`}
        width={500}
      />
    </HomePart>
  );
}

function Eyebrow({ cut, film }: { cut: boolean; film: Feature }): JSX.Element {
  const social = film.social;
  return (
    <HomePart
      className="flex flex-wrap items-center gap-x-3 gap-y-2 on-media"
      name={cut ? "cutRack" : "eyebrow"}
    >
      <span className={`${TONE.label} text-accent`}>
        {film.trending ? `Trending · No. ${film.trending}` : "Members’ pick"}
      </span>
      {social && social.watchers > 0 ? (
        <span className="inline-flex items-center gap-2 text-footnote font-medium text-content-tertiary tabular-nums">
          {social.faces.length > 0 ? (
            <AvatarStack
              people={social.faces
                .slice(0, 3)
                .map((face) => ({ ...face, id: face.username }))}
              round
              size={18}
            />
          ) : null}
          {formatCompact(social.watchers)} members have seen it
          {social.rating ? (
            <span className="inline-flex items-center gap-1 text-content">
              <Icon className="text-rated" icon="solar:star-bold" size={12} />
              {social.rating.toFixed(1)}
            </span>
          ) : null}
        </span>
      ) : null}
    </HomePart>
  );
}

function Facts({ cut, film }: { cut: boolean; film: Feature }): JSX.Element {
  const facts = [
    film.year,
    film.genres.slice(0, 2).join(" / "),
    film.seasons
      ? `${film.seasons} ${film.seasons === 1 ? "season" : "seasons"}`
      : film.runtime
        ? formatRuntime(film.runtime)
        : null,
  ].filter(Boolean);

  return (
    <ul className={`${HOME.reelFacts} on-media`}>
      {facts.map((fact, index) => (
        <HomePart
          as="li"
          className={MOVIE_HERO.fact}
          index={index}
          key={String(fact)}
          name={cut ? "cutRack" : "meta"}
        >
          {fact}
        </HomePart>
      ))}
    </ul>
  );
}

function Actions({
  cut,
  film,
  username,
}: {
  cut: boolean;
  film: Feature;
  username: string | null;
}): JSX.Element {
  const auth = useAuth();
  const openSignIn = useOpenSignIn();
  const member = Boolean(username) || auth.isAuthenticated;

  return (
    <HomePart
      className="flex flex-wrap items-center gap-3"
      name={cut ? "cutRack" : "actions"}
    >
      <Button
        href={titleHref(film.media, film.id)}
        intent="primary"
        shape="pill"
        size="lg"
      >
        <Icon icon="solar:play-bold" size={16} />
        {openLabel(film)}
      </Button>
      {member ? (
        username ? (
          <Button
            href={accountHref(username)}
            intent="glass"
            shape="pill"
            size="lg"
          >
            <Icon icon="solar:notebook-bold" size={16} />
            Your library
          </Button>
        ) : null
      ) : (
        <Button intent="glass" onClick={openSignIn} shape="pill" size="lg">
          Build your library
          <span className="font-normal opacity-70">· free</span>
        </Button>
      )}
    </HomePart>
  );
}

function Copy({
  cut,
  film,
  username,
}: {
  cut: boolean;
  film: Feature;
  username: string | null;
}): JSX.Element {
  return (
    <div className={`flex ${HOME.reelCopy} flex-col`}>
      <div className={MARK_BOX}>
        <Eyebrow cut={cut} film={film} />
        <Title cut={cut} film={film} />
      </div>
      <div className="mt-8">
        <Facts cut={cut} film={film} />
      </div>
      <HomeText
        as="p"
        className={HOME.reelLogline}
        part={cut ? "cutRack" : "copy"}
        text={film.logline ?? ""}
      />
      <div className="mt-8">
        <Actions cut={cut} film={film} username={username} />
      </div>
    </div>
  );
}

function Strip({
  at,
  features,
  onChoose,
  onDone,
  playing,
  round,
}: {
  at: number;
  features: Feature[];
  onChoose: (index: number) => void;
  onDone: () => void;
  playing: boolean;
  round: number;
}): JSX.Element {
  return (
    <ol className={HOME.reelStrip}>
      {features.map((film, index) => {
        const active = index === at;
        const poster = tmdbImageUrl("poster", film.posterPath, "w185");
        return (
          <li
            className={`${HOME.reelStripItem} on-media`}
            key={featureKey(film)}
          >
            <HomePart className="group" index={index} name="pick">
              <Button
                aria-current={active ? "true" : undefined}
                aria-label={`Show ${film.title}`}
                className={HOME.reelPick}
                data-active={active ? "" : undefined}
                onClick={() => onChoose(index)}
              >
                <span
                  className={`relative block aspect-poster w-11 shrink-0 overflow-hidden rounded-thumb bg-surface-raised group-hover:opacity-100 ${
                    active ? "opacity-100" : "opacity-60"
                  }`}
                >
                  {poster ? (
                    <Image
                      alt=""
                      className="object-cover"
                      sizes="44px"
                      src={poster}
                      wrapperClassName="absolute inset-0"
                    />
                  ) : null}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-caption font-medium text-content-quaternary tabular-nums">
                    {pad(index + 1)}
                  </span>
                  <span
                    className={`truncate text-body font-semibold group-hover:text-content ${
                      active ? "text-content" : "text-content-tertiary"
                    }`}
                  >
                    {film.title}
                  </span>
                  <span className="truncate text-footnote text-content-tertiary tabular-nums">
                    {[film.year, film.genres[0]].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </Button>
              <HomePart className={PICK_LINE} index={index} name="stripLine">
                {active && playing ? (
                  <span
                    className="absolute inset-0 block rounded-full bg-content"
                    data-part="tick"
                    key={`${featureKey(film)}-${round}`}
                    onAnimationEnd={(event) => {
                      if (event.target === event.currentTarget) onDone();
                    }}
                  />
                ) : active ? (
                  <span className="absolute inset-0 block rounded-full bg-content" />
                ) : null}
              </HomePart>
            </HomePart>
          </li>
        );
      })}
    </ol>
  );
}

function Welcome({ mode }: { mode: HomeMode }): JSX.Element {
  return (
    <HomeSection
      as="div"
      className={cn(REEL_CLASS, "relative flex flex-col justify-end")}
      cue="opening"
      now
    >
      <HomeText
        as="p"
        className={`${TONE.label} text-accent`}
        part="eyebrow"
        text={mode === "series" ? "Series" : "Films"}
      />
      <h2 className="mt-5 text-balance text-content">
        <HomeText
          as="span"
          className={`block ${HOME.reelTitle}`}
          part="headline"
          text={
            mode === "series"
              ? "Find your next binge."
              : "Find your next watch."
          }
        />
      </h2>
    </HomeSection>
  );
}

const CUT_PATIENCE_MS = 1600;

/** How long the page waits for the picture before the titles play. */
const PREMIERE_HOLD_MS = 900;

export function HomeReel({
  features,
  greeting = null,
  mode,
  username,
}: {
  features: Feature[];
  greeting?: ReactNode;
  mode: HomeMode;
  username: string | null;
}): JSX.Element {
  const setLead = useHomeLead();
  const { inView, root } = useInView();
  useWarmMarks(features);
  const [at, setAt] = useState(0);
  const [shown, setShown] = useState(0);
  const [round, setRound] = useState(0);
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(true);
  const [cut, setCut] = useState(false);
  const [waited, setWaited] = useState(false);
  const chosen = features[at] ?? features[0] ?? null;
  const film = features[shown] ?? chosen;
  const first = features[0] ?? null;
  const following =
    features.length > 1 ? features[(at + 1) % features.length] : null;

  // the page's light follows the reel only while the reel is on screen
  useEffect(() => {
    if (inView) setLead(ambientImage(film?.backdropPath ?? null));
  }, [film, inView, setLead]);

  // the page holds a moment for the picture, so the titles come out of it
  useEffect(() => {
    const limit = setTimeout(() => setWaited(true), PREMIERE_HOLD_MS);
    return () => clearTimeout(limit);
  }, []);

  useEffect(() => {
    const sync = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  useEffect(() => {
    if (shown === at) return;
    const wait = setTimeout(() => {
      setShown(at);
      setCut(true);
    }, CUT_PATIENCE_MS);
    return () => clearTimeout(wait);
  }, [at, shown]);

  if (!film || !chosen || !first) {
    return (
      <>
        <ModeDock mode={mode} />
        <Welcome mode={mode} />
      </>
    );
  }

  const choose = (index: number) => {
    setAt(index);
    setRound((count) => count + 1);
  };

  const cutTo = (src: string) => {
    const index = features.findIndex(
      (feature) => original(feature.backdropPath) === src,
    );
    if (index !== -1) {
      setShown(index);
      setCut(true);
    }
  };

  return (
    <div
      className={cn(REEL_CLASS, "relative flex flex-col justify-end")}
      data-curtain={!ready && !waited ? "" : undefined}
      data-ready={ready ? "" : undefined}
      ref={root}
    >
      <HomeDock film={film} mode={mode} shown={inView} />

      <div aria-hidden="true" className={cn(BLEED, "-bottom-24")}>
        <HomePart className="absolute inset-0" name="backdrop">
          <BackdropProjection
            cut={REEL_CUT}
            mask={REEL_MASK}
            onCut={cutTo}
            onReady={() => setReady(true)}
            premiere
            size="fill"
            src={original(first.backdropPath)}
            still={at === 0 ? null : original(chosen.backdropPath)}
            upcoming={following ? original(following.backdropPath) : null}
            wipe
          />
        </HomePart>
      </div>
      <div
        aria-hidden="true"
        className={cn(
          BLEED,
          SCRIM_FADE,
          "-bottom-24 bg-linear-to-r from-surface/80 via-surface/25 to-transparent",
        )}
      />
      <div
        aria-hidden="true"
        className={cn(
          BLEED,
          SCRIM_FADE,
          "-bottom-24 bg-linear-to-t from-surface via-surface/70 via-45% to-transparent to-85% sm:via-surface/50 sm:via-30% sm:to-70%",
        )}
      />

      {greeting ? (
        <div className="relative z-10 mb-auto">{greeting}</div>
      ) : null}
      <div
        className={`relative z-10 grid w-full grid-cols-1 items-end gap-x-16 gap-y-8 ${HOME.reelGrid}`}
      >
        <HomeSection as="div" className="min-w-0" cue="opening" now>
          <HomeSwap cue="feature" id={featureKey(film)}>
            <Copy cut={cut} film={film} username={username} />
          </HomeSwap>
        </HomeSection>
        {features.length > 1 ? (
          <Strip
            at={at}
            features={features}
            onChoose={choose}
            onDone={() => choose((at + 1) % features.length)}
            playing={inView && visible}
            round={round}
          />
        ) : null}
      </div>
    </div>
  );
}

"use client";

import { type JSX, useEffect, useMemo, useRef, useState } from "react";
import {
  useDockActionClass,
  useDockActions,
  useDockRegistration,
} from "@omerdlw/base-framework/dock";
import {
  ActionIcon,
  ActionLabel,
  BACKDROP_FILL,
  Button,
  cn,
  DockAction,
  Icon,
  Image,
} from "@/ui";
import { DETAIL, HOME, MOVIE_HERO, TONE } from "@/ui/tokens";
import { useAuth, useOpenSignIn } from "@/features/auth/provider";
import { BackdropProjection } from "@/features/detail-page/components/stage";
import { AvatarStack } from "@/features/social/components/social-proof";
import { tmdbImageUrl } from "@/infrastructure/tmdb/model";
import { beat } from "@/motion/choreography/pace";
import { formatCompact, formatRuntime } from "@/shared/format";
import { accountHref, movieHref } from "@/shared/site";
import {
  ambientImage,
  type Feature,
  REEL_BLEED,
  REEL_CLASS,
  REEL_MARK_BOX,
  REEL_MASK,
} from "../model";
import {
  HomePart,
  HomeSection,
  HomeSwap,
  HomeText,
  useHomeLead,
} from "../motion";

const FALLBACK_ICON = "solar:clapperboard-play-bold";

const BLEED = REEL_BLEED;

const SCRIM_FADE = "mask-b-from-40%";

const original = (path: string) => tmdbImageUrl("backdrop", path, "original")!;

const PICK_LINE =
  "relative mt-2 block h-0.5 overflow-hidden rounded-full bg-line";

const REEL_CUT = beat(1);

const featureKey = (film: Feature) => String(film.id);

function FilmDock({ film, shown }: { film: Feature; shown: boolean }): null {
  const actionClass = useDockActionClass();
  const { navigate } = useDockActions();

  const config = useMemo(
    () =>
      shown
        ? {
            action: (
              <DockAction>
                <Button
                  aria-label={`Open ${film.title}`}
                  className={actionClass({ className: "w-full" })}
                  onClick={() => void navigate(movieHref(film.id))}
                  type="button"
                >
                  <ActionIcon icon="solar:play-bold" />
                  <ActionLabel>Open film</ActionLabel>
                </Button>
              </DockAction>
            ),
            description:
              [film.year, ...film.genres].filter(Boolean).join(" · ") ||
              undefined,
            icon:
              tmdbImageUrl("poster", film.posterPath, "w185") ?? FALLBACK_ICON,
            path: "/",
            title: film.title,
          }
        : null,
    [actionClass, film, navigate, shown],
  );

  useDockRegistration(config);
  return null;
}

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

function Title({ film }: { film: Feature }): JSX.Element {
  if (!film.logo) {
    return (
      <div className="mt-fib-4 min-w-0">
        <HomeText
          as="h2"
          className={HOME.reelTitle}
          part="headline"
          text={film.title}
        />
      </div>
    );
  }
  const { full, w500 } = logoSources(film.logo.path);
  return (
    <HomePart as="h2" className="mt-fib-4 flex" name="logo">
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

function Eyebrow({ film }: { film: Feature }): JSX.Element {
  const social = film.social;
  return (
    <HomePart
      className="flex flex-wrap items-center gap-x-3 gap-y-2"
      name="eyebrow"
    >
      <span className={`${TONE.label} text-grade`}>
        {film.trending ? `Trending · No. ${film.trending}` : "Members’ pick"}
      </span>
      {social && social.watchers > 0 ? (
        <span className="inline-flex items-center gap-2 type-meta font-medium text-ink-body tabular-nums">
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
            <span className="inline-flex items-center gap-1 text-ink">
              <Icon className="text-rated" icon="solar:star-bold" size={12} />
              {social.rating.toFixed(1)}
            </span>
          ) : null}
        </span>
      ) : null}
    </HomePart>
  );
}

function Facts({ film }: { film: Feature }): JSX.Element {
  const facts = [
    film.year,
    film.genres.slice(0, 2).join(" / "),
    film.runtime ? formatRuntime(film.runtime) : null,
  ].filter(Boolean);

  return (
    <HomePart as="ul" className={HOME.reelFacts} name="meta">
      {facts.map((fact) => (
        <li className={MOVIE_HERO.fact} key={String(fact)}>
          {fact}
        </li>
      ))}
    </HomePart>
  );
}

function Actions({
  film,
  username,
}: {
  film: Feature;
  username: string | null;
}): JSX.Element {
  const auth = useAuth();
  const openSignIn = useOpenSignIn();
  const member = Boolean(username) || auth.isAuthenticated;

  return (
    <HomePart className="flex flex-wrap items-center gap-3" name="actions">
      <Button href={movieHref(film.id)} intent="primary" shape="pill" size="lg">
        <Icon icon="solar:play-bold" size={16} />
        Open film
      </Button>
      {member ? (
        username ? (
          <Button
            href={`${accountHref(username)}/diary`}
            intent="glass"
            shape="pill"
            size="lg"
          >
            <Icon icon="solar:notebook-bold" size={16} />
            Your diary
          </Button>
        ) : null
      ) : (
        <Button intent="glass" onClick={openSignIn} shape="pill" size="lg">
          Start your diary
          <span className="font-normal opacity-70">· free</span>
        </Button>
      )}
    </HomePart>
  );
}

function Copy({
  film,
  username,
}: {
  film: Feature;
  username: string | null;
}): JSX.Element {
  return (
    <div className={`flex ${HOME.reelCopy} flex-col`}>
      <div className={MARK_BOX}>
        <Eyebrow film={film} />
        <Title film={film} />
      </div>
      <div className="mt-fib-5">
        <Facts film={film} />
      </div>
      <HomeText
        as="p"
        className={HOME.reelLogline}
        part="copy"
        text={film.logline ?? ""}
      />
      <div className="mt-fib-5">
        <Actions film={film} username={username} />
      </div>
    </div>
  );
}

function Picks({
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
    <HomePart as="ol" className={HOME.reelPicks} name="picks">
      {features.map((film, index) => {
        const active = index === at;
        return (
          <HomePart
            as="li"
            className="shrink-0 lg:shrink"
            index={index}
            key={featureKey(film)}
            name="pick"
          >
            <button
              aria-current={active ? "true" : undefined}
              aria-label={`Show ${film.title}`}
              className={HOME.reelPick}
              data-active={active ? "" : undefined}
              data-cursor-shape="[data-slot=frame]"
              data-slot="thumb"
              onClick={() => onChoose(index)}
              type="button"
            >
              <span
                className="relative block aspect-video w-20 shrink-0 overflow-hidden rounded-thumb bg-plate"
                data-cursor-frame=""
                data-slot="frame"
              >
                <Image
                  alt=""
                  className="object-cover"
                  sizes="80px"
                  src={tmdbImageUrl("backdrop", film.backdropPath, "w300")!}
                  wrapperClassName="absolute inset-0"
                />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate type-control font-semibold text-ink">
                  {film.title}
                </span>
                <span className="truncate type-meta text-ink-muted tabular-nums">
                  {[film.year, film.genres[0]].filter(Boolean).join(" · ")}
                </span>
              </span>
            </button>
            <span className={PICK_LINE}>
              {active && playing ? (
                <span
                  className="absolute inset-0 block rounded-full bg-ink"
                  data-part="tick"
                  key={`${featureKey(film)}-${round}`}
                  onAnimationEnd={(event) => {
                    if (event.target === event.currentTarget) onDone();
                  }}
                />
              ) : active ? (
                <span className="absolute inset-0 block rounded-full bg-ink" />
              ) : null}
            </span>
          </HomePart>
        );
      })}
    </HomePart>
  );
}

function Welcome(): JSX.Element {
  return (
    <HomeSection
      as="div"
      className={cn(REEL_CLASS, "relative flex flex-col justify-end")}
      cue="opening"
      now
    >
      <HomeText
        as="p"
        className={`${TONE.label} text-grade`}
        part="eyebrow"
        text="The film diary"
      />
      <h2 className="mt-5 text-balance text-ink">
        <HomeText
          as="span"
          className={`block ${HOME.reelTitle}`}
          part="headline"
          text="Every film you’ve seen."
        />
      </h2>
    </HomeSection>
  );
}

const CUT_PATIENCE_MS = 1600;

export function HomeReel({
  features,
  username,
}: {
  features: Feature[];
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
  const chosen = features[at] ?? features[0] ?? null;
  const film = features[shown] ?? chosen;
  const first = features[0] ?? null;
  const following =
    features.length > 1 ? features[(at + 1) % features.length] : null;

  useEffect(() => {
    setLead(ambientImage(film?.backdropPath ?? null));
  }, [film, setLead]);

  useEffect(() => {
    const sync = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  useEffect(() => {
    if (shown === at) return;
    const wait = setTimeout(() => setShown(at), CUT_PATIENCE_MS);
    return () => clearTimeout(wait);
  }, [at, shown]);

  if (!film || !chosen || !first) return <Welcome />;

  const choose = (index: number) => {
    setAt(index);
    setRound((count) => count + 1);
  };

  const cutTo = (src: string) => {
    const index = features.findIndex(
      (feature) => original(feature.backdropPath) === src,
    );
    if (index !== -1) setShown(index);
  };

  return (
    <div
      className={cn(REEL_CLASS, "relative flex flex-col justify-end")}
      data-ready={ready ? "" : undefined}
      ref={root}
    >
      <FilmDock film={film} shown={inView} />

      <div aria-hidden="true" className={cn(BLEED, "-bottom-24")}>
        <HomePart className="absolute inset-0" name="backdrop">
          <BackdropProjection
            className={BACKDROP_FILL}
            cut={REEL_CUT}
            mask={REEL_MASK}
            onCut={cutTo}
            onReady={() => setReady(true)}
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
          "-bottom-24 bg-linear-to-r from-page/80 via-page/25 to-transparent",
        )}
      />
      <div
        aria-hidden="true"
        className={cn(
          BLEED,
          SCRIM_FADE,
          "-bottom-24 bg-linear-to-t from-page via-page/70 via-45% to-transparent to-85% sm:via-page/50 sm:via-30% sm:to-70%",
        )}
      />

      <div
        className={`relative z-10 grid w-full grid-cols-1 items-end gap-x-16 gap-y-10 ${HOME.reelGrid}`}
      >
        <HomeSection as="div" className="min-w-0" cue="opening" now>
          <HomeSwap cue="feature" id={featureKey(film)}>
            <Copy film={film} username={username} />
          </HomeSwap>
        </HomeSection>
        {features.length > 1 ? (
          <Picks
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

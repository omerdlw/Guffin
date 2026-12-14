"use client";

import {
  type JSX,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  BackdropProjection,
  Button,
  cn,
  DockClear,
  Icon,
  Image,
} from "@/design";
import { DETAIL, HOME, MOVIE_HERO, TONE } from "@/design/tokens";
import { useAuth, useOpenSignIn } from "@/social/account/auth/provider";
import { AvatarStack } from "@/social/follows/social-proof";
import { useReducedMotion } from "@/motion";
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
  REEL_DRIFT,
  REEL_HOLD,
  REEL_OPENING,
  useHomeLead,
} from "./theme";

const BLEED = REEL_BLEED;

const SCRIM_FADE = "mask-b-from-40%";

const original = (path: string) => tmdbImageUrl("backdrop", path, "original")!;

const pad = (number: number) => String(number).padStart(2, "0");

/** Seconds a cut takes: long enough to read as a dissolve, not a flash. */
const REEL_CUT = 2;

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

const TITLE_GAP = HOME.reelTitleGap;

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
      <div className={`${TITLE_GAP} min-w-0`}>
        <HomeText
          as="h2"
          className={HOME.reelTitle}
          part={cut ? "cutTitle" : "headline"}
          text={film.title}
        />
      </div>
    );
  }
  const { full, w500 } = logoSources(film.logo.path);
  return (
    <HomePart
      as="h2"
      className={`${TITLE_GAP} flex`}
      name={cut ? "cutLogo" : "logo"}
    >
      <img
        alt={film.title}
        className={cn(
          "h-auto w-auto object-contain object-bottom-left",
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
      name={cut ? "cutEyebrow" : "eyebrow"}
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
          name={cut ? "cutMeta" : "meta"}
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
      name={cut ? "cutActions" : "actions"}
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
          <span className="hidden font-normal opacity-70 sm:inline">
            · free
          </span>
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
      <div className={HOME.reelGap}>
        <Facts cut={cut} film={film} />
      </div>
      <HomeText
        as="p"
        className={HOME.reelLogline}
        part={cut ? "cutCopy" : "copy"}
        text={film.logline ?? ""}
      />
      <div className={HOME.reelGap}>
        <Actions cut={cut} film={film} username={username} />
      </div>
    </div>
  );
}

/** Sets every running line to the clock's time, running or held. */
function follow(
  lines: Iterable<Animation>,
  time: CSSNumberish | null,
  playing: boolean,
) {
  for (const line of lines) {
    line.currentTime = time;
    if (playing) line.play();
    else line.pause();
  }
}

/** Lays a running line over a track; the reel's clock drives it. */
type Clocked = (element: HTMLElement | null) => (() => void) | undefined;

/**
 * The reel's clock: how long a picture has held, kept apart from the stage.
 *
 * The running line used to be the stage's own entrance animation, and the
 * stage finishes any entrance that is scrolled past unseen, so a picture
 * could end the moment the reel was scrolled by. Its time also started with
 * the click, not with the picture, so a slow picture was shown for less. This
 * clock is a Web Animation with no target, which the stage never touches: it
 * runs only while `playing`, starts again for every `take`, and the lines
 * that show it are attached with `clocked` and follow it exactly.
 */
function useReelClock({
  duration,
  onDone,
  playing,
  take,
}: {
  duration: number;
  onDone: () => void;
  playing: boolean;
  take: string;
}): Clocked {
  const clock = useRef<Animation | null>(null);
  const lines = useRef(new Set<Animation>());
  const done = useRef(onDone);

  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    const master = new Animation(
      new KeyframeEffect(null, null, {
        duration: duration * 1000,
        fill: "forwards",
      }),
      document.timeline,
    );
    master.pause();
    master.onfinish = () => done.current();
    clock.current = master;
    follow(lines.current, 0, false);
    return () => {
      master.onfinish = null;
      master.cancel();
      if (clock.current === master) clock.current = null;
    };
  }, [duration, take]);

  useEffect(() => {
    const master = clock.current;
    if (!master || master.playState === "finished") return;
    if (playing) master.play();
    else master.pause();
    follow(lines.current, master.currentTime, playing);
  }, [playing, take]);

  return useCallback(
    (element: HTMLElement | null) => {
      if (!element) return;
      const line = element.animate(
        [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
        { duration: duration * 1000, easing: "linear", fill: "both" },
      );
      const master = clock.current;
      line.currentTime = master?.currentTime ?? 0;
      if (master?.playState !== "running") line.pause();
      lines.current.add(line);
      return () => {
        lines.current.delete(line);
        line.cancel();
      };
    },
    [duration],
  );
}

const FILL = "absolute inset-0 block origin-left rounded-full bg-content";

function PauseButton({
  onToggle,
  stopped,
}: {
  onToggle: () => void;
  stopped: boolean;
}): JSX.Element {
  return (
    <Button
      aria-label={stopped ? "Play the programme" : "Pause the programme"}
      aria-pressed={stopped}
      className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-content-tertiary hover:text-content"
      onClick={onToggle}
    >
      <Icon icon={stopped ? "solar:play-bold" : "solar:pause-bold"} size={16} />
    </Button>
  );
}

/** What is on, beside the copy on a wide screen: one line for each picture. */
function Programme({
  at,
  clocked,
  features,
  onChoose,
  onHold,
  onToggle,
  stopped,
}: {
  at: number;
  clocked: Clocked;
  features: Feature[];
  onChoose: (index: number) => void;
  onHold: (by: "focus" | "hand", held: boolean) => void;
  onToggle: () => void;
  stopped: boolean;
}): JSX.Element {
  return (
    <nav
      aria-label="Now showing"
      className={`${HOME.reelProgramme} on-media`}
      data-programme=""
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          onHold("focus", false);
      }}
      // a keyboard's focus holds the picture; a click's does not
      onFocus={(event) => {
        if (event.target.matches(":focus-visible")) onHold("focus", true);
      }}
      onPointerEnter={() => onHold("hand", true)}
      onPointerLeave={() => onHold("hand", false)}
    >
      <HomePart className={HOME.reelBilling} name="billing">
        <span className={`${TONE.label} text-content-tertiary`}>
          Now showing
        </span>
        <span className="flex items-center gap-1">
          <span className={HOME.reelCount}>
            {pad(at + 1)}
            <span className="text-content-quaternary">
              {" / "}
              {pad(features.length)}
            </span>
          </span>
          <PauseButton onToggle={onToggle} stopped={stopped} />
        </span>
      </HomePart>
      <ol className="mt-3 flex flex-col gap-1">
        {features.map((film, index) => {
          const active = index === at;
          return (
            <HomePart
              as="li"
              className="group relative"
              index={index}
              key={featureKey(film)}
              name="pick"
            >
              <Button
                aria-current={active ? "true" : undefined}
                aria-label={`Show ${film.title}`}
                className={HOME.reelPick}
                data-active={active ? "" : undefined}
                onClick={() => onChoose(index)}
              >
                <span
                  className={`relative block aspect-video w-20 shrink-0 overflow-hidden rounded-thumb bg-surface-raised group-hover:opacity-100 ${
                    active ? "opacity-100" : "opacity-55"
                  }`}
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
                  <span
                    className={`truncate text-callout font-semibold group-hover:text-content ${
                      active ? "text-content" : "text-content-tertiary"
                    }`}
                  >
                    {film.title}
                  </span>
                  <span className="truncate text-footnote text-content-quaternary tabular-nums">
                    {[pad(index + 1), film.year, film.genres[0]]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
              </Button>
              <HomePart
                className={HOME.reelPickTrack}
                index={index}
                name="stripLine"
              >
                {active ? (
                  <span className={FILL} key={featureKey(film)} ref={clocked} />
                ) : null}
              </HomePart>
            </HomePart>
          );
        })}
      </ol>
    </nav>
  );
}

/** The programme on a phone: one segment for each picture, under the copy. */
function Segments({
  at,
  clocked,
  features,
  onChoose,
  onToggle,
  stopped,
}: {
  at: number;
  clocked: Clocked;
  features: Feature[];
  onChoose: (index: number) => void;
  onToggle: () => void;
  stopped: boolean;
}): JSX.Element {
  return (
    <div className={`${HOME.reelSegments} ${HOME.reelGap}`}>
      <ol aria-label="Now showing" className="flex flex-1 gap-1.5">
        {features.map((film, index) => (
          <HomePart
            as="li"
            className="flex flex-1"
            index={index}
            key={featureKey(film)}
            name="pick"
          >
            <Button
              aria-current={index === at ? "true" : undefined}
              aria-label={`Show ${film.title}`}
              className={HOME.reelSegment}
              onClick={() => onChoose(index)}
            >
              <span className={HOME.reelSegmentTrack}>
                {index < at ? <span className={FILL} /> : null}
                {index === at ? (
                  <span className={FILL} key={featureKey(film)} ref={clocked} />
                ) : null}
              </span>
            </Button>
          </HomePart>
        ))}
      </ol>
      <PauseButton onToggle={onToggle} stopped={stopped} />
    </div>
  );
}

/** Lets the picture breathe while it holds: a slow push in and back. */
function useDrift(still: boolean) {
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = frame.current;
    if (!element || still) return;
    const drift = element.animate(
      [
        { transform: "scale(1) translate3d(0, 0, 0)" },
        { transform: "scale(1.06) translate3d(-1.2%, -0.8%, 0)" },
      ],
      {
        duration: REEL_DRIFT.duration * 1000,
        easing: REEL_DRIFT.ease,
        iterations: Infinity,
        direction: "alternate",
      },
    );
    return () => drift.cancel();
  }, [still]);
  return frame;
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
  const reduced = Boolean(useReducedMotion());
  useWarmMarks(features);
  const [at, setAt] = useState(0);
  const [shown, setShown] = useState(0);
  const [round, setRound] = useState(0);
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(true);
  const [cut, setCut] = useState(false);
  const [waited, setWaited] = useState(false);
  const [opened, setOpened] = useState(false);
  const [held, setHeld] = useState({ focus: false, hand: false });
  const [paused, setPaused] = useState<boolean | null>(null);
  const chosen = features[at] ?? features[0] ?? null;
  const film = features[shown] ?? chosen;
  const first = features[0] ?? null;
  const following =
    features.length > 1 ? features[(at + 1) % features.length] : null;
  // a reader who asked for less motion is not moved on by the reel
  const stopped = paused ?? reduced;
  const begun = ready || waited;

  const choose = (index: number) => {
    setAt(index);
    setRound((count) => count + 1);
  };

  // a picture's time starts once its copy is on screen, the opening said
  const clocked = useReelClock({
    duration: REEL_HOLD,
    onDone: () => choose((at + 1) % features.length),
    playing:
      features.length > 1 &&
      opened &&
      inView &&
      visible &&
      shown === at &&
      !held.focus &&
      !held.hand &&
      !stopped,
    take: `${at}:${round}`,
  });
  const drift = useDrift(reduced);

  // the page's light follows the reel only while the reel is on screen
  useEffect(() => {
    if (inView) setLead(ambientImage(film?.backdropPath ?? null));
  }, [film, inView, setLead]);

  // the page holds a moment for the picture, so the titles come out of it
  useEffect(() => {
    const limit = setTimeout(() => setWaited(true), PREMIERE_HOLD_MS);
    return () => clearTimeout(limit);
  }, []);

  // the first picture's time starts once the opening has said everything
  useEffect(() => {
    if (!begun) return;
    const wait = setTimeout(() => setOpened(true), REEL_OPENING * 1000);
    return () => clearTimeout(wait);
  }, [begun]);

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

  const cutTo = (src: string) => {
    const index = features.findIndex(
      (feature) => original(feature.backdropPath) === src,
    );
    if (index !== -1) {
      setShown(index);
      setCut(true);
    }
  };

  const toggle = () => setPaused(!stopped);
  const many = features.length > 1;

  return (
    <div
      className={cn(REEL_CLASS, "relative flex flex-col justify-end")}
      data-curtain={!ready && !waited ? "" : undefined}
      data-ready={ready ? "" : undefined}
      ref={root}
    >
      <DockClear extra="clamp(1rem,3svh,2rem)" />
      <HomeDock film={film} mode={mode} shown={inView} />

      <div aria-hidden="true" className={cn(BLEED, "-bottom-24")}>
        <div
          className="absolute inset-0 origin-[50%_38%] will-change-transform"
          ref={drift}
        >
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
      <div
        aria-hidden="true"
        className={cn(
          BLEED,
          "inset-y-0 hidden bg-linear-to-l from-surface/60 via-surface/15 via-25% to-transparent to-45% lg:block",
        )}
      />

      {greeting ? (
        <div className="relative z-10 mb-auto pb-6">{greeting}</div>
      ) : null}
      <div
        className={`relative z-10 grid w-full grid-cols-1 items-end gap-x-16 ${HOME.reelGrid}`}
      >
        <HomeSection as="div" className="min-w-0" cue="opening" now>
          <HomeSwap cue="feature" id={featureKey(film)}>
            <Copy cut={cut} film={film} username={username} />
          </HomeSwap>
          {many ? (
            <Segments
              at={at}
              clocked={clocked}
              features={features}
              onChoose={choose}
              onToggle={toggle}
              stopped={stopped}
            />
          ) : null}
        </HomeSection>
        {many ? (
          <Programme
            at={at}
            clocked={clocked}
            features={features}
            onChoose={choose}
            onHold={(by, value) => setHeld((was) => ({ ...was, [by]: value }))}
            onToggle={toggle}
            stopped={stopped}
          />
        ) : null}
      </div>
    </div>
  );
}

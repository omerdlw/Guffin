"use client";

import { type CSSProperties, type JSX, useState } from "react";
import { useDockActions } from "@omerdlw/base-framework/dock";
import { useLoad } from "@omerdlw/base-framework/hooks";
import { cn, MASK_KEEP, MOVIE_HERO, TONE } from "@/design/tokens";
import { useAuth } from "@/social/account/auth/provider";
import { RatingStars } from "@/social/reviews/rating";
import { Part } from "@/motion/choreography/stage";
import { pluralize } from "@/lib/format";
import { accountHref, reviewHref } from "@/lib/site";
import { getMovieSocialProofAction } from "./actions";
import type { Friend, MovieSocialProof, SocialPerson } from "./model";
import { Avatar } from "@/design/primitives/avatar";
import { Button, Link } from "@/design/primitives/button";
import { defineSurface } from "@/design/dock/define";
import {
  GROUP_HIGHLIGHT,
  groupRowVariants,
  SURFACE_GROUP,
  SURFACE_META,
  SURFACE_PANEL,
  SURFACE_SCROLL,
  SURFACE_STACK,
  SURFACE_TEXT,
  SURFACE_TILE_INNER,
  SURFACE_TITLE,
  SurfacePart,
  SurfaceStage,
  SurfaceSwap,
} from "@/design/dock/surface";
import { HighlightGroup, useHighlight } from "@/design/primitives/highlight";
import { Icon } from "@/design/primitives/icon";
import { SurfaceHeader, SurfaceHeaderPane } from "@/design/dock/header";
import { Segmented } from "@/design/primitives/segmented";

type ProofTab = "all" | "watched" | "liked" | "watchlist" | "reviews";

interface SocialProofSurfaceData {
  movieId: number;
  proof: MovieSocialProof;
  title: string;
}

const AVATAR_OVERLAP = 0.3;

const AVATAR_CUTOUT_GAP = 2;

const othersLabel = (count: number) =>
  `${count} ${count === 1 ? "other" : "others"}`;

function formatNames(
  names: readonly string[],
  shown = 2,
  total = names.length,
): string {
  const hidden = total - Math.min(names.length, shown);
  if (hidden > 0) {
    return `${names.slice(0, shown).join(", ")} and ${othersLabel(hidden)}`;
  }
  return names.length <= 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function matchesTab(friend: Friend, tab: ProofTab): boolean {
  switch (tab) {
    case "watched":
      return friend.watched;
    case "liked":
      return friend.liked;
    case "watchlist":
      return friend.watchlisted;
    case "reviews":
      return friend.reviewed;
    default:
      return true;
  }
}

function describeProof(proof: MovieSocialProof): {
  details: string;
  headline: string;
} {
  const { counts, friends } = proof;
  const namesOf = (pick: (friend: Friend) => boolean) =>
    friends.filter(pick).map((friend) => friend.displayName);

  let headline: string;
  let lead: "liked" | "watched" | "watchlist";
  if (counts.watched > 0) {
    headline = `${formatNames(namesOf((friend) => friend.watched))} watched this`;
    lead = "watched";
  } else if (counts.watchlist > 0) {
    const names = namesOf((friend) => friend.watchlisted);
    headline = `${formatNames(names)} ${names.length === 1 ? "wants" : "want"} to watch this`;
    lead = "watchlist";
  } else {
    headline = `${formatNames(namesOf((friend) => friend.liked))} liked this`;
    lead = "liked";
  }

  const details: string[] = [];
  if (lead !== "liked" && counts.liked > 0) {
    details.push(`${counts.liked} liked`);
  }
  if (counts.reviews > 0) {
    details.push(pluralize(counts.reviews, "review"));
  }
  if (lead !== "watchlist" && counts.watchlist > 0) {
    details.push(`${counts.watchlist} to watch`);
  }
  if (proof.averageRating !== null) {
    details.push(`★ ${proof.averageRating.toFixed(1)} average`);
  }

  return { details: details.join(" · "), headline };
}

function cutout(size: number, round: boolean): CSSProperties {
  const overlap = Math.round(size * AVATAR_OVERLAP);
  const mask = round
    ? `radial-gradient(circle at ${overlap - size / 2}px 50%, transparent ${size / 2 + AVATAR_CUTOUT_GAP}px, ${MASK_KEEP} ${size / 2 + AVATAR_CUTOUT_GAP + 0.5}px)`
    : `linear-gradient(to right, transparent ${overlap + AVATAR_CUTOUT_GAP}px, ${MASK_KEEP} ${overlap + AVATAR_CUTOUT_GAP}px)`;
  return { WebkitMaskImage: mask, maskImage: mask };
}

export function AvatarStack({
  max = 4,
  people,
  round = false,
  size = 28,
}: {
  max?: number;
  people: readonly SocialPerson[];
  round?: boolean;
  size?: number;
}): JSX.Element {
  return (
    <span aria-hidden="true" className="flex shrink-0 items-center">
      {people.slice(0, max).map((person, index) => (
        <Avatar
          className={cn(round && "rounded-full")}
          data-slot="avatar"
          key={person.id}
          name={person.displayName}
          size={size}
          src={person.avatarUrl}
          style={
            {
              "--i": index,
              marginLeft: index === 0 ? 0 : -Math.round(size * AVATAR_OVERLAP),
              zIndex: max - index,
              ...(index === 0 ? null : cutout(size, round)),
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}

const socialProofSurface = defineSurface<{ data: SocialProofSurfaceData }>({
  component: SocialProofSurface,
  description: ({ data }) => data.title,
  icon: "solar:users-group-rounded-bold",
  title: "People you follow",
});

interface Verdict {
  key: string;
  label: string;
  range?: string;
  take: (friend: Friend) => boolean;
}

const rated = (friend: Friend, min: number, max: number) =>
  friend.rating !== null && friend.rating >= min && friend.rating <= max;

const VERDICTS: readonly Verdict[] = [
  {
    key: "loved",
    label: "Loved it",
    range: "4½–5",
    take: (friend) => rated(friend, 4.5, 5),
  },
  {
    key: "liked",
    label: "Liked it",
    range: "3½–4",
    take: (friend) => rated(friend, 3.5, 4.49),
  },
  {
    key: "mixed",
    label: "Mixed",
    range: "2½–3",
    take: (friend) => rated(friend, 2.5, 3.49),
  },
  {
    key: "disliked",
    label: "Didn't like it",
    range: "½–2",
    take: (friend) => rated(friend, 0, 2.49),
  },
  {
    key: "seen",
    label: "Watched",
    take: (friend) =>
      friend.rating === null &&
      (friend.watched || friend.liked || friend.reviewed),
  },
  {
    key: "waiting",
    label: "Want to watch",
    take: (friend) =>
      friend.rating === null &&
      !friend.watched &&
      !friend.liked &&
      !friend.reviewed &&
      friend.watchlisted,
  },
];

const VERDICT_TONE: Record<string, string> = {
  disliked: "bg-accent/25",
  liked: "bg-accent/60",
  loved: "bg-accent",
  mixed: "bg-accent/40",
  seen: "bg-fill-pressed",
  waiting: "bg-fill-hover",
};

function ProofPulse({ proof }: { proof: MovieSocialProof }): JSX.Element {
  const slices = VERDICTS.map((verdict) => ({
    ...verdict,
    count: proof.friends.filter(verdict.take).length,
  })).filter((slice) => slice.count > 0);
  const average = proof.averageRating;

  return (
    <SurfacePart
      className={cn(SURFACE_PANEL, "flex items-center gap-4 p-3.5")}
      name="item"
    >
      <span className="flex w-16 shrink-0 flex-col items-center gap-1">
        <span className="text-heading text-content tabular-nums">
          {average !== null ? average.toFixed(1) : proof.friends.length}
        </span>
        {average !== null ? (
          <RatingStars rating={average} size={9} />
        ) : (
          <span className="text-caption text-content-tertiary">
            {proof.friends.length === 1 ? "friend" : "friends"}
          </span>
        )}
      </span>
      <span aria-hidden="true" className="h-10 w-px shrink-0 bg-border" />
      <span className="flex min-w-0 flex-1 flex-col gap-2.5">
        <span className="flex h-2 w-full gap-1">
          {slices.map((slice, index) => (
            <span
              className="h-full min-w-2"
              key={slice.key}
              style={{ flexGrow: slice.count }}
            >
              <SurfacePart
                className={cn(
                  "size-full rounded-full",
                  VERDICT_TONE[slice.key],
                )}
                index={index}
                name="meter"
              />
            </span>
          ))}
        </span>
        <span className="flex flex-wrap gap-x-3.5 gap-y-1">
          {slices.map((slice) => (
            <span
              className="flex items-center gap-1.5 text-footnote text-content-tertiary tabular-nums"
              key={slice.key}
            >
              <span
                className={cn("size-1.5 rounded-full", VERDICT_TONE[slice.key])}
              />
              {slice.label}
              <span className="font-medium text-content-secondary tabular-nums">
                {slice.count}
              </span>
            </span>
          ))}
        </span>
      </span>
    </SurfacePart>
  );
}

const SIGNAL_INK = "text-content-tertiary";

function FriendRow({
  close,
  friend,
  movieId,
}: {
  close: () => void;
  friend: Friend;
  movieId: number;
}): JSX.Element {
  const highlight = useHighlight(friend.id, GROUP_HIGHLIGHT);
  return (
    <li
      className={groupRowVariants({ className: "pr-3" })}
      {...highlight.props}
    >
      {highlight.node}
      <Link
        className={`relative z-10 flex min-w-0 flex-1 items-center gap-3 ${SURFACE_TILE_INNER}`}
        href={accountHref(friend.username)}
        onClick={close}
        prefetch={false}
      >
        <Avatar
          className="rounded-full"
          name={friend.displayName}
          size={40}
          src={friend.avatarUrl}
        />
        <span className={SURFACE_TEXT}>
          <span className={SURFACE_TITLE}>{friend.displayName}</span>
          <span className={SURFACE_META}>@{friend.username}</span>
        </span>
      </Link>

      <span className="relative z-10 flex shrink-0 items-center gap-2.5">
        {friend.rating !== null ? (
          <RatingStars rating={friend.rating} size={12} />
        ) : null}
        {friend.liked ? (
          <span className="text-liked" title="Liked">
            <Icon aria-label="Liked" icon="solar:heart-bold" size={15} />
          </span>
        ) : null}
        {friend.reviewed ? (
          <Link
            aria-label={`Read ${friend.displayName}'s review`}
            className={cn(
              "liquid-touch center -m-1 size-control-xs rounded-full hover:bg-fill-hover hover:text-content",
              SIGNAL_INK,
            )}
            href={reviewHref(movieId, friend.username)}
            onClick={close}
            prefetch={false}
            title="Read review"
          >
            <Icon icon="solar:chat-round-bold" size={15} />
          </Link>
        ) : null}
      </span>
    </li>
  );
}

function SocialProofSurface({
  data,
}: {
  data: SocialProofSurfaceData;
}): JSX.Element {
  const { closeSurface } = useDockActions();
  const close = () => closeSurface?.();
  const { counts, friends } = data.proof;
  const [tab, setTab] = useState<ProofTab>("all");

  const tabs = [
    { count: friends.length, key: "all", label: "All" },
    { count: counts.watched, key: "watched", label: "Watched" },
    { count: counts.liked, key: "liked", label: "Liked" },
    { count: counts.watchlist, key: "watchlist", label: "To watch" },
    { count: counts.reviews, key: "reviews", label: "Reviews" },
  ].filter((item) => item.key === "all" || item.count > 0) as {
    count: number;
    key: ProofTab;
    label: string;
  }[];

  const visible = friends.filter((friend) => matchesTab(friend, tab));
  const groups = VERDICTS.map((verdict) => ({
    ...verdict,
    people: visible
      .filter(verdict.take)
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)),
  })).filter((group) => group.people.length > 0);

  return (
    <SurfaceStage className={SURFACE_STACK}>
      <ProofPulse proof={data.proof} />
      {tabs.length > 2 ? (
        <SurfaceHeader>
          <SurfaceHeaderPane>
            <Segmented
              ariaLabel="Filter by what they did"
              items={tabs}
              onChange={setTab}
              value={tab}
            />
          </SurfaceHeaderPane>
        </SurfaceHeader>
      ) : null}

      <SurfaceSwap cue="rows" id={tab}>
        <div
          className={`${SURFACE_SCROLL} flex max-h-scroll-sm flex-col gap-4`}
        >
          {groups.map((group, index) => (
            <SurfacePart
              className="flex flex-col gap-2"
              index={index}
              key={group.key}
              name="row"
            >
              <p
                className={cn(
                  TONE.label,
                  "flex gap-1.5 px-3 text-content-tertiary",
                )}
              >
                {group.label}
                {group.range ? (
                  <span className="text-content-tertiary">· {group.range}</span>
                ) : null}
              </p>
              <HighlightGroup className={SURFACE_GROUP}>
                <ul className="flex flex-col">
                  {group.people.map((friend) => (
                    <FriendRow
                      close={close}
                      friend={friend}
                      key={friend.id}
                      movieId={data.movieId}
                    />
                  ))}
                </ul>
              </HighlightGroup>
            </SurfacePart>
          ))}
        </div>
      </SurfaceSwap>

      {data.proof.total > friends.length ? (
        <SurfacePart name="note">
          <p className="text-center text-footnote text-content-tertiary">
            Showing the {friends.length} most recent of {data.proof.total}.
          </p>
        </SurfacePart>
      ) : null}
    </SurfaceStage>
  );
}

export function MovieSocialProof({
  index,
  movieId,
  part = "proof",
  title,
}: {
  index?: number;
  movieId: number;
  part?: string;
  title: string;
}): JSX.Element | null {
  const auth = useAuth();
  const { openSurface } = useDockActions();
  const userId = auth.isAuthenticated ? (auth.user?.id ?? null) : null;
  const key = userId ? `${userId}:${movieId}` : null;

  const loaded = useLoad(key, () => getMovieSocialProofAction(movieId), {
    fallback: "",
    name: "MovieSocialProof load",
  });

  if (!key) return null;
  const proof = loaded.status === "ready" ? (loaded.data.proof ?? null) : null;
  const summary =
    proof && proof.friends.length > 0 ? describeProof(proof) : null;
  if (!proof || !summary)
    return <span aria-hidden="true" className={MOVIE_HERO.proofGhost} />;

  return (
    <Part index={index} name={part}>
      <Button
        className={MOVIE_HERO.proofLine}
        onClick={() =>
          void openSurface(
            socialProofSurface({ data: { movieId, proof, title } }),
          )
        }
        title={summary.details || undefined}
        type="button"
      >
        <span
          aria-hidden="true"
          className={MOVIE_HERO.proofGlass}
          data-glass-text=""
        />
        <span className={MOVIE_HERO.proofBody}>
          <AvatarStack people={proof.friends} round size={24} />
          <span className="truncate">{summary.headline}</span>
          <Icon
            className={MOVIE_HERO.proofArrow}
            icon="solar:alt-arrow-right-linear"
            size={14}
          />
        </span>
      </Button>
    </Part>
  );
}

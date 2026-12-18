import type { JSX, ReactNode } from "react";
import {
  ACCOUNT_SHELF,
  cn,
  DEAL_ITEM,
  FILM_CONTAINER_CLASS,
  pageBodyClass,
  personNameClass,
  RADIUS,
  REVIEW_POSTER,
  TONE,
  Z_INDEX,
} from "@/design/tokens";
import { ACCOUNT_HERO, BACK_ICON_GHOST } from "@/social/account/classes";
import { PosterStackSkeleton } from "@/social/lists/skeleton";
import { STAR_GAP } from "@/social/reviews/model";
import { LIBRARY_PAGE_SIZE } from "@/social/library/model";
import { REVIEWS_PAGE_SIZE } from "@/social/reviews/model";
import { BackdropSkeleton } from "@/design/primitives/backdrop";
import { DockClear } from "@/design/dock/control";
import {
  range,
  SKELETON,
  SkeletonBlock,
  SkeletonCircle,
  SkeletonLines,
  SkeletonText,
} from "@/design/primitives/skeleton";

const HEADING = "text-caption tracking-label uppercase";

const TABS = [
  "Overview",
  "Activity",
  "Films",
  "Diary",
  "Reviews",
  "Watchlist",
  "Lists",
  "Likes",
  "Stats",
];

function StarsSkeleton({ size }: { size: number }): JSX.Element {
  return (
    <SkeletonBlock
      className="inline-block shrink-0 rounded-full"
      style={{
        height: size,
        marginInline: -size * 0.1425,
        verticalAlign: `calc(0.355em - ${size / 2}px)`,
        width: size * 5 + STAR_GAP * 4,
      }}
    />
  );
}

function PosterTileSkeleton({
  radius = RADIUS.card,
}: {
  radius?: number;
}): JSX.Element {
  return (
    <SkeletonBlock
      className="aspect-poster w-full"
      style={{ borderRadius: radius }}
    />
  );
}

function TabsSkeleton(): JSX.Element {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 flex justify-center px-4 pt-8 sm:px-6"
      style={{ zIndex: Z_INDEX.PAGE_NAV }}
    >
      <div className={cn(SKELETON.soft, "flex rounded-full p-1")}>
        <div className="flex flex-wrap items-center justify-center">
          {TABS.map((label) => (
            <span
              className="center h-control-md rounded-full px-4 text-body font-medium whitespace-nowrap text-transparent select-none"
              key={label}
            >
              {label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AccountHeadSkeleton(): JSX.Element {
  return (
    <>
      <span className="sr-only">Loading</span>
      <TabsSkeleton />
      <AccountHeroSkeleton />
    </>
  );
}

export function AccountFrameSkeleton({
  children,
}: {
  children: ReactNode;
}): JSX.Element {
  return (
    <main aria-busy="true" className="min-h-screen" id="main">
      <DockClear extra="2rem" />
      <AccountHeadSkeleton />
      <div className={`${FILM_CONTAINER_CLASS} gap-8 pt-14`}>{children}</div>
    </main>
  );
}

const WEEKS = 53;
const NARROW_WEEKS = 26;
const WEEKDAYS = ["Mon", "", "Wed", "", "Fri", "", ""];

function CalendarSkeleton({ heading }: { heading?: ReactNode }): JSX.Element {
  return (
    <section className="flex flex-col gap-5">
      {heading}
      <div className="grid grid-cols-[auto_repeat(26,minmax(0,1fr))] gap-0.75 sm:grid-cols-[auto_repeat(53,minmax(0,1fr))]">
        <div className="flex flex-col gap-0.75 pr-1 text-caption">
          <span className="h-3" />
          {WEEKDAYS.map((label, index) => (
            <span className="flex flex-1 items-center" key={index}>
              {label ? <SkeletonText text={label} /> : null}
            </span>
          ))}
        </div>
        {range(WEEKS).map((week) => (
          <div
            className={cn(
              "flex min-w-0 flex-col gap-0.75",
              week < WEEKS - NARROW_WEEKS && "max-sm:hidden",
            )}
            key={week}
          >
            <span className="relative h-3">
              {week % 9 === 2 ? (
                <SkeletonText
                  className="absolute top-0 left-0 text-caption whitespace-nowrap"
                  text="Jan"
                />
              ) : null}
            </span>
            {range(7).map((day) => (
              <span
                className={cn(
                  SKELETON.soft,
                  "aspect-square w-full rounded-mark",
                )}
                key={day}
              />
            ))}
          </div>
        ))}
      </div>
      <footer className="flex items-center justify-between gap-3 text-caption">
        <span className="flex gap-5 tabular-nums">
          <SkeletonText text="Longest streak 10 days" />
          <SkeletonText text="Current 1 day" />
        </span>
        <SkeletonText
          className="flex items-center gap-1 max-sm:hidden"
          text="Less ▪ ▪ ▪ ▪ ▪ More"
        />
      </footer>
    </section>
  );
}

function FavoritesSkeleton(): JSX.Element {
  return (
    <section className="flex min-w-0 flex-col">
      <AccountHeadingSkeleton title="Favorite films" />
      <ol className={ACCOUNT_HERO.favorites}>
        {range(5).map((index) => (
          <li className="min-w-0" key={index}>
            <PosterTileSkeleton />
          </li>
        ))}
      </ol>
    </section>
  );
}

const phoneLines = (lines: readonly string[], stretch: number): string[] =>
  lines.length === 0
    ? []
    : [
        ...range(Math.round(lines.length * stretch) - 1).map(() => "100%"),
        "52%",
      ];

function AccountReviewSkeleton({
  lines,
  stretch = 2.3,
}: {
  lines: readonly string[];
  stretch?: number;
}): JSX.Element {
  return (
    <li className="flex gap-3 border-t border-border py-5 first:border-t-0 first:pt-0 sm:gap-5">
      <div className={`shrink-0 self-start ${REVIEW_POSTER}`}>
        <PosterTileSkeleton radius={RADIUS.tile} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <StarsSkeleton size={14} />
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <SkeletonText
              className="text-callout font-semibold"
              text="A film of some length"
            />
            <SkeletonText className="text-footnote tabular-nums" text="2000" />
          </div>
          <SkeletonText className="text-footnote tabular-nums" text="Jan 1" />
        </div>
        <div className="flex max-w-measure flex-col gap-3">
          <SkeletonLines
            className="text-body leading-6"
            phone={phoneLines(lines, stretch)}
            widths={lines}
          />
        </div>
        <div className="-mb-2 -ml-2">
          <span className="flex h-control-sm items-center gap-1.5 px-2">
            <SkeletonBlock className="size-3.5 rounded-full" />
          </span>
        </div>
      </div>
    </li>
  );
}

const REVIEW_LINES = [
  ["100%", "100%", "100%", "100%", "100%", "100%", "38%"],
  ["100%", "100%", "100%", "100%", "100%", "100%", "100%", "56%"],
  ["100%", "100%", "100%", "70%"],
] as const;

function RatingsSkeleton(): JSX.Element {
  return (
    <section className="flex min-w-0 flex-col">
      <AccountHeadingSkeleton title="Ratings" />
      <div className="flex flex-col gap-5">
        <div className="flex items-end justify-between gap-3">
          <SkeletonText
            className="font-zuume text-figure tabular-nums"
            text="3.5"
          />
          <span className="flex flex-col items-end gap-1 pb-1">
            <StarsSkeleton size={12} />
            <SkeletonText
              className="text-footnote tabular-nums"
              text="100 ratings"
            />
          </span>
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex h-22 items-end gap-0.5">
            {range(10).map((step) => (
              <SkeletonBlock
                className="flex-1 rounded-t-mark"
                key={step}
                style={{ height: `${12 + ((step * 41) % 80)}%` }}
              />
            ))}
          </div>
          <span className="flex items-center justify-between">
            <SkeletonBlock className="size-2.5 rounded-full" />
            <StarsSkeleton size={8} />
          </span>
        </div>
      </div>
    </section>
  );
}

function ListCardSkeleton(): JSX.Element {
  return (
    <li className="flex min-w-0 flex-col gap-3">
      <PosterStackSkeleton />
      <div className="flex min-w-0 flex-col gap-1">
        <SkeletonText
          as="h3"
          className="truncate text-callout font-semibold"
          text="A list of films"
        />
        <SkeletonText
          as="p"
          className="text-footnote tabular-nums"
          text="10 films · Jan 1"
        />
      </div>
    </li>
  );
}

function ListsGridSkeleton({ count }: { count: number }): JSX.Element {
  return (
    <ul className="grid grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
      {range(count).map((index) => (
        <ListCardSkeleton key={index} />
      ))}
    </ul>
  );
}

export function OverviewSkeleton(): JSX.Element {
  return (
    <div aria-hidden="true" className="flex flex-col gap-14">
      <FavoritesSkeleton />
      <CalendarSkeleton heading={<AccountHeadingSkeleton title="The year" />} />
      <section className="flex min-w-0 flex-col">
        <AccountHeadingSkeleton title="Recently watched" />
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3">
          {range(6).map((index) => (
            <li className="min-w-0" key={index}>
              <PosterTileSkeleton />
            </li>
          ))}
        </ul>
      </section>
      <AccountPostersSkeleton title="Watchlist" />
      <div className="grid gap-14 md:grid-cols-[minmax(0,1fr)_15rem]">
        <section className="flex min-w-0 flex-col">
          <AccountHeadingSkeleton title="Recent reviews" />
          <ul className="flex flex-col">
            {REVIEW_LINES.map((lines, index) => (
              <AccountReviewSkeleton key={index} lines={lines} stretch={1.6} />
            ))}
          </ul>
        </section>
        <RatingsSkeleton />
      </div>
      <section className="flex min-w-0 flex-col">
        <AccountHeadingSkeleton title="Lists" />
        <ListsGridSkeleton count={3} />
      </section>
    </div>
  );
}

const ACTIVITY_CHIPS = [
  "All",
  "Diary",
  "Watched",
  "Reviews",
  "Likes",
  "Watchlist",
  "Lists",
  "Follows",
];

function ChipsSkeleton({ labels }: { labels: readonly string[] }): JSX.Element {
  return (
    <div className="flex flex-wrap gap-1">
      {labels.map((label, index) => (
        <span
          className={cn(
            "center h-control-sm rounded-full px-3 text-body font-medium whitespace-nowrap text-transparent select-none",
            index === 0 && SKELETON.block,
          )}
          key={label}
        >
          {label}
        </span>
      ))}
    </div>
  );
}

const ACTIVITY_DAYS = [4, 7, 3, 6, 2, 5, 3];
const EVENT_WIDTHS = ["62%", "48%", "74%", "55%", "40%", "68%"];

function EventSkeleton({ index }: { index: number }): JSX.Element {
  return (
    <li className="relative flex items-center gap-3 py-2">
      <span
        className={cn(
          SKELETON.solid,
          "relative size-8 shrink-0 rounded-full ring-1 ring-border-strong ring-inset",
        )}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <SkeletonLines
          className="text-body"
          phone={["100%", EVENT_WIDTHS[index % EVENT_WIDTHS.length]!]}
          widths={[EVENT_WIDTHS[index % EVENT_WIDTHS.length]!]}
        />
        <SkeletonText className="text-footnote" text="Watched · 2h ago" />
      </div>
      <div className="w-8 shrink-0">
        <PosterTileSkeleton radius={RADIUS.mark} />
      </div>
    </li>
  );
}

function TimelineSkeleton(): JSX.Element {
  let index = 0;
  return (
    <div className="flex flex-col gap-8">
      {ACTIVITY_DAYS.map((count, day) => (
        <section className="flex flex-col gap-2" key={day}>
          <SkeletonText as="h3" className={HEADING} text="Yesterday" />
          <ul className="relative before:absolute before:inset-y-3 before:left-[calc(--spacing(8)/2)] before:w-px before:bg-border-strong">
            {range(count).map(() => (
              <EventSkeleton index={index++} key={index} />
            ))}
          </ul>
        </section>
      ))}
      <ShowMoreSkeleton />
    </div>
  );
}

export function ActivitySkeleton(): JSX.Element {
  return (
    <>
      <CalendarSkeleton />
      <ChipsSkeleton labels={ACTIVITY_CHIPS} />
      <TimelineSkeleton />
    </>
  );
}

function ShowMoreSkeleton(): JSX.Element {
  return (
    <span
      className={cn(
        SKELETON.block,
        "center h-control-sm self-center rounded-full px-5 text-body font-medium text-transparent select-none",
      )}
    >
      Show more
    </span>
  );
}

const DIARY_WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const DIARY_DAYS = [2, 1, 3, 1, 2, 2, 1, 3, 1, 2, 1, 2];
const DIARY_LEDGER =
  "grid grid-cols-[2rem_2.5rem_minmax(0,1fr)_auto] items-center gap-x-3";

function DiaryEntrySkeleton({
  first,
  index,
}: {
  first: boolean;
  index: number;
}): JSX.Element {
  return (
    <li
      className={cn(
        DIARY_LEDGER,
        "py-2",
        first && "border-t border-border first:border-t-0",
      )}
    >
      {first ? (
        <span className="flex flex-col items-center">
          <SkeletonText
            className="font-zuume text-heading leading-none font-bold tabular-nums"
            text="12"
          />
          <SkeletonText
            className="text-caption tracking-label uppercase"
            text="Sat"
          />
        </span>
      ) : (
        <span />
      )}
      <div className="w-10">
        <PosterTileSkeleton radius={RADIUS.mark} />
      </div>
      <div className="flex min-w-0 items-baseline gap-2">
        <SkeletonLines
          className="min-w-0 flex-1 text-body"
          widths={[EVENT_WIDTHS[index % EVENT_WIDTHS.length]!]}
        />
        <SkeletonText
          className="shrink-0 text-footnote tabular-nums"
          text="2000"
        />
      </div>
      <div className="flex items-center gap-1">
        <StarsSkeleton size={11} />
      </div>
    </li>
  );
}

export function DiarySkeleton(): JSX.Element {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const today = now.getUTCDate();
  let index = 0;
  return (
    <section aria-hidden="true" className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <SkeletonText
            as="h2"
            className="flex items-baseline gap-2 font-zuume text-figure uppercase"
            text="November 2026"
          />
          <div className="flex gap-1">
            <span className="center size-control-sm">
              <SkeletonBlock className="size-4 rounded-full" />
            </span>
            <span className="center size-control-sm">
              <SkeletonBlock className="size-4 rounded-full" />
            </span>
          </div>
        </div>
        <SkeletonText
          as="p"
          className="text-footnote tabular-nums"
          text="15 films · 9 days · ★ 3.5 average"
        />
      </header>
      <div className="grid items-start gap-8 sm:grid-cols-[13rem_minmax(0,1fr)] lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-14">
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-7 gap-1 text-caption">
            {DIARY_WEEKDAYS.map((weekday, at) => (
              <span className="text-center" key={at}>
                <SkeletonText text={weekday} />
              </span>
            ))}
          </div>
          <ol className="grid grid-cols-7 gap-1">
            {range(lead).map((at) => (
              <li key={`lead-${at}`} />
            ))}
            {range(length).map((day) => (
              <li
                className={cn(
                  "aspect-poster rounded-mark",
                  day < today && SKELETON.soft,
                )}
                key={day}
              />
            ))}
          </ol>
        </div>
        <ol className="flex min-w-0 flex-col">
          {DIARY_DAYS.flatMap((count, day) =>
            range(count).map((at) => (
              <DiaryEntrySkeleton
                first={at === 0}
                index={index++}
                key={`${day}-${at}`}
              />
            )),
          )}
        </ol>
      </div>
    </section>
  );
}

function ToolbarSkeleton({ fields }: { fields: number }): JSX.Element {
  const single = fields === 1;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <SkeletonBlock
        className={cn(
          "h-control-md min-w-0 rounded-card",
          single ? "flex-1" : "basis-full md:basis-0 md:flex-1",
        )}
      />
      {range(fields).map((field) => (
        <SkeletonBlock
          className={cn(
            "h-control-md rounded-card",
            single
              ? "w-44 shrink-0 sm:w-56"
              : "min-w-0 flex-1 md:w-44 md:flex-none",
          )}
          key={field}
        />
      ))}
    </div>
  );
}

export function LibrarySkeleton(): JSX.Element {
  return (
    <section aria-hidden="true" className="flex flex-col gap-8">
      <ToolbarSkeleton fields={3} />
      <div className="flex flex-col gap-8">
        <ul className={ACCOUNT_SHELF}>
          {range(LIBRARY_PAGE_SIZE).map((index) => (
            <li className="min-w-0" key={index}>
              <PosterTileSkeleton />
            </li>
          ))}
        </ul>
        <ShowMoreSkeleton />
      </div>
    </section>
  );
}

const REVIEW_CHIPS = ["All", "Reviews", "Ratings"];
const ACCOUNT_REVIEW_LINES = [
  ["100%", "100%", "100%", "100%", "40%"],
  [],
  [],
  ["100%", "100%", "100%", "100%", "56%"],
  [],
  ["78%"],
  [],
  [],
  ["100%", "100%", "100%", "100%", "100%", "28%"],
  [],
] as const;

export function AccountReviewsSkeleton(): JSX.Element {
  return (
    <section aria-hidden="true" className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <SkeletonText
          as="p"
          className="text-footnote tabular-nums"
          text="10 reviews · 100 ratings · ★ 3.5 average"
        />
        <div className="flex items-end gap-2">
          <SkeletonBlock className="size-2.5 rounded-full" />
          <div className="flex h-14 items-end gap-0.5">
            {range(10).map((step) => (
              <SkeletonBlock
                className="w-2 rounded-t-mark"
                key={step}
                style={{ height: `${12 + ((step * 41) % 80)}%` }}
              />
            ))}
          </div>
          <StarsSkeleton size={10} />
        </div>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ChipsSkeleton labels={REVIEW_CHIPS} />
        <SkeletonBlock className="h-control-sm w-40 rounded-full" />
      </div>
      <div className="flex flex-col gap-8">
        <ul className="flex flex-col">
          {range(REVIEWS_PAGE_SIZE).map((index) => (
            <AccountReviewSkeleton
              key={index}
              lines={ACCOUNT_REVIEW_LINES[index % ACCOUNT_REVIEW_LINES.length]!}
            />
          ))}
        </ul>
        <ShowMoreSkeleton />
      </div>
    </section>
  );
}

export function AccountListsSkeleton(): JSX.Element {
  return (
    <section aria-hidden="true" className="flex flex-col gap-8">
      <ToolbarSkeleton fields={1} />
      <div className="flex flex-col gap-8">
        <ListsGridSkeleton count={3} />
      </div>
    </section>
  );
}

const LIST_ENTRIES = 12;

export function ListDetailSkeleton(): JSX.Element {
  return (
    <section aria-hidden="true" className="flex flex-col gap-14">
      <header className="flex flex-col gap-5">
        <span className="inline-flex w-fit items-center gap-1 text-footnote font-medium">
          <SkeletonBlock className={`${BACK_ICON_GHOST} rounded-full`} />
          <SkeletonText text="All lists" />
        </span>
        <div className="flex min-w-0 flex-col gap-3">
          <SkeletonText
            as="h2"
            className="text-heading"
            text="A list of films"
          />
        </div>
      </header>
      <div className="flex flex-col gap-8">
        <ToolbarSkeleton fields={3} />
        <div className="flex flex-col gap-8">
          <ol className={ACCOUNT_SHELF}>
            {range(LIST_ENTRIES).map((index) => (
              <li className="flex min-w-0 flex-col gap-2" key={index}>
                <PosterTileSkeleton />
              </li>
            ))}
          </ol>
        </div>
      </div>
      <section className="flex flex-col gap-5">
        <SkeletonText
          as="h3"
          className="text-callout font-semibold"
          text="Comments 0"
        />
        <SkeletonText
          as="p"
          className="py-8 text-center text-body"
          text="No comments yet"
        />
      </section>
    </section>
  );
}

const NAME = "Account name";

const STATS = ["Films", "Watchlist", "Lists", "Following", "Followers"];

function AccountHeroSkeleton(): JSX.Element {
  return (
    <div className={FILM_CONTAINER_CLASS}>
      <BackdropSkeleton />
      <div className={pageBodyClass(true)}>
        <div className={ACCOUNT_HERO.head}>
          <div className={ACCOUNT_HERO.avatar}>
            <SkeletonBlock
              className={cn(ACCOUNT_HERO.avatarFrame, "w-full shadow-none")}
            />
          </div>
          <div className={ACCOUNT_HERO.column}>
            <div className="flex flex-col items-center gap-2 md:items-start">
              <div className={cn(personNameClass(NAME), ACCOUNT_HERO.name)}>
                <SkeletonBlock className="h-[0.72em] w-[5.4em] rounded-tile" />
              </div>
              <SkeletonBlock className="h-4 w-44 rounded-tile" />
            </div>
            <SkeletonBlock className="h-10 w-full max-w-xl rounded-tile" />
            <div className={ACCOUNT_HERO.stats}>
              {STATS.map((label) => (
                <div className={ACCOUNT_HERO.statCell} key={label}>
                  <div className={ACCOUNT_HERO.stat}>
                    <SkeletonBlock className="h-7 w-10 rounded-tile" />
                    <SkeletonText
                      className={ACCOUNT_HERO.statLabel}
                      text={label}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AccountHeadingSkeleton({
  actions,
  progress = false,
  title,
}: {
  actions?: ReactNode;
  progress?: boolean;
  title: string;
}): JSX.Element {
  return (
    <div aria-hidden="true" className="relative z-10 mb-4">
      <div className="flex min-h-8 w-full flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex min-w-0 shrink-0 items-center gap-2.5">
          <SkeletonCircle size={18} />
          <SkeletonText
            as="h2"
            className={`min-w-0 ${TONE.label}`}
            split
            text={title}
          />
        </div>
        <div className="relative h-2 min-w-6 flex-1">
          <SkeletonBlock
            className={cn(
              "absolute inset-x-0 top-1/2",
              progress ? "h-1 -translate-y-1/2 rounded-full" : "h-px",
            )}
          />
        </div>
        {actions ? (
          <div className="ml-auto max-w-full min-w-0">{actions}</div>
        ) : null}
      </div>
    </div>
  );
}

function AccountPostersSkeleton({ title }: { title: string }): JSX.Element {
  return (
    <section className="flex w-full flex-col">
      <AccountHeadingSkeleton title={title} />
      <div className="deal-poster">
        <div className="deal-row flex overflow-hidden">
          {range(7).map((index) => (
            <div className={DEAL_ITEM} key={index}>
              <SkeletonBlock className="aspect-poster w-full rounded-card" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function StatsSkeleton(): JSX.Element {
  return (
    <section aria-hidden="true" className="flex flex-col gap-10">
      <header className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <SkeletonText
            as="h2"
            className="font-zuume text-figure uppercase"
            text="2026 in review"
          />
          <div className="flex gap-1">
            <span className="center size-control-sm">
              <SkeletonBlock className="size-4 rounded-full" />
            </span>
            <span className="center size-control-sm">
              <SkeletonBlock className="size-4 rounded-full" />
            </span>
          </div>
        </div>
        <SkeletonText
          as="p"
          className="text-footnote tabular-nums"
          text="84 films · 6 rewatches · 4 series"
        />
      </header>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        {range(4).map((index) => (
          <li
            className="flex flex-col gap-1 rounded-card bg-fill p-4"
            key={index}
          >
            <SkeletonText
              className="font-zuume text-figure leading-none"
              text="128"
            />
            <SkeletonText className="text-footnote" text="Films watched" />
          </li>
        ))}
      </ul>
      <section className="flex w-full flex-col">
        <AccountHeadingSkeleton title="Month by month" />
        <div className="flex h-40 items-end gap-1 sm:gap-2">
          {range(12).map((index) => (
            <SkeletonBlock
              className="flex-1 rounded-t-mark"
              key={index}
              style={{ height: `${30 + ((index * 37) % 60)}%` }}
            />
          ))}
        </div>
      </section>
      <AccountPostersSkeleton title="Highest rated" />
    </section>
  );
}

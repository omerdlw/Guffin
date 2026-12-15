"use client";

import {
  Fragment,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import { cn, DETAIL, TONE } from "@/design/tokens";
import {
  type AwardRecipient,
  type Awards,
  tmdbImageSrcSet,
  tmdbImageUrl,
} from "@/lib/tmdb";
import { Part } from "@/motion/choreography/stage";
import { pluralize } from "@/lib/format";
import { movieHref, personHref } from "@/lib/site";
import { CRAFT_ORDER, craftOf, prestigeOf, shortName } from "./awards-data";
import { DockLink } from "@/design/dock/link";
import { Icon } from "@/design/primitives/icon";
import { Image } from "@/design/primitives/image";
import { Segmented } from "@/design/primitives/segmented";
import { Select } from "@/design/primitives/select";
import { tipProps } from "@/design/primitives/tip";
import { Toggle } from "@/design/primitives/toggle";
import { Button } from "@/design/primitives/button";
import { cursorProps } from "@/motion/effects/cursor-props";

export type AwardsGrouping = "board" | "organizations" | "timeline";

export interface AwardsLook {
  button?: string;
  poster?: string;
  shape?: "card" | "pill";
}

interface AwardsFilters {
  grouping: AwardsGrouping;
  organizationId: string;
  winsOnly: boolean;
}

interface AwardItem {
  category: string;
  ceremony: string;
  key: string;
  organizationId: string;
  organizationTitle: string;
  prestige: number;
  posterPath: string | null;
  project: string | null;
  projectId: number | null;
  recipients: AwardRecipient[];
  won: boolean;
  year: string | null;
}

interface AwardGroup {
  items: AwardItem[];
  key: string;
  nominations: number;
  title: string;
  wins: number;
}

const GROUPING_LABELS: Record<Exclude<AwardsGrouping, "board">, string> = {
  organizations: "By organization",
  timeline: "Timeline",
};

const MAX_RECIPIENTS = 4;

const ALL_ORGANIZATIONS = "all";

const LABEL_CLASS = TONE.label;

function flattenAwards(awards: Awards): AwardItem[] {
  return awards.organizations.flatMap((organization) =>
    organization.awards.map((award, index) => ({
      category: award.category,
      ceremony: award.ceremony,
      key: `${organization.id}-${index}`,
      organizationId: organization.id,
      organizationTitle: organization.title,
      prestige: prestigeOf(organization.title),
      posterPath: award.posterPath,
      project: award.project,
      projectId: award.projectId,
      recipients: award.recipients,
      won: award.won,
      year: award.year,
    })),
  );
}

function filterAwards(
  items: readonly AwardItem[],
  {
    organizationId,
    winsOnly,
  }: { organizationId: string | null; winsOnly: boolean },
): AwardItem[] {
  return items.filter(
    (item) =>
      (!winsOnly || item.won) &&
      (!organizationId || item.organizationId === organizationId),
  );
}

const byYearDesc = (a: AwardItem, b: AwardItem) =>
  (b.year ?? "").localeCompare(a.year ?? "") ||
  Number(b.won) - Number(a.won) ||
  a.category.localeCompare(b.category);

function groupAwardItems(
  key: string,
  title: string,
  items: AwardItem[],
): AwardGroup {
  return {
    items: [...items].sort(byYearDesc),
    key,
    nominations: items.filter((item) => !item.won).length,
    title,
    wins: items.filter((item) => item.won).length,
  };
}

function groupAwards(
  items: readonly AwardItem[],
  grouping: "organizations" | "timeline",
): AwardGroup[] {
  const buckets = new Map<string, AwardItem[]>();
  const keyOf = (item: AwardItem) =>
    grouping === "organizations" ? item.organizationId : (item.year ?? "");
  for (const item of items) {
    const key = keyOf(item);
    buckets.set(key, [...(buckets.get(key) ?? []), item]);
  }

  const groups = [...buckets.entries()].map(([key, bucket]) => {
    const first = bucket[0];
    return groupAwardItems(
      key,
      grouping === "organizations"
        ? first.organizationTitle
        : (first.year ?? "Undated"),
      bucket,
    );
  });

  return groups.sort((a, b) =>
    grouping === "timeline"
      ? (b.items[0].year ?? "").localeCompare(a.items[0].year ?? "")
      : a.items[0].prestige - b.items[0].prestige ||
        b.wins - a.wins ||
        b.items.length - a.items.length,
  );
}

interface BoardCell {
  count: number;
  key: string;
  name: string;
  title: string;
  won: boolean;
}

interface BoardRow {
  cells: BoardCell[];
  items: AwardItem[];
  key: string;
  label: string;
  order: number;
  poster: {
    id: number | null;
    path: string | null;
  } | null;
  wins: number;
}

const byStanding = (a: AwardItem, b: AwardItem) =>
  a.prestige - b.prestige ||
  a.organizationTitle.localeCompare(b.organizationTitle) ||
  Number(b.won) - Number(a.won) ||
  (b.year ?? "").localeCompare(a.year ?? "");

function boardRows(items: readonly AwardItem[], byTitle: boolean): BoardRow[] {
  const rows = new Map<string, BoardRow>();
  for (const item of items) {
    const craft = craftOf(item.category, item.organizationTitle);
    const key = byTitle
      ? item.projectId
        ? `movie-${item.projectId}`
        : (item.project ?? "honors")
      : craft.key;
    const row = rows.get(key) ?? {
      cells: [],
      items: [],
      key,
      label: byTitle ? (item.project ?? "Career and honorary") : craft.label,
      order: byTitle ? 0 : CRAFT_ORDER.indexOf(craft.key),
      poster: byTitle ? { id: item.projectId, path: null } : null,
      wins: 0,
    };
    row.items.push(item);
    if (item.won) row.wins += 1;
    if (row.poster && !row.poster.path) row.poster.path = item.posterPath;
    rows.set(key, row);
  }

  for (const row of rows.values()) {
    row.items.sort(byStanding);
    const cells = new Map<string, BoardCell>();
    for (const item of row.items) {
      const cell = cells.get(item.organizationId) ?? {
        count: 0,
        key: item.organizationId,
        name: shortName(item.organizationTitle),
        title: item.organizationTitle,
        won: false,
      };
      cell.count += 1;
      cell.won ||= item.won;
      cells.set(item.organizationId, cell);
    }
    row.cells = [...cells.values()];
  }

  return [...rows.values()].sort(
    (a, b) =>
      b.wins - a.wins ||
      b.items.length - a.items.length ||
      a.order - b.order ||
      a.label.localeCompare(b.label),
  );
}

function Tally({ nominations, wins }: { nominations: number; wins: number }) {
  const parts: ReactNode[] = [];
  if (wins > 0)
    parts.push(
      <span className="font-semibold text-accent">
        {pluralize(wins, "win")}
      </span>,
    );
  if (nominations > 0) parts.push(pluralize(nominations, "nomination"));
  return (
    <span className="text-footnote text-content-tertiary tabular-nums">
      <Joined parts={parts} />
    </span>
  );
}

function countAwardTitles(items: readonly AwardItem[]): number {
  return new Set(
    items.map((item) => item.projectId ?? item.project).filter(Boolean),
  ).size;
}

function InlineLink({
  children,
  href,
  tip,
}: {
  children: ReactNode;
  href: string;
  tip?: ReturnType<typeof tipProps>;
}) {
  return (
    <DockLink href={href} variant="reveal" {...tip}>
      {children}
    </DockLink>
  );
}

function ProjectName({ id, name }: { id: number | null; name: string }) {
  return id ? (
    <InlineLink href={movieHref(id)}>{name}</InlineLink>
  ) : (
    <>{name}</>
  );
}

function PosterLink({
  className,
  id,
  path,
}: {
  className?: string;
  id: number | null;
  path: string;
}) {
  const thumb = (
    <PosterThumb className={cn("w-10", className)} posterPath={path} sharp />
  );
  if (!id) return thumb;
  return (
    <DockLink
      className="pointer-events-auto shrink-0"
      {...cursorProps({ mode: "card" })}
      data-kind="media"
      href={movieHref(id)}
    >
      {thumb}
    </DockLink>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <p className="flex flex-col items-end gap-1">
      <span className="font-zuume text-figure text-content tabular-nums">
        {value}
      </span>
      <span className={cn(LABEL_CLASS, "text-content-tertiary")}>{label}</span>
    </p>
  );
}

function Summary({ awards }: { awards: Awards }) {
  const total = awards.wins + awards.nominations;
  const organizations = awards.organizations.length;
  const won = awards.wins > 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <p className="flex items-end gap-3">
          <span
            className={cn(
              "font-zuume text-display-sm tabular-nums",
              won ? "text-accent" : "text-content",
            )}
          >
            {won ? awards.wins : total}
          </span>
          <span className={cn(LABEL_CLASS, "pb-1 text-content-tertiary")}>
            {won
              ? awards.wins === 1
                ? "win"
                : "wins"
              : total === 1
                ? "nomination"
                : "nominations"}
          </span>
        </p>
        <div className="flex gap-8">
          {won ? (
            <Stat
              label={total === 1 ? "nomination" : "nominations"}
              value={total}
            />
          ) : null}
          <Stat
            label={organizations === 1 ? "organization" : "organizations"}
            value={organizations}
          />
        </div>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-fill">
        <span
          className="block h-full origin-left rounded-full bg-accent"
          style={{ width: `${(awards.wins / Math.max(total, 1)) * 100}%` }}
          data-part="meter"
        />
      </div>
    </div>
  );
}

function Status({ won }: { won: boolean }) {
  if (!won) return null;
  return (
    <span
      className={cn(
        LABEL_CLASS,
        "flex h-5 shrink-0 items-center gap-1 text-accent",
      )}
    >
      <Icon icon="solar:cup-bold" size={12} />
      Won
    </span>
  );
}

function Ledger({ cells }: { cells: BoardCell[] }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body">
      {cells.map((cell, index) => (
        <Fragment key={cell.key}>
          {index > 0 ? (
            <span aria-hidden="true" className="text-content-quaternary">
              ·
            </span>
          ) : null}
          <span
            className={cn(
              "inline-flex items-center gap-1 whitespace-nowrap",
              cell.won ? "font-semibold text-accent" : "text-content-tertiary",
            )}
            title={cell.title}
          >
            {cell.won ? <Icon icon="solar:cup-bold" size={12} /> : null}
            {cell.name}
            {cell.count > 1 ? (
              <span className="font-normal text-content-tertiary tabular-nums">
                ×{cell.count}
              </span>
            ) : null}
            <span className="sr-only">
              {cell.won ? ", won" : ", nominated"}
            </span>
          </span>
        </Fragment>
      ))}
    </span>
  );
}

function BoardEntry({
  item,
  showRecipients,
  showTitles,
}: {
  item: AwardItem;
  showRecipients: boolean;
  showTitles: boolean;
}) {
  const parts: ReactNode[] = [item.category];
  if (showTitles && item.project)
    parts.push(<ProjectName id={item.projectId} name={item.project} />);
  if (showRecipients && item.recipients.length > 0)
    parts.push(<Recipients recipients={item.recipients} />);

  return (
    <li className="flex items-start gap-4 py-3 first:pt-0">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className={cn(
            "text-body font-medium text-pretty",
            item.won ? "text-content" : "text-content-secondary",
          )}
        >
          {item.organizationTitle}
          {item.year ? (
            <span className="font-normal text-content-tertiary tabular-nums">
              {" "}
              {item.year}
            </span>
          ) : null}
        </span>
        <span className="text-footnote text-pretty text-content-tertiary tabular-nums">
          <Joined parts={parts} />
        </span>
      </span>
      <Status won={item.won} />
    </li>
  );
}

function Joined({ parts }: { parts: ReactNode[] }) {
  return parts.map((part, index) => (
    <Fragment key={index}>
      {index > 0 ? " · " : null}
      {part}
    </Fragment>
  ));
}

function Recipients({ recipients }: { recipients: AwardRecipient[] }) {
  const names = recipients.slice(0, MAX_RECIPIENTS);
  const more = recipients.length - names.length;
  return (
    <>
      {names.map((recipient, index) => (
        <Fragment key={recipient.id}>
          {index > 0 ? ", " : null}
          <InlineLink
            href={personHref(recipient.id)}
            tip={tipProps(recipient.name, {
              image: tmdbImageUrl("profile", recipient.profilePath, "h632"),
              side: "bottom",
            })}
          >
            {recipient.name}
          </InlineLink>
        </Fragment>
      ))}
      {more > 0 ? ` +${more}` : null}
    </>
  );
}

function BoardLine({
  index,
  look,
  onToggle,
  open,
  row,
  showRecipients,
  showTitles,
}: {
  index: number;
  look: AwardsLook;
  onToggle: () => void;
  open: boolean;
  row: BoardRow;
  showRecipients: boolean;
  showTitles: boolean;
}) {
  const panel = `award-${row.key}`;

  return (
    <Part
      as="li"
      className="relative border-t border-border first:border-t-0"
      index={index}
      name="laurel"
    >
      <div {...TRACE_ROW} className="flex flex-col">
        <div className="relative">
          <Button
            aria-controls={panel}
            aria-expanded={open}
            aria-label={row.label}
            className="absolute inset-0 cursor-pointer rounded-tile"
            onClick={onToggle}
          />
          <div className="pointer-events-none relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-10 gap-y-3 px-3 py-3.5 @2xl:grid-cols-[13rem_minmax(0,1fr)_auto]">
            <span className="flex min-w-0 items-center gap-3.5">
              {row.poster?.path ? (
                <PosterLink
                  className={look.poster}
                  id={row.poster.id}
                  path={row.poster.path}
                />
              ) : null}
              <span className="flex min-w-0 flex-col gap-0.5">
                <span
                  className={cn(
                    "line-clamp-2 text-body font-semibold text-pretty",
                    row.wins > 0 ? "text-content" : "text-content-secondary",
                  )}
                >
                  {row.poster?.id ? (
                    <span className="pointer-events-auto">
                      <ProjectName id={row.poster.id} name={row.label} />
                    </span>
                  ) : (
                    row.label
                  )}
                </span>
                <Tally
                  nominations={row.items.length - row.wins}
                  wins={row.wins}
                />
              </span>
            </span>
            <span className="col-span-2 row-start-2 @2xl:col-span-1 @2xl:col-start-2 @2xl:row-start-1">
              <Ledger cells={row.cells} />
            </span>
            <span
              className="row-start-1 flex text-content-tertiary @2xl:col-start-3"
              style={{ transform: open ? "rotate(180deg)" : undefined }}
              data-part="turn"
            >
              <Icon icon="solar:alt-arrow-down-linear" size={14} />
            </span>
          </div>
        </div>
        <div
          className="grid"
          id={panel}
          style={{
            gridTemplateRows: open ? "1fr" : "0fr",
            opacity: open ? 1 : 0,
          }}
          data-part="fold"
        >
          <div className="min-h-0 overflow-hidden" inert={!open}>
            <ul
              className={`flex flex-col divide-y divide-border px-3 pt-1 pb-4 ${DETAIL.awardsListInset}`}
            >
              {row.items.map((item) => (
                <BoardEntry
                  item={item}
                  key={item.key}
                  showRecipients={showRecipients}
                  showTitles={showTitles && !row.poster}
                />
              ))}
            </ul>
          </div>
        </div>
      </div>
    </Part>
  );
}

function AwardBoard({
  byTitle,
  items,
  look,
  showRecipients,
  showTitles,
}: {
  byTitle: boolean;
  items: readonly AwardItem[];
  look: AwardsLook;
  showRecipients: boolean;
  showTitles: boolean;
}) {
  const rows = boardRows(items, byTitle);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [list, setList] = useState<HTMLUListElement | null>(null);
  const { trace, props } = useTrace(list);
  const toggle = (key: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  return (
    <ul className="relative -mx-3 flex flex-col" ref={setList} {...props}>
      <Trace trace={trace} />
      {rows.map((row, index) => (
        <BoardLine
          index={index}
          key={row.key}
          look={look}
          onToggle={() => toggle(row.key)}
          open={open.has(row.key)}
          row={row}
          showRecipients={showRecipients}
          showTitles={showTitles}
        />
      ))}
    </ul>
  );
}

function AwardRow({
  index,
  item,
  look,
  omit,
  showRecipients,
  showTitles,
}: {
  index: number;
  item: AwardItem;
  look: AwardsLook;
  omit: "organizations" | "timeline";
  showRecipients: boolean;
  showTitles: boolean;
}) {
  const parts: ReactNode[] = [];
  if (showRecipients && item.recipients.length > 0)
    parts.push(<Recipients recipients={item.recipients} />);
  if (showTitles && item.project) {
    parts.push(<ProjectName id={item.projectId} name={item.project} />);
  }
  if (omit !== "organizations") parts.push(item.organizationTitle);
  if (omit !== "timeline" && item.year) parts.push(item.year);

  return (
    <Part
      as="li"
      className="flex items-start gap-4 py-4 first:pt-0"
      index={index}
      name="laurel"
    >
      {showTitles && item.posterPath ? (
        <PosterLink
          className={look.poster}
          id={item.projectId}
          path={item.posterPath}
        />
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className={cn(
            "text-body font-medium text-pretty",
            item.won ? "text-content" : "text-content-secondary",
          )}
        >
          {item.category}
        </span>
        {parts.length > 0 ? (
          <span className="text-footnote text-pretty text-content-tertiary tabular-nums">
            <Joined parts={parts} />
          </span>
        ) : null}
      </div>
      <Status won={item.won} />
    </Part>
  );
}

function AwardGroupBlock({
  group,
  grouping,
  look,
  showRecipients,
  showTitles,
}: {
  group: AwardGroup;
  grouping: "organizations" | "timeline";
  look: AwardsLook;
  showRecipients: boolean;
  showTitles: boolean;
}) {
  return (
    <section className="grid grid-cols-1 gap-5 border-t border-border pt-6 @2xl:grid-cols-[13rem_minmax(0,1fr)] @2xl:gap-10">
      <Part
        as="header"
        className="flex flex-col gap-2 self-start @2xl:sticky @2xl:top-6"
        name="laurel"
      >
        <h3
          className={
            grouping === "timeline"
              ? "font-zuume text-figure leading-crop text-content uppercase tabular-nums"
              : "text-title text-balance text-content"
          }
        >
          {group.title}
        </h3>
        <Tally nominations={group.nominations} wins={group.wins} />
      </Part>
      <ul className="flex min-w-0 flex-col divide-y divide-border">
        {group.items.map((item, index) => (
          <AwardRow
            index={index}
            item={item}
            key={item.key}
            look={look}
            omit={grouping}
            showRecipients={showRecipients}
            showTitles={showTitles}
          />
        ))}
      </ul>
    </section>
  );
}

function AwardsNotice({ children }: { children: string }) {
  return <p className="py-6 text-body text-content-tertiary">{children}</p>;
}

export function AwardsView({
  awards,
  groupings,
  look = {},
  showRecipients = false,
  summary = true,
}: {
  awards: Awards | null;
  groupings: readonly AwardsGrouping[];
  look?: AwardsLook;
  showRecipients?: boolean;
  summary?: boolean;
}) {
  const [filters, setFilters] = useState<AwardsFilters>({
    grouping: groupings[0] ?? "board",
    organizationId: ALL_ORGANIZATIONS,
    winsOnly: false,
  });
  const { grouping, organizationId, winsOnly } = filters;
  const body = useRef<HTMLDivElement>(null);
  const [hold, setHold] = useState<number | null>(null);
  const updateFilters = (patch: Partial<AwardsFilters>) => {
    const height = body.current?.offsetHeight ?? 0;
    if (height > 0) setHold(height);
    setFilters((current) => ({ ...current, ...patch }));
  };
  useEffect(() => {
    const node = body.current;
    if (hold === null || !node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry && !entry.isIntersecting) setHold(null);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hold]);
  const items = awards ? flattenAwards(awards) : [];
  const shown = filterAwards(items, {
    organizationId:
      organizationId === ALL_ORGANIZATIONS ? null : organizationId,
    winsOnly,
  });
  const groups = grouping === "board" ? [] : groupAwards(shown, grouping);

  if (!awards) {
    return (
      <AwardsNotice>
        Awards are unavailable right now. Please try again in a moment
      </AwardsNotice>
    );
  }
  if (items.length === 0) {
    return <AwardsNotice>No awards or nominations on record</AwardsNotice>;
  }

  const showTitles = countAwardTitles(items) > 1;
  const label = (key: AwardsGrouping) =>
    key === "board"
      ? showTitles
        ? "By title"
        : "By category"
      : GROUPING_LABELS[key];

  return (
    <div className="@container flex flex-col gap-8">
      {summary ? <Summary awards={awards} /> : null}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
        {groupings.length > 1 ? (
          <Segmented
            ariaLabel="Group awards"
            items={groupings.map((key) => ({ key, label: label(key) }))}
            onChange={(next) => updateFilters({ grouping: next })}
            value={grouping}
          />
        ) : null}
        <div className="flex flex-wrap items-center gap-2.5 sm:ml-auto">
          {awards.organizations.length > 1 ? (
            <Select
              ariaLabel="Organization"
              className="w-48"
              shape={look.shape}
              onChange={(next) => updateFilters({ organizationId: next })}
              options={[
                { label: "All organizations", value: ALL_ORGANIZATIONS },
                ...awards.organizations.map((organization) => ({
                  label: organization.title,
                  value: organization.id,
                })),
              ]}
              size="sm"
              value={organizationId}
            />
          ) : null}
          {awards.wins > 0 ? (
            <Toggle
              pressed={winsOnly}
              className={cn("px-3 font-semibold", look.button)}
              intent="neutral"
              size="sm"
              onClick={() => updateFilters({ winsOnly: !winsOnly })}
            >
              <Icon icon="solar:cup-bold" size={13} />
              Wins only
            </Toggle>
          ) : null}
        </div>
      </div>

      <div ref={body} style={hold === null ? undefined : { minHeight: hold }}>
        <div
          className="flex flex-col gap-8"
          key={`${grouping}:${organizationId}:${winsOnly}`}
        >
          {shown.length === 0 ? (
            <AwardsNotice>Nothing matches these filters</AwardsNotice>
          ) : grouping === "board" ? (
            <AwardBoard
              byTitle={showTitles}
              items={shown}
              look={look}
              showRecipients={showRecipients}
              showTitles={showTitles}
            />
          ) : (
            groups.map((group) => (
              <AwardGroupBlock
                group={group}
                grouping={grouping}
                key={group.key}
                look={look}
                showRecipients={showRecipients}
                showTitles={showTitles}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

const TRACE_ROW = { "data-trace-row": "" } as const;

const ROW = "[data-trace-row]";

function useTrace(list: HTMLElement | null) {
  const trace = useRef<HTMLSpanElement>(null);
  const shown = useRef<Element | null>(null);

  const place = (element: HTMLElement, row: Element) => {
    if (!list) return;
    const from = list.getBoundingClientRect();
    const box = row.getBoundingClientRect();
    element.style.translate = `${box.left - from.left}px ${box.top - from.top}px`;
    element.style.width = `${box.width}px`;
    element.style.height = `${box.height}px`;
  };

  const show = (row: Element | null) => {
    const element = trace.current;
    if (!element || !list || row === shown.current) return;
    shown.current = row;
    if (!row) {
      element.style.opacity = "0";
      return;
    }
    const appearing = element.style.opacity !== "1";
    if (appearing) element.style.transition = "none";
    place(element, row);
    if (appearing) {
      void element.offsetWidth;
      element.style.transition = "";
    }
    element.style.opacity = "1";
  };

  useEffect(() => {
    if (!list) return;
    const observer = new ResizeObserver(() => {
      const row = shown.current;
      if (row && trace.current) place(trace.current, row);
    });
    observer.observe(list);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list]);

  const rowOf = (target: EventTarget) =>
    target instanceof Element ? target.closest(ROW) : null;

  return {
    trace,
    props: {
      onPointerOver: (event: PointerEvent) => {
        const row = rowOf(event.target);
        if (row) show(row);
      },
      onPointerLeave: () => show(null),
    },
  };
}

function Trace({ trace }: { trace: RefObject<HTMLSpanElement | null> }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 rounded-tile bg-fill-hover opacity-0 ring-1 ring-border-strong ring-inset"
      ref={trace}
      data-part="trace"
    />
  );
}

/* A sharp thumb picks the width the screen needs: the original is ~2000px. */
const SHARP_THUMB_WIDTHS = ["w92", "w154", "w185", "w342"] as const;

function PosterThumb({
  className,
  posterPath,
  sharp = false,
}: {
  className: string;
  posterPath: string | null;
  sharp?: boolean;
}) {
  return (
    <div
      className={`relative aspect-poster shrink-0 overflow-hidden bg-fill ring-1 ring-border ring-inset ${className}`}
      {...cursorProps({ frame: true })}
      data-slot="frame"
    >
      <Image
        alt=""
        className="object-cover"
        fallback={
          <div className="center h-full w-full text-content-quaternary">
            <Icon icon="solar:clapperboard-play-bold" size={16} />
          </div>
        }
        sizes="80px"
        src={tmdbImageUrl("poster", posterPath, sharp ? "w342" : "w92")}
        srcSet={
          sharp
            ? (tmdbImageSrcSet("poster", posterPath, SHARP_THUMB_WIDTHS) ??
              undefined)
            : undefined
        }
      />
    </div>
  );
}

"use client";

import {
  type CSSProperties,
  type FormEvent,
  type JSX,
  memo,
  type ReactNode,
  useEffect,
  useState,
} from "react";
import { useToast } from "@omerdlw/base-framework/notification";
import { report } from "@omerdlw/base-framework/utils";
import { tmdbImageUrl } from "@/lib/tmdb";
import { useTask } from "@/lib/hooks";
import {
  createTitleListAction,
  getTitleListsAction,
  setListMembershipAction,
} from "./actions";
import {
  countTitles,
  LIST_KINDS,
  LIST_PICKER,
  LIST_TITLE_MAX,
  type ListKind,
  listMarkVariants,
  listRowVariants,
  type MovieListSummary,
  previewPosters,
} from "./model";
import { ActionIcon } from "@/design/dock/action";
import { Button } from "@/design/primitives/button";
import { defineSurface } from "@/design/dock/define";
import { Icon } from "@/design/primitives/icon";
import { Image } from "@/design/primitives/image";
import { Input } from "@/design/primitives/input";
import { Spinner } from "@/design/primitives/loader";
import {
  SURFACE_META,
  SURFACE_SCROLL,
  SURFACE_STACK,
  SURFACE_TITLE,
  SurfaceLoading,
  SurfacePart,
  SurfaceStage,
  SurfaceSwap,
} from "@/design/dock/surface";
import { Toggle } from "@/design/primitives/toggle";
import { cn } from "@/design/tokens";

interface ListPickerLibrary {
  lists: MovieListSummary[];
  memberships: ReadonlySet<string>;
  status: "error" | "loading" | "ready";
}

interface ListPickerData {
  kind: ListKind;
  /** The TMDB id of the film or series being filed. */
  tmdbId: number;
}

const FAN_POSTERS = 3;

const FAN: Record<number, readonly number[]> = {
  1: [0],
  2: [-0.5, 0.5],
  3: [-1, 1, 0],
};

export const listPickerSurface = defineSurface<{ data: ListPickerData }>({
  component: ListPickerSurface,
  description: ({ data }) =>
    data.kind === "series"
      ? "Choose the lists this series belongs to"
      : "Choose the lists this movie belongs to",
  icon: "solar:list-plus-bold",
  title: "Your Lists",
});

function ListFan({ list }: { list: MovieListSummary }): JSX.Element {
  const posters = previewPosters(list)
    .slice(0, FAN_POSTERS)
    .map((path) => tmdbImageUrl("poster", path, "w185"))
    .filter((src): src is string => Boolean(src));
  const fan = FAN[posters.length] ?? [];
  const order = posters.length === 3 ? [0, 2, 1] : posters.map((_, i) => i);

  return (
    <span className={LIST_PICKER.fan}>
      {posters.length === 0 ? (
        <Icon
          className="text-content-quaternary"
          icon="solar:folder-bold"
          size={18}
        />
      ) : null}
      {order.map((index, slot) => (
        <span
          className={LIST_PICKER.leaf}
          data-slot="leaf"
          key={index}
          style={
            {
              "--fan": fan[slot],
            } as CSSProperties
          }
        >
          <Image
            alt=""
            className="size-full object-cover select-none pointer-events-none"
            decoding="async"
            loading="lazy"
            src={posters[index]!}
            wrapperClassName="size-full bg-fill"
          />
        </span>
      ))}
    </span>
  );
}

function ListMark({
  inList,
  pending,
}: {
  inList: boolean;
  pending: boolean;
}): JSX.Element {
  return (
    <span className={listMarkVariants({ chosen: inList })}>
      {pending ? (
        <Spinner size={12} />
      ) : (
        <Icon icon={inList ? "solar:check-bold" : "solar:add-bold"} size={14} />
      )}
    </span>
  );
}

const ListRow = memo(function ListRow({
  inList,
  kind,
  list,
  onToggle,
  pending,
}: {
  inList: boolean;
  kind: ListKind;
  list: MovieListSummary;
  onToggle: () => void;
  pending: boolean;
}): JSX.Element {
  return (
    <Toggle
      aria-busy={pending || undefined}
      pressed={inList}
      className={listRowVariants({ chosen: inList })}
      disabled={pending}
      onClick={onToggle}
    >
      <ListFan list={list} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={SURFACE_TITLE}>{list.title}</span>
        <span
          className={cn(SURFACE_META, "flex items-center gap-1.5 font-medium")}
        >
          {list.isPrivate ? <Icon icon="solar:lock-bold" size={12} /> : null}
          {countTitles(list.itemsCount, kind)}
        </span>
      </span>
      <ListMark inList={inList} pending={pending} />
    </Toggle>
  );
});

function PickerNote({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}): JSX.Element {
  return (
    <SurfacePart className={cn("center text-center", className)} name="note">
      {children}
    </SurfacePart>
  );
}

function ListShelf({
  kind,
  library,
  onToggle,
  pending,
}: {
  kind: ListKind;
  library: ListPickerLibrary;
  onToggle: (list: MovieListSummary) => void;
  pending: (listId: string) => boolean;
}): JSX.Element {
  if (library.status === "loading") {
    return <SurfaceLoading />;
  }

  if (library.status === "error") {
    return (
      <PickerNote className="min-h-40 flex-col gap-1.5">
        <div className="center size-10 rounded-full bg-fill text-content-tertiary">
          <Icon icon="solar:danger-bold" size={20} />
        </div>
        <p className="text-body text-content-secondary">
          Your lists could not be loaded
        </p>
      </PickerNote>
    );
  }

  if (library.lists.length === 0) {
    return (
      <PickerNote className="min-h-40 flex-col gap-2 py-6">
        <div className="center size-12 rounded-full bg-fill text-content-quaternary ring-1 ring-border-strong ring-inset">
          <Icon icon="solar:folder-open-bold" size={22} />
        </div>
        <div className="flex flex-col gap-0.5">
          <p className="text-body font-medium text-content-secondary">
            No lists yet
          </p>
          <p className="text-footnote text-content-tertiary">
            Name one above to start it with this{" "}
            {kind === "series" ? "series" : "movie"}
          </p>
        </div>
      </PickerNote>
    );
  }

  const inCount = library.lists.filter((list) =>
    library.memberships.has(list.id),
  ).length;

  return (
    <div className="flex flex-col gap-1.5">
      <SurfacePart className={LIST_PICKER.summary} name="note">
        {standing(inCount, library.lists.length)}
      </SurfacePart>
      {library.lists.map((list, index) => (
        <SurfacePart index={index} key={list.id} name="row">
          <ListRow
            inList={library.memberships.has(list.id)}
            kind={kind}
            list={list}
            onToggle={() => onToggle(list)}
            pending={pending(list.id)}
          />
        </SurfacePart>
      ))}
    </div>
  );
}

function standing(inCount: number, total: number): string {
  if (total === 1) return inCount ? "In your list" : "Not in your list yet";
  if (inCount === 0) return `Not in any of your ${total} lists yet`;
  return `In ${inCount} of your ${total} lists`;
}

function shelfKeyOf({ lists, status }: ListPickerLibrary): string {
  if (status !== "ready") return status;
  return lists.length === 0 ? "empty" : "rows";
}

function toggleMember(
  members: ReadonlySet<string>,
  id: string,
  present: boolean,
): Set<string> {
  const next = new Set(members);
  if (present) next.add(id);
  else next.delete(id);
  return next;
}

const CREATE = "create";

function ListPickerSurface({ data }: { data: ListPickerData }): JSX.Element {
  const toast = useToast();
  const { kind, tmdbId } = data;

  const [library, setLibrary] = useState<ListPickerLibrary>({
    lists: [],
    memberships: new Set(),
    status: "loading",
  });
  const [draft, setDraft] = useState({ isPrivate: false, title: "" });
  const task = useTask({
    fallback: "Couldn't update your list. Please try again",
    name: "ListPickerSurface toggle",
  });
  const creating = task.busy(CREATE);

  useEffect(() => {
    let cancelled = false;
    getTitleListsAction(kind, tmdbId)
      .then((result) => {
        if (cancelled) return;
        if (result.success) {
          const memberships = new Set(result.memberships);
          const lists = [...result.lists].sort(
            (a, b) =>
              Number(memberships.has(b.id)) - Number(memberships.has(a.id)),
          );
          setLibrary({ lists, memberships, status: "ready" });
        } else {
          setLibrary((current) => ({ ...current, status: "error" }));
          toast(result.error);
        }
      })
      .catch((error) => {
        if (cancelled) return;
        report("ListPickerSurface load", error);
        setLibrary((current) => ({ ...current, status: "error" }));
      });
    return () => {
      cancelled = true;
    };
  }, [kind, tmdbId, toast]);

  const remember = (list: MovieListSummary, inList: boolean) =>
    setLibrary((current) => ({
      ...current,
      lists: current.lists.some((item) => item.id === list.id)
        ? current.lists.map((item) => (item.id === list.id ? list : item))
        : [list, ...current.lists],
      memberships: toggleMember(current.memberships, list.id, inList),
    }));

  async function toggle(list: MovieListSummary) {
    const result = await task.run(
      () =>
        setListMembershipAction(
          kind,
          tmdbId,
          list.id,
          !library.memberships.has(list.id),
        ),
      { key: list.id },
    );
    if (result) remember(result.list, result.inList);
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    const name = draft.title.trim();
    if (!name) return;
    const result = await task.run(
      () => createTitleListAction(kind, tmdbId, name, draft.isPrivate),
      {
        fallback: "Couldn't create your list. Please try again",
        key: CREATE,
        name: "ListPickerSurface create",
      },
    );
    if (!result) return;
    remember(result.list, result.inList);
    setDraft((current) => ({ ...current, title: "" }));
  }

  return (
    <SurfaceStage>
      <div className={SURFACE_STACK}>
        <SurfacePart name="item">
          <form onSubmit={create}>
            <Input
              aria-label="New list name"
              disabled={creating}
              end={
                <>
                  <Toggle
                    aria-label={
                      draft.isPrivate ? "Private list" : "Public list"
                    }
                    pressed={draft.isPrivate}
                    icon
                    intent="ghost"
                    shape="pill"
                    size="sm"
                    title={draft.isPrivate ? "Private" : "Public"}
                    onClick={() =>
                      setDraft((current) => ({
                        ...current,
                        isPrivate: !current.isPrivate,
                      }))
                    }
                  >
                    <ActionIcon
                      icon={
                        draft.isPrivate
                          ? "solar:lock-bold"
                          : "solar:lock-unlocked-linear"
                      }
                      size={16}
                    />
                  </Toggle>
                  <Button
                    aria-label={`Create list and add this ${LIST_KINDS[kind].noun === "film" ? "movie" : "series"}`}
                    intent="primary"
                    icon
                    shape="pill"
                    size="sm"
                    disabled={!draft.title.trim()}
                    loading={creating}
                    type="submit"
                  >
                    <Icon icon="solar:add-bold" size={16} />
                  </Button>
                </>
              }
              maxLength={LIST_TITLE_MAX}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  title: event.target.value,
                }))
              }
              placeholder="New list"
              value={draft.title}
            />
          </form>
        </SurfacePart>

        <div className={cn(SURFACE_SCROLL, "flex max-h-scroll-sm flex-col")}>
          <SurfaceSwap cue="rows" id={shelfKeyOf(library)}>
            <ListShelf
              kind={kind}
              library={library}
              onToggle={(list) => void toggle(list)}
              pending={task.busy}
            />
          </SurfaceSwap>
        </div>
      </div>
    </SurfaceStage>
  );
}

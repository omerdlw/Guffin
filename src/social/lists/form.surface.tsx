"use client";

import { type FormEvent, type JSX, useState } from "react";
import { useRouter } from "next/navigation";
import {
  useDockActions,
  useSurfacePreload,
} from "@omerdlw/base-framework/dock";
import { useTask } from "@omerdlw/base-framework/notification";
import { useConfirm } from "@/social/confirm";
import { cn, WELL, WELL_HOVER } from "@/design/tokens";
import { accountHref, listHref } from "@/lib/site";
import { deleteListAction, saveListAction } from "./actions";
import {
  LIST_DESCRIPTION_MAX,
  LIST_KINDS,
  LIST_TITLE_MAX,
  type ListDraft,
  type ListFormData,
  type ListKind,
} from "./model";
import { listOrderSurface } from "@/social/surfaces";
import { Button } from "@/design/primitives/button";
import { defineSurface } from "@/design/dock/define";
import {
  HighlightGroup,
  useHighlightReset,
} from "@/design/primitives/highlight";
import { Icon } from "@/design/primitives/icon";
import { Input, Textarea } from "@/design/primitives/input";
import {
  SURFACE_PANEL,
  SURFACE_STACK,
  SURFACE_TITLE,
  SurfaceActions,
  SurfacePart,
  SurfaceStage,
} from "@/design/dock/surface";
import { SurfaceSegmented } from "@/design/primitives/segmented";
import { SurfaceHeader, SurfaceHeaderAction } from "@/design/dock/header";
import { Switch } from "@/design/primitives/switch";
export const listFormSurface = defineSurface<{ data: ListFormData }>({
  component: ListFormSurface,
  description: ({ data }) =>
    data.list ? "Change this list" : "Name it and make it yours",
  icon: ({ data }) => (data.list ? "solar:pen-bold" : "solar:add-bold"),
  title: ({ data }) => (data.list ? "Edit List" : "New List"),
});

function Option({
  checked,
  description,
  disabled,
  icon,
  label,
  onChange,
}: {
  checked: boolean;
  description: string;
  disabled: boolean;
  icon: string;
  label: string;
  onChange: (value: boolean) => void;
}): JSX.Element {
  return (
    <label
      onClick={(event) => {
        if ((event.target as Element).closest('[role="switch"]') || disabled)
          return;
        event.preventDefault();
        onChange(!checked);
      }}
      className={cn(
        "liquid-touch group relative flex h-full cursor-pointer flex-col gap-3 rounded-card p-3 select-none",
        checked
          ? "bg-accent-fill ring-1 ring-accent-border ring-inset hover:bg-accent-fill-hover"
          : `${WELL} ${WELL_HOVER}`,
      )}
    >
      <span className="flex items-center justify-between">
        <span
          className={cn(
            "center size-control-md rounded-full",
            checked
              ? "bg-accent-fill-hover text-accent-content"
              : "bg-fill text-content-secondary",
          )}
        >
          <Icon className="ui-glyph center" icon={icon} size={18} />
        </span>
        <Switch
          aria-label={label}
          checked={checked}
          disabled={disabled}
          onCheckedChange={onChange}
        />
      </span>
      <span className="flex min-w-0 flex-col px-0.5">
        <span className={SURFACE_TITLE}>{label}</span>
        <span className="text-footnote text-content-tertiary">
          {description}
        </span>
      </span>
    </label>
  );
}

function KindChoice({
  disabled,
  kind,
  onChange,
}: {
  disabled: boolean;
  kind: ListKind;
  onChange: (kind: ListKind) => void;
}): JSX.Element {
  return (
    <SurfaceSegmented
      ariaLabel="What the list holds"
      kind="value"
      items={[
        { key: "movie" as const, label: LIST_KINDS.movie.label },
        { key: "series" as const, label: LIST_KINDS.series.label },
      ]}
      onChange={disabled ? () => {} : onChange}
      value={kind}
    />
  );
}

function ListFormSurface({ data }: { data: ListFormData }): JSX.Element {
  const router = useRouter();
  const { closeSurface, navigate, openSurface } = useDockActions();
  useSurfacePreload(listOrderSurface);
  const resetHighlight = useHighlightReset();
  const list = data.list;

  const [draft, setDraft] = useState<ListDraft>({
    description: list?.description ?? "",
    isPrivate: list?.isPrivate ?? false,
    isRanked: list?.isRanked ?? false,
    kind: list?.kind ?? data.kind ?? "movie",
    title: list?.title ?? "",
  });
  const task = useTask({
    fallback: "Couldn't save your list. Please try again",
    name: "ListFormSurface save",
  });
  const confirm = useConfirm();

  const updateDraft = (patch: Partial<ListDraft>) =>
    setDraft((current) => ({ ...current, ...patch }));

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft.title.trim() || task.pending) return;
    const result = await task.run(
      () => saveListAction(list?.id ?? null, draft),
      { key: "save" },
    );
    if (!result) return;
    closeSurface?.();
    if (list) router.refresh();
    else void navigate(listHref(data.username, result.slug));
  }

  async function remove() {
    if (!list || task.pending) return;
    const yes = await confirm({
      description: "The list and its order are removed for good",
      title: `Delete ${list.title}?`,
    });
    if (!yes) return;
    const result = await task.run(() => deleteListAction(list.id), {
      fallback: "Couldn't delete this list. Please try again",
      key: "delete",
      name: "ListFormSurface delete",
    });
    if (!result) return;
    closeSurface?.();
    void navigate(`${accountHref(data.username)}/lists`);
  }

  const disabled = task.pending;
  const canOrder = list !== undefined && (list.itemsCount ?? 0) > 1;

  return (
    <SurfaceStage>
      {canOrder ? (
        <SurfaceHeader>
          <SurfaceHeaderAction
            disabled={disabled}
            icon="solar:sort-vertical-bold"
            label={list.kind === "series" ? "Series order" : "Film order"}
            onClick={() =>
              void (
                openSurface &&
                listOrderSurface.open(openSurface, {
                  data: {
                    kind: list.kind,
                    listId: list.id,
                    title: list.title,
                  },
                })
              )
            }
            text
          />
        </SurfaceHeader>
      ) : null}
      <form onSubmit={save}>
        <HighlightGroup>
          <div className={SURFACE_STACK}>
            <SurfacePart
              className={cn(SURFACE_PANEL, "flex flex-col")}
              name="item"
            >
              <Input
                aria-label="List name"
                appearance="bare"
                className="h-13 bg-transparent px-4 text-title text-content placeholder:font-medium placeholder:text-content-tertiary hover:placeholder:text-content-secondary focus:placeholder:text-content-secondary"
                disabled={disabled}
                maxLength={LIST_TITLE_MAX}
                onChange={(event) => updateDraft({ title: event.target.value })}
                placeholder="List name"
                value={draft.title}
                {...resetHighlight}
              />
              <span aria-hidden="true" className="mx-4 h-px bg-border" />
              <Textarea
                aria-label="Description"
                appearance="bare"
                className="w-full resize-none bg-transparent px-4 py-3 text-body leading-6 text-content-secondary placeholder:text-content-tertiary"
                disabled={disabled}
                maxHeight={180}
                maxLength={LIST_DESCRIPTION_MAX}
                minHeight={84}
                onChange={(event) =>
                  updateDraft({ description: event.target.value })
                }
                placeholder="What is this list about? (optional)"
                value={draft.description}
                {...resetHighlight}
              />
            </SurfacePart>
            {list ? null : (
              <SurfacePart name="item">
                <KindChoice
                  disabled={disabled}
                  kind={draft.kind}
                  onChange={(kind) => updateDraft({ kind })}
                />
              </SurfacePart>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <SurfacePart name="item">
                <Option
                  checked={draft.isRanked}
                  description="Numbered, in your order"
                  disabled={disabled}
                  icon="solar:ranking-bold"
                  label="Ranked"
                  onChange={(isRanked) => updateDraft({ isRanked })}
                />
              </SurfacePart>
              <SurfacePart name="item">
                <Option
                  checked={draft.isPrivate}
                  description="Only you can see it"
                  disabled={disabled}
                  icon="solar:lock-bold"
                  label="Private"
                  onChange={(isPrivate) => updateDraft({ isPrivate })}
                />
              </SurfacePart>
            </div>

            <SurfaceActions>
              {list ? (
                <Button
                  intent="neutral"
                  disabled={disabled}
                  loading={task.busy("delete")}
                  onClick={() => void remove()}
                  {...resetHighlight}
                >
                  <Icon icon="solar:trash-bin-trash-bold" size={16} />
                  Delete
                </Button>
              ) : null}
              <Button
                intent="primary"
                disabled={!draft.title.trim() || disabled}
                loading={task.busy("save")}
                type="submit"
                {...resetHighlight}
              >
                {list ? "Save" : "Create list"}
              </Button>
            </SurfaceActions>
          </div>
        </HighlightGroup>
      </form>
    </SurfaceStage>
  );
}

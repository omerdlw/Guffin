"use client";

import { type JSX, type KeyboardEvent, memo, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useDockActions } from "@omerdlw/base-framework/dock";
import { useToast } from "@omerdlw/base-framework/notification";
import { report } from "@omerdlw/base-framework/utils";
import { tmdbImageUrl } from "@/lib/tmdb";
import { Reorder, useDragControls } from "@/motion";
import { useTask } from "@/lib/hooks";
import { getListOrderAction, reorderListAction } from "./actions";
import type { ListKind, ListOrderItem } from "./model";
import { Button } from "@/design/primitives/button";
import { defineSurface } from "@/design/dock/define";
import { HighlightGroup, useHighlight } from "@/design/primitives/highlight";
import { Icon } from "@/design/primitives/icon";
import { Image } from "@/design/primitives/image";
import {
  SURFACE_META,
  SURFACE_POSTER,
  SURFACE_SCROLL,
  SURFACE_STACK,
  SURFACE_TEXT,
  SURFACE_TILE_INNER,
  SURFACE_TITLE,
  SurfaceActions,
  SurfaceLoading,
  SurfaceNote,
  SurfacePart,
  SurfaceStage,
  tileVariants,
} from "@/design/dock/surface";
import { cn } from "@/design/tokens";

interface ListOrderState {
  order: ListOrderItem[];
  saved: ListOrderItem[] | null;
  status: "failed" | "loading" | "ready";
}

interface ListOrderData {
  kind?: ListKind;
  listId: string;
  title: string;
}

function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function orderKeyTarget(
  key: string,
  index: number,
  total: number,
): number | null {
  switch (key) {
    case "ArrowUp":
      return index - 1;
    case "ArrowDown":
      return index + 1;
    case "Home":
      return 0;
    case "End":
      return total - 1;
    default:
      return null;
  }
}

export const listOrderSurface = defineSurface<{ data: ListOrderData }>({
  component: ListOrderSurface,
  description: ({ data }) => data.title,
  icon: "solar:sort-vertical-bold",
  title: ({ data }) => (data.kind === "series" ? "Series Order" : "Film Order"),
});

const OrderRow = memo(function OrderRow({
  index,
  item,
  onMove,
  total,
}: {
  index: number;
  item: ListOrderItem;
  onMove: (from: number, to: number) => void;
  total: number;
}): JSX.Element {
  const controls = useDragControls();
  const highlight = useHighlight(String(item.tmdbId));
  const [dragging, setDragging] = useState(false);
  const poster = item.posterPath
    ? tmdbImageUrl("poster", item.posterPath, "w92")
    : null;

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const to = orderKeyTarget(event.key, index, total);
    if (to === null) return;
    event.preventDefault();
    if (to >= 0 && to < total && to !== index) onMove(index, to);
  }

  return (
    <Reorder.Item
      as="li"
      className={cn(
        tileVariants(),
        "group relative isolate pr-1.5",
        dragging && "z-10 bg-fill-pressed",
      )}
      dragControls={controls}
      dragListener={false}
      onDragEnd={() => setDragging(false)}
      onDragStart={() => setDragging(true)}
      value={item}
      {...highlight.props}
    >
      {dragging ? null : highlight.node}
      <span
        className={cn(
          "w-7 shrink-0 text-center text-footnote font-medium text-content-tertiary tabular-nums",
          dragging && "text-content-secondary",
        )}
      >
        {index + 1}
      </span>
      <div
        className={cn(
          SURFACE_POSTER,
          "bg-fill ring-1 ring-border ring-inset",
          SURFACE_TILE_INNER,
        )}
      >
        {poster ? (
          <Image
            alt=""
            className="pointer-events-none size-full object-cover select-none"
            decoding="async"
            draggable={false}
            loading="lazy"
            src={poster}
            wrapperClassName="size-full"
          />
        ) : (
          <div className="center size-full text-content-tertiary">
            <Icon icon="solar:clapperboard-play-bold" size={14} />
          </div>
        )}
      </div>
      <div className={cn(SURFACE_TEXT, "select-none")}>
        <span className={SURFACE_TITLE}>{item.title}</span>
        {item.year ? (
          <span
            className={cn(
              SURFACE_META,
              "tabular-nums",
              dragging && "text-content-secondary",
            )}
          >
            {item.year}
          </span>
        ) : null}
      </div>
      <Button
        aria-label={`Move ${item.title}, place ${index + 1} of ${total}`}
        className={cn(
          "center size-control-md shrink-0 cursor-grab touch-none text-content-secondary outline-none hover:bg-fill-hover hover:text-content active:cursor-grabbing",
          SURFACE_TILE_INNER,
        )}
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          event.preventDefault();
          controls.start(event);
        }}
        type="button"
      >
        <Icon icon="solar:hamburger-menu-linear" size={18} />
      </Button>
    </Reorder.Item>
  );
});

function ListOrderSurface({ data }: { data: ListOrderData }): JSX.Element {
  const router = useRouter();
  const toast = useToast();
  const { closeAllSurfaces } = useDockActions();
  const [arrangement, setArrangement] = useState<ListOrderState>({
    order: [],
    saved: null,
    status: "loading",
  });
  const task = useTask({
    fallback: "Couldn't save the new order. Please try again",
    name: "ListOrderSurface save",
  });
  const saving = task.pending;
  const { order, saved, status } = arrangement;

  const setOrder = (next: ListOrderItem[]) =>
    setArrangement((current) => ({ ...current, order: next }));

  useEffect(() => {
    let live = true;
    const fail = () =>
      setArrangement((current) => ({ ...current, status: "failed" }));
    getListOrderAction(data.listId)
      .then((result) => {
        if (!live) return;
        if (!result.success) {
          fail();
          toast(result.error);
          return;
        }
        setArrangement({
          order: result.items,
          saved: result.items,
          status: "ready",
        });
      })
      .catch((error) => {
        report("ListOrderSurface read", error);
        if (live) fail();
      });
    return () => {
      live = false;
    };
  }, [data.listId, toast]);

  const changed =
    saved !== null &&
    order.some((item, index) => item.tmdbId !== saved[index]?.tmdbId);

  async function save() {
    if (!changed) return;
    const result = await task.run(() =>
      reorderListAction(
        data.listId,
        order.map((item) => item.tmdbId),
      ),
    );
    if (!result) return;
    closeAllSurfaces?.();
    router.refresh();
  }

  if (status !== "ready" || saved === null) {
    return (
      <SurfaceStage>
        {status === "failed" ? (
          <SurfacePart name="note">
            <SurfaceNote
              description="Please try again in a moment"
              icon="solar:danger-bold"
              title="Couldn't load this list"
            />
          </SurfacePart>
        ) : (
          <SurfaceLoading />
        )}
      </SurfaceStage>
    );
  }

  return (
    <SurfaceStage>
      <div className={SURFACE_STACK}>
        <SurfacePart name="item">
          <HighlightGroup>
            <Reorder.Group
              axis="y"
              className={cn(
                SURFACE_SCROLL,
                "flex max-h-scroll-lg flex-col gap-2.5",
              )}
              layoutScroll
              onReorder={setOrder}
              values={order}
            >
              {order.map((item, index) => (
                <OrderRow
                  index={index}
                  item={item}
                  key={item.tmdbId}
                  onMove={(from, to) => setOrder(moveItem(order, from, to))}
                  total={order.length}
                />
              ))}
            </Reorder.Group>
          </HighlightGroup>
        </SurfacePart>
        <SurfaceActions>
          <Button
            intent="neutral"
            disabled={!changed || saving}
            onClick={() => setOrder(saved)}
          >
            <Icon icon="solar:restart-bold" size={16} />
            Undo changes
          </Button>
          <Button
            intent="primary"
            disabled={!changed || saving}
            loading={saving}
            onClick={() => void save()}
          >
            Save order
          </Button>
        </SurfaceActions>
      </div>
    </SurfaceStage>
  );
}

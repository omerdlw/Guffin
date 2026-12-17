"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  useDockActions,
  useDockSelector,
  useSurfaceAction,
  useSurfaceId,
} from "@omerdlw/base-framework/dock";
import { cn } from "@/design/tokens/recipe";
import { BUTTON, Button } from "@/design/primitives/button";
import { Icon } from "@/design/primitives/icon";
import { DockLink } from "@/design/dock/link";

/*
 * The place the dock keeps above the card. The framework hands its header
 * action a class of its own, which this element has no use for.
 */
function HeaderHost({
  onHost,
}: {
  onHost: (node: HTMLElement | null) => void;
}) {
  return <div className="w-full min-w-0" ref={onHost} />;
}

interface HeaderSlot {
  claim: () => () => void;
  slot: HTMLElement | null;
}

const HeaderSlotContext = createContext<HeaderSlot | null>(null);

/** Whether the surface this is drawn in has a step below it in the stack. */
function useStepBelow() {
  const id = useSurfaceId();
  return useDockSelector((state) => {
    const index = state.surfaceStack.findIndex(
      (entry) => String(entry.id) === String(id),
    );
    return index > 0 ? state.surfaceStack[index]!.id : null;
  });
}

/**
 * The one row a surface keeps above its card, owned by its stage. It holds
 * the way back, first, when the surface is a step opened from another, then
 * whatever the surface puts in `<SurfaceHeader>`, all in one centred group:
 * the way back sits with the controls, never off at an edge, and the row is
 * there from step to step, so moving between steps swaps what it holds in
 * place instead of fading one row out and another in.
 */
export function SurfaceHeaderFrame({ children }: { children: ReactNode }) {
  const back = useStepBelow();
  const { closeSurface } = useDockActions();
  const [claims, setClaims] = useState(0);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const shown = back !== null || claims > 0;

  useSurfaceAction(
    useMemo(
      () => (shown ? <HeaderHost onHost={setHost} /> : undefined),
      [shown],
    ),
  );

  const claim = useCallback(() => {
    setClaims((count) => count + 1);
    return () => setClaims((count) => count - 1);
  }, []);
  const value = useMemo(() => ({ claim, slot }), [claim, slot]);

  return (
    <HeaderSlotContext value={value}>
      {children}
      {shown && host
        ? createPortal(
            <div
              className="flex w-full flex-wrap items-center justify-center gap-1.5 select-none"
              // A press up here is not the start of a swipe on the card.
              onPointerDown={(event) => event.stopPropagation()}
            >
              {back !== null ? (
                <SurfaceHeaderPane>
                  <Button
                    aria-label="Back"
                    icon
                    intent="ghost"
                    onClick={() => closeSurface(undefined, back)}
                    shape="pill"
                    size="sm"
                    title="Back"
                  >
                    <Icon
                      className="center shrink-0 rtl:rotate-180"
                      icon="solar:alt-arrow-left-linear"
                      size={16}
                    />
                  </Button>
                </SurfaceHeaderPane>
              ) : null}
              <div className="contents" ref={setSlot} />
            </div>,
            host,
          )
        : null}
    </HeaderSlotContext>
  );
}

/**
 * What a surface keeps above its card: any controls, each in a
 * `SurfaceHeaderPane`. They are drawn through a portal into the row its
 * stage keeps, so they stay part of the surface's own tree, with its state.
 *
 * The row is centred and runs edge to edge with the card below it, so a pane
 * that takes a row of its own (`wide`) lines up with the card's own edges.
 * The view switch sits in the middle; a tool that acts on the whole surface
 * flanks it, one on each side when there are two.
 */
export function SurfaceHeader({ children }: { children: ReactNode }) {
  const header = useContext(HeaderSlotContext);
  const claim = header?.claim;
  useEffect(() => claim?.(), [claim]);

  if (!header?.slot) return null;
  return createPortal(children, header.slot);
}

/** One pane of the dock's glass in a surface's header; what it holds draws no track. */
export function SurfaceHeaderPane({
  children,
  className,
  wide = false,
}: {
  children: ReactNode;
  className?: string;
  /** Takes a row of its own, as wide as the card (a search field). */
  wide?: boolean;
}) {
  return (
    <div
      className={cn(
        // The dock card's own material, shadow and all.
        "glass-sheer",
        "pointer-events-auto flex h-9 max-w-full min-w-0 items-center gap-0.5 rounded-full p-0.5",
        wide && "w-full basis-full",
        className,
      )}
      data-header-pane=""
    >
      {children}
    </div>
  );
}

const ACTION = {
  icon: BUTTON.root({ icon: true, intent: "ghost", shape: "pill", size: "sm" }),
  text: BUTTON.root({ intent: "ghost", shape: "pill", size: "sm" }),
};

/**
 * One action on the whole surface, in a pane of its own: an icon, or an icon
 * and its words when `text` is set. With `href` it is a link the dock follows.
 * The pane is its edge, so the button inside is ghost.
 */
export function SurfaceHeaderAction({
  disabled,
  href,
  icon,
  label,
  loading,
  onClick,
  onNavigated,
  text = false,
}: {
  disabled?: boolean;
  href?: string;
  icon: string;
  label: string;
  loading?: boolean;
  onClick?: () => void;
  onNavigated?: () => void;
  text?: boolean;
}) {
  const content = (
    <>
      <Icon className="center shrink-0" icon={icon} size={16} />
      {text ? <span className="truncate tabular-nums">{label}</span> : null}
    </>
  );
  return (
    <SurfaceHeaderPane>
      {href ? (
        <DockLink
          aria-label={text ? undefined : label}
          className={cn(text ? ACTION.text : ACTION.icon)}
          disabled={disabled}
          href={href}
          onNavigated={onNavigated}
          title={text ? undefined : label}
        >
          {content}
        </DockLink>
      ) : (
        <Button
          aria-label={text ? undefined : label}
          disabled={disabled}
          icon={!text}
          intent="ghost"
          loading={loading}
          onClick={onClick}
          shape="pill"
          size="sm"
          title={text ? undefined : label}
        >
          {content}
        </Button>
      )}
    </SurfaceHeaderPane>
  );
}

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

function useStepBelow() {
  const id = useSurfaceId();
  return useDockSelector((state) => {
    const index = state.surfaceStack.findIndex(
      (entry) => String(entry.id) === String(id),
    );
    return index > 0 ? state.surfaceStack[index]!.id : null;
  });
}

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

export function SurfaceHeader({ children }: { children: ReactNode }) {
  const header = useContext(HeaderSlotContext);
  const claim = header?.claim;
  useEffect(() => claim?.(), [claim]);

  if (!header?.slot) return null;
  return createPortal(children, header.slot);
}

export function SurfaceHeaderPane({
  children,
  className,
  wide = false,
}: {
  children: ReactNode;
  className?: string;
  wide?: boolean;
}) {
  return (
    <div
      className={cn(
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

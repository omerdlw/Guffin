"use client";

import { useState } from "react";
import {
  deletePasskey,
  type Passkey,
  registerPasskey,
  renamePasskey,
} from "@/social/account/auth/api";
import { Mark, PanelNotice, useSecurityTask } from "./panel";
import { Button } from "@/design/primitives/button";
import { HighlightGroup, useHighlight } from "@/design/primitives/highlight";
import { Icon } from "@/design/primitives/icon";
import { Input } from "@/design/primitives/input";
import {
  SURFACE_STACK,
  SURFACE_TEXT,
  SURFACE_TILE_INNER,
  SURFACE_TITLE,
  SurfaceLoading,
  tileVariants,
} from "@/design/dock/surface";
import { cn } from "@/design/tokens";

function PasskeyRow({
  disabled,
  id,
  name,
  onEdit,
  onRemove,
}: {
  disabled: boolean;
  id: string;
  name: string;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const highlight = useHighlight(id);
  return (
    <div
      className={cn(tileVariants(), "relative isolate")}
      {...highlight.props}
    >
      {highlight.node}
      <Mark icon="solar:key-bold" />
      <span className={SURFACE_TEXT}>
        <span className={SURFACE_TITLE}>{name}</span>
      </span>
      <span className="flex shrink-0 items-center">
        <Button
          aria-label={`Rename ${name}`}
          className={SURFACE_TILE_INNER}
          icon
          intent="ghost"
          size="md"
          disabled={disabled}
          onClick={onEdit}
        >
          <Icon icon="solar:pen-bold" size={16} />
        </Button>
        <Button
          aria-label={`Remove ${name}`}
          className={SURFACE_TILE_INNER}
          icon
          intent="ghost"
          size="md"
          disabled={disabled}
          onClick={onRemove}
        >
          <Icon icon="solar:trash-bin-trash-bold" size={16} />
        </Button>
      </span>
    </div>
  );
}

export function PasskeysPanel({
  loading,
  passkeys,
  reload,
}: {
  loading: boolean;
  passkeys: Passkey[];
  reload: () => Promise<void>;
}) {
  const task = useSecurityTask(reload);
  const pending = task.pending;
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(
    null,
  );

  if (loading && passkeys.length === 0) return <SurfaceLoading />;

  return (
    <HighlightGroup className={SURFACE_STACK}>
      {passkeys.length === 0 ? (
        <PanelNotice icon="solar:key-bold" text="No passkeys registered" />
      ) : (
        passkeys.map((passkey) => {
          const name = passkey.name || "Passkey";
          if (editing?.id === passkey.id) {
            return (
              <div className={SURFACE_STACK} key={passkey.id}>
                <Input
                  aria-label="Passkey name"
                  onChange={(event) =>
                    setEditing({ id: passkey.id, name: event.target.value })
                  }
                  placeholder="Passkey name"
                  value={editing.name}
                />
                <div className="flex w-full gap-2.5">
                  <Button
                    intent="neutral"
                    width="fill"
                    disabled={pending}
                    onClick={() => setEditing(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    intent="primary"
                    width="fill"
                    disabled={pending || !editing.name.trim()}
                    loading={pending}
                    onClick={() =>
                      task.run(
                        async () => {
                          await renamePasskey(passkey.id, editing.name.trim());
                          setEditing(null);
                        },
                        {
                          fallback:
                            "Couldn't rename this passkey. Please try again",
                          success: "Passkey renamed",
                        },
                      )
                    }
                  >
                    Save
                  </Button>
                </div>
              </div>
            );
          }
          return (
            <PasskeyRow
              disabled={pending}
              key={passkey.id}
              name={name}
              onEdit={() => setEditing({ id: passkey.id, name })}
              onRemove={() =>
                task.run(() => deletePasskey(passkey.id), {
                  fallback: "Couldn't remove this passkey. Please try again",
                  success: "Passkey removed",
                })
              }
              id={passkey.id}
            />
          );
        })
      )}
      <Button
        intent="primary"
        width="full"
        disabled={pending || editing !== null}
        loading={pending && editing === null}
        onClick={() =>
          task.run(() => registerPasskey(), {
            fallback: "Couldn't add a passkey. Please try again",
            success: "Passkey added",
          })
        }
      >
        <Icon icon="solar:add-bold" size={16} />
        Add passkey
      </Button>
    </HighlightGroup>
  );
}

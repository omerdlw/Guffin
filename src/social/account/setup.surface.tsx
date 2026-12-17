"use client";

import { type ChangeEvent, useActionState, useState } from "react";
import { useToast } from "@omerdlw/base-framework/notification";
import { useAuth } from "@/social/account/auth/provider";
import { accountHref, SITE } from "@/lib/site";
import { updateAccountAction } from "./actions";
import { getUsernameError, normalizeUsername } from "./model";
import { Button } from "@/design/primitives/button";
import { defineSurface } from "@/design/dock/define";
import { Icon, LOGO } from "@/design/primitives/icon";
import { Input } from "@/design/primitives/input";
import {
  SURFACE_ROW,
  SURFACE_ROW_LABEL,
  SURFACE_ROWS,
  SurfacePart,
  SurfaceStage,
} from "@/design/dock/surface";

const SETUP_SURFACE_WIDTH = 400;

const SETUP_STACK = "flex w-full flex-col gap-4";

const SETUP_FIELD =
  "h-control-sm flex-1 bg-transparent pr-2 text-right text-body text-content";

function AccountSetupSurface({
  close,
}: {
  close?: (result?: { success?: boolean }) => void;
}) {
  const auth = useAuth();
  const toast = useToast();
  const [fields, setFields] = useState(() => ({
    displayName: (auth.user?.name ?? "").trim(),
    username: "",
  }));

  const [, submit, pending] = useActionState<null, FormData>(async () => {
    const username = normalizeUsername(fields.username);
    const problem = getUsernameError(username);
    if (problem) {
      toast(problem);
      return null;
    }
    const update = await updateAccountAction({
      displayName: fields.displayName.trim() || username,
      username,
    });
    if (!update.success) {
      toast(
        update.error ||
          "Couldn't finish setting up your account. Please try again",
      );
      return null;
    }
    close?.({ success: true });
    window.location.replace(accountHref(update.account.username || username));
    return null;
  }, null);

  const bindField =
    (name: keyof typeof fields) => (event: ChangeEvent<HTMLInputElement>) =>
      setFields((current) => ({ ...current, [name]: event.target.value }));

  const handle = fields.username.trim();

  return (
    <SurfaceStage>
      <form action={submit}>
        <div className={SETUP_STACK}>
          <SurfacePart
            className="flex w-full flex-col items-center gap-3 py-4 text-center"
            name="item"
          >
            <Icon className="text-content" size={48} svg={LOGO} />
            <span className="text-title text-content">
              {`Welcome to ${SITE.name}`}
            </span>
          </SurfacePart>

          <SurfacePart className={SURFACE_ROWS} name="item">
            <label className={SURFACE_ROW}>
              <span className={SURFACE_ROW_LABEL}>
                <Icon
                  className={handle ? "text-content" : "text-content-tertiary"}
                  icon="solar:user-id-linear"
                  size={18}
                />
                Username
              </span>
              <Input
                appearance="bare"
                aria-label="Username"
                autoCapitalize="none"
                autoComplete="username"
                className={SETUP_FIELD}
                disabled={pending}
                name="username"
                onChange={bindField("username")}
                placeholder="Required"
                required
                spellCheck={false}
                value={fields.username}
              />
            </label>
            <label className={SURFACE_ROW}>
              <span className={SURFACE_ROW_LABEL}>
                <Icon
                  className="text-content-tertiary"
                  icon="solar:pen-linear"
                  size={18}
                />
                Name
              </span>
              <Input
                appearance="bare"
                aria-label="Display name"
                autoComplete="name"
                className={SETUP_FIELD}
                disabled={pending}
                name="displayName"
                onChange={bindField("displayName")}
                placeholder="Optional"
                value={fields.displayName}
              />
            </label>
          </SurfacePart>

          <SurfacePart className="flex w-full" name="item">
            <Button
              disabled={pending || !handle}
              intent="primary"
              loading={pending}
              type="submit"
              width="full"
            >
              Sign up
            </Button>
          </SurfacePart>
        </div>
      </form>
    </SurfaceStage>
  );
}

export const accountSetupSurface = defineSurface({
  component: AccountSetupSurface,
  description: "One step left",
  icon: <Icon size={20} svg={LOGO} />,
  title: "Set up account",
  width: SETUP_SURFACE_WIDTH,
});

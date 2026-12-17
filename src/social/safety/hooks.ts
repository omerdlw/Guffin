"use client";

import { useDockActions } from "@omerdlw/base-framework/dock";
import { useAuth } from "@/social/account/auth/provider";
import type { PublicAccount } from "@/social/account/model";
import { safetySurface } from "@/social/surfaces";
import { useDockCommands } from "@/design/dock/control";

const SAFETY_ORDER = 20;

export function useSafetyCommand({
  account,
  enabled,
}: {
  account: PublicAccount;
  enabled: boolean;
}): void {
  const { isAuthenticated } = useAuth();
  const { openSurface } = useDockActions();
  const { displayName, id, username } = account;

  useDockCommands([
    {
      icon: "solar:shield-user-bold",
      key: "social.safety",
      onClick: () =>
        void safetySurface.open(openSurface, {
          target: { displayName, id, username },
        }),
      order: SAFETY_ORDER,
      tooltip: "Mute, block or report",
      visible: enabled && isAuthenticated,
    },
  ]);
}

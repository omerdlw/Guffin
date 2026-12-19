"use client";

import { type JSX, useState } from "react";
import { useLoad } from "@omerdlw/base-framework/hooks";
import { useTask } from "@omerdlw/base-framework/notification";
import {
  getAlertSettingsAction,
  setAlertSettingAction,
} from "@/social/account/actions";
import {
  ALERT_SETTINGS,
  type AlertSetting,
  type AlertSettings,
} from "@/social/account/model";
import type { ActionResult } from "@/lib/result";
import { Mark } from "./panel";
import {
  SURFACE_META,
  SURFACE_STACK,
  SURFACE_TEXT,
  SURFACE_TITLE,
  SurfaceLoading,
  SurfaceNote,
  tileVariants,
} from "@/design/dock/surface";
import { Switch } from "@/design/primitives/switch";
import { cn } from "@/design/tokens";

const ORDER: readonly AlertSetting[] = [
  "releaseAlerts",
  "episodeAlerts",
  "weeklyDigest",
];

export function NotificationsPanel(): JSX.Element {
  const loaded = useLoad("alerts", () => getAlertSettingsAction(), {
    fallback: "Couldn't load your notification settings",
    name: "Alert settings",
  });
  const [changed, setChanged] = useState<Partial<AlertSettings>>({});
  const task = useTask({
    fallback: "Couldn't save that setting. Please try again",
    name: "Alert setting change",
  });

  if (loaded.status === "loading") return <SurfaceLoading />;
  if (loaded.status === "error")
    return (
      <SurfaceNote
        description={loaded.error}
        icon="solar:danger-bold"
        title="Couldn't load these settings"
      />
    );

  const settings = { ...loaded.data.settings, ...changed };

  const toggle = async (setting: AlertSetting, on: boolean) => {
    setChanged((current) => ({ ...current, [setting]: on }));
    const result = await task.run<ActionResult>(
      () => setAlertSettingAction(setting, on),
      { key: setting },
    );
    if (!result) setChanged((current) => ({ ...current, [setting]: !on }));
  };

  return (
    <div className={cn(SURFACE_STACK, "gap-2")}>
      {ORDER.map((setting) => {
        const { description, icon, title } = ALERT_SETTINGS[setting];
        return (
          <label className={tileVariants()} key={setting}>
            <Mark icon={icon} tone={settings[setting] ? "lit" : "plain"} />
            <span className={SURFACE_TEXT}>
              <span className={SURFACE_TITLE}>{title}</span>
              <span className={SURFACE_META}>{description}</span>
            </span>
            <Switch
              aria-label={title}
              checked={settings[setting]}
              disabled={task.busy(setting)}
              onCheckedChange={(on) => void toggle(setting, on)}
            />
          </label>
        );
      })}
    </div>
  );
}

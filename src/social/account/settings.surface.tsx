"use client";

import { useDockActions } from "@omerdlw/base-framework/dock";
import { cn, TONE } from "@/design/tokens";
import { MediaForm, AccountForm } from "./settings/identity";
import { NotificationsPanel } from "./settings/notifications";
import { Mark, useSecurity } from "./settings/panel";
import { PasskeysPanel } from "./settings/passkeys";
import { ProvidersPanel } from "./settings/providers";
import { DeletePanel, EmailForm } from "./settings/security";
import { SessionsPanel } from "./settings/sessions";
import { LetterboxdPanel } from "@/social/letterboxd/panel";
import { SafetyPeoplePanel } from "@/social/safety/people";
import { Button } from "@/design/primitives/button";
import { defineSurface } from "@/design/dock/define";
import {
  GROUP_HIGHLIGHT,
  groupRowVariants,
  SURFACE_GROUP,
  SURFACE_META,
  SURFACE_STACK,
  SURFACE_TEXT,
  SURFACE_TITLE,
  SurfacePart,
  SurfaceStage,
} from "@/design/dock/surface";
import { HighlightGroup, useHighlight } from "@/design/primitives/highlight";
import { Icon } from "@/design/primitives/icon";

type SettingsSection = keyof typeof SETTINGS_SECTIONS;

type SettingsKey = SettingsSection | "overview";

const SETTINGS_SECTIONS = {
  "avatar-background": {
    description: "Photo and page background",
    icon: "solar:gallery-bold",
    title: "Avatar & Background",
  },
  account: {
    description: "Name, username, bio and privacy",
    icon: "solar:user-circle-bold",
    title: "Account info",
  },
  email: {
    description: "The address you sign in with",
    icon: "solar:letter-bold",
    title: "Email sign-in",
  },
  providers: {
    description: "Google or GitHub, on the same email",
    icon: "solar:link-bold",
    title: "Connected providers",
  },
  sessions: {
    description: "Devices signed in to your account",
    icon: "solar:devices-bold",
    title: "Active sessions",
  },
  passkeys: {
    description: "Sign in with your device",
    icon: "solar:key-bold",
    title: "Passkeys",
  },
  blocked: {
    description: "Accounts you've blocked or muted",
    icon: "solar:forbidden-circle-bold",
    title: "Blocked & muted",
  },
  letterboxd: {
    description: "Bring your films in, or take them with you",
    icon: "solar:clapperboard-play-bold",
    title: "Letterboxd",
  },
  notifications: {
    description: "Release days, new episodes and the weekly email",
    icon: "solar:bell-bold",
    title: "Notifications",
  },
  delete: {
    description: "Remove your account for good",
    icon: "solar:trash-bin-trash-bold",
    title: "Delete account",
  },
} as const;

const SETTINGS_OVERVIEW = {
  icon: "solar:settings-bold",
  title: "Account settings",
};

const OVERVIEW_GROUPS: readonly {
  label: string;
  sections: readonly SettingsSection[];
}[] = [
  { label: "Profile", sections: ["account", "avatar-background"] },
  {
    label: "Sign-in",
    sections: ["email", "providers", "passkeys", "sessions"],
  },
  { label: "Privacy", sections: ["blocked"] },
  { label: "Your films", sections: ["letterboxd"] },
  { label: "Alerts", sections: ["notifications"] },
  { label: "Danger zone", sections: ["delete"] },
];

const SECURITY_SECTIONS: readonly SettingsKey[] = [
  "passkeys",
  "providers",
  "sessions",
];

function OverviewRow({
  onOpen,
  section,
}: {
  onOpen: (section: SettingsSection) => void;
  section: SettingsSection;
}) {
  const { description, icon, title } = SETTINGS_SECTIONS[section];
  const highlight = useHighlight(section, GROUP_HIGHLIGHT);
  const danger = section === "delete";
  return (
    <Button
      className={groupRowVariants({
        action: true,
        className: cn("h-auto justify-start pr-4", danger && "text-danger"),
      })}
      onClick={() => onOpen(section)}
      {...highlight.props}
    >
      {highlight.node}
      <Mark icon={icon} tone={danger ? "danger" : "plain"} />
      <span className={SURFACE_TEXT}>
        <span className={cn(SURFACE_TITLE, danger && "text-danger")}>
          {title}
        </span>
        <span className={cn(SURFACE_META, "font-medium")}>{description}</span>
      </span>
      <Icon
        className="center shrink-0 text-content-tertiary group-hover:translate-x-0.5 group-hover:text-content"
        icon="solar:alt-arrow-right-linear"
        size={16}
      />
    </Button>
  );
}

function Overview() {
  const { openSurface } = useDockActions();
  const open = (section: SettingsSection) =>
    void accountSettingsSurface.open(openSurface, { section });
  return (
    <div className={cn(SURFACE_STACK, "gap-4")}>
      {OVERVIEW_GROUPS.map((group, index) => (
        <SurfacePart
          className="flex flex-col gap-2"
          index={index}
          key={group.label}
          name="item"
        >
          <p className={cn(TONE.label, "px-3 text-content-tertiary")}>
            {group.label}
          </p>
          <HighlightGroup className={SURFACE_GROUP}>
            {group.sections.map((section) => (
              <OverviewRow key={section} onOpen={open} section={section} />
            ))}
          </HighlightGroup>
        </SurfacePart>
      ))}
    </div>
  );
}

function AccountSettingsSurface({
  close,
  section,
}: {
  close?: () => void;
  section: SettingsKey;
}) {
  const security = useSecurity(SECURITY_SECTIONS.includes(section));
  const done = () => close?.();

  return (
    <SurfaceStage>
      <Panel done={done} section={section} security={security} />
    </SurfaceStage>
  );
}

function Panel({
  done,
  section,
  security,
}: {
  done: () => void;
  section: SettingsKey;
  security: ReturnType<typeof useSecurity>;
}) {
  switch (section) {
    case "overview":
      return <Overview />;
    case "account":
      return <AccountForm onSaved={done} />;
    case "avatar-background":
      return <MediaForm onSaved={done} />;
    case "email":
      return <EmailForm />;
    case "providers":
      return (
        <ProvidersPanel
          identities={security.identities}
          reload={security.reload}
        />
      );
    case "sessions":
      return (
        <SessionsPanel
          loading={security.loading}
          reload={security.reload}
          sessions={security.sessions}
        />
      );
    case "passkeys":
      return (
        <PasskeysPanel
          loading={security.loading}
          passkeys={security.passkeys}
          reload={security.reload}
        />
      );
    case "blocked":
      return <SafetyPeoplePanel />;
    case "letterboxd":
      return <LetterboxdPanel />;
    case "notifications":
      return <NotificationsPanel />;
    case "delete":
      return <DeletePanel />;
  }
}

function sectionMeta(section: SettingsKey) {
  return section === "overview"
    ? SETTINGS_OVERVIEW
    : SETTINGS_SECTIONS[section];
}

export const accountSettingsSurface = defineSurface<{ section: SettingsKey }>({
  component: AccountSettingsSurface,
  icon: ({ section }) => sectionMeta(section).icon,
  title: ({ section }) => sectionMeta(section).title,
});

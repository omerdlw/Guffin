"use client";

import type { CSSProperties, JSX } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LetterboxdPanel } from "@/social/letterboxd/panel";
import { SafetyPeoplePanel } from "@/social/safety/people";
import { GROUP_HIGHLIGHT, SurfaceScope } from "@/design/dock/surface";
import { HighlightGroup, useHighlight } from "@/design/primitives/highlight";
import { Button } from "@/design/primitives/button";
import { Icon } from "@/design/primitives/icon";
import { cn, TONE } from "@/design/tokens";
import { accountHref } from "@/lib/site";
import { AccountForm, MediaForm } from "./settings/identity";
import { NotificationsPanel } from "./settings/notifications";
import { useSecurity } from "./settings/panel";
import { PasskeysPanel } from "./settings/passkeys";
import { ProvidersPanel } from "./settings/providers";
import { DeletePanel, EmailForm } from "./settings/security";
import { SessionsPanel } from "./settings/sessions";

const RADIUS_SCOPE = {
  "--radius-card": "var(--radius-thumb)",
  "--radius-inset": "var(--radius-thumb)",
  "--radius-panel": "var(--radius-thumb)",
  "--radius-tile": "var(--radius-thumb)",
} as CSSProperties;

const noop = (): void => undefined;

const SECTIONS = [
  {
    description: "Name, bio, location, links and privacy",
    group: "Profile",
    icon: "solar:user-circle-bold",
    key: "account",
    title: "Account info",
  },
  {
    description: "Photo and cover",
    group: "Profile",
    icon: "solar:gallery-bold",
    key: "avatar-background",
    title: "Avatar & cover",
  },
  {
    description: "The address you sign in with",
    group: "Sign-in",
    icon: "solar:letter-bold",
    key: "email",
    title: "Email",
  },
  {
    description: "Google or GitHub, on the same email",
    group: "Sign-in",
    icon: "solar:link-bold",
    key: "providers",
    title: "Providers",
  },
  {
    description: "Sign in with your device",
    group: "Sign-in",
    icon: "solar:key-bold",
    key: "passkeys",
    title: "Passkeys",
  },
  {
    description: "Devices signed in to your account",
    group: "Sign-in",
    icon: "solar:devices-bold",
    key: "sessions",
    title: "Sessions",
  },
  {
    description: "Accounts you've blocked or muted",
    group: "Privacy",
    icon: "solar:forbidden-circle-bold",
    key: "blocked",
    title: "Blocked & muted",
  },
  {
    description: "Bring your films in, or take them with you",
    group: "Your films",
    icon: "solar:clapperboard-play-bold",
    key: "letterboxd",
    title: "Letterboxd",
  },
  {
    description: "Release days, new episodes and the weekly email",
    group: "Alerts",
    icon: "solar:bell-bold",
    key: "notifications",
    title: "Notifications",
  },
  {
    description: "Remove your account for good",
    group: "Danger zone",
    icon: "solar:trash-bin-trash-bold",
    key: "delete",
    title: "Delete account",
  },
] as const;

type SectionKey = (typeof SECTIONS)[number]["key"];

const GROUPS = [...new Set(SECTIONS.map((section) => section.group))];

function readSection(value: string | null): SectionKey {
  return SECTIONS.find((section) => section.key === value)?.key ?? "account";
}

function NavItem({
  active,
  danger,
  icon,
  id,
  onSelect,
  title,
}: {
  active: boolean;
  danger: boolean;
  icon: string;
  id: string;
  onSelect: () => void;
  title: string;
}): JSX.Element {
  const highlight = useHighlight(id, GROUP_HIGHLIGHT);
  return (
    <Button
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative isolate shrink-0 justify-start gap-2.5 px-3 whitespace-nowrap",
        active
          ? "bg-fill text-content"
          : "text-content-tertiary hover:text-content",
        danger && "text-danger hover:text-danger",
      )}
      intent="ghost"
      onClick={onSelect}
      shape="thumb"
      {...highlight.props}
    >
      {highlight.node}
      <Icon icon={icon} size={16} />
      {title}
    </Button>
  );
}

function Panel({ section }: { section: SectionKey }): JSX.Element {
  const security = useSecurity(
    section === "providers" || section === "passkeys" || section === "sessions",
  );
  switch (section) {
    case "account":
      return (
        <AccountForm
          onSaved={noop}
          profileHref={(saved) => `${accountHref(saved)}/edit`}
        />
      );
    case "avatar-background":
      return <MediaForm onSaved={noop} />;
    case "email":
      return <EmailForm />;
    case "providers":
      return (
        <ProvidersPanel
          identities={security.identities}
          reload={security.reload}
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
    case "sessions":
      return (
        <SessionsPanel
          loading={security.loading}
          reload={security.reload}
          sessions={security.sessions}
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

export function AccountEdit(): JSX.Element {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const current = readSection(params.get("section"));

  const select = (key: SectionKey) =>
    router.replace(
      key === "account" ? pathname : `${pathname}?section=${key}`,
      {
        scroll: false,
      },
    );

  return (
    <SurfaceScope>
      <div
        className="grid w-full items-start gap-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10 [&_button.rounded-full:not([role=switch])]:rounded-thumb"
        style={RADIUS_SCOPE}
      >
        <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24">
          <HighlightGroup
            as="nav"
            className="flex flex-row gap-4 overflow-x-auto scrollbar-none lg:flex-col lg:overflow-visible"
          >
            {GROUPS.map((group) => (
              <div
                className="flex shrink-0 flex-row gap-1 lg:flex-col"
                key={group}
              >
                <p
                  className={cn(
                    TONE.label,
                    "hidden px-3 pb-1 text-content-quaternary lg:block",
                  )}
                >
                  {group}
                </p>
                {SECTIONS.filter((section) => section.group === group).map(
                  (section) => (
                    <NavItem
                      active={section.key === current}
                      danger={section.key === "delete"}
                      icon={section.icon}
                      id={section.key}
                      key={section.key}
                      onSelect={() => select(section.key)}
                      title={section.title}
                    />
                  ),
                )}
              </div>
            ))}
          </HighlightGroup>
        </aside>
        <section className="flex min-w-0 flex-col gap-6" key={current}>
          <Panel section={current} />
        </section>
      </div>
    </SurfaceScope>
  );
}

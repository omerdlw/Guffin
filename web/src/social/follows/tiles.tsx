import type { ReactNode, SyntheticEvent } from "react";
import { trimToNull } from "@omerdlw/base-framework/utils";
import { AVATAR_INK, AVATAR_PLATE } from "@/design/tokens";
import { Icon } from "@/design/primitives/icon";
import { Image } from "@/design/primitives/image";

interface AvatarSource {
  avatarUrl?: string | null;
  displayName?: string | null;
  username?: string | null;
}

function getInitial(value: unknown): string {
  const [first = ""] = Array.from(trimToNull(value) ?? "");
  return /^[\p{L}\p{N}]$/u.test(first) ? first.toUpperCase() : "A";
}

function getUserAvatarFallbackUrl(user: AvatarSource = {}): string {
  const initial = getInitial(user.displayName || user.username);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="100%" height="100%"><rect width="200" height="200" fill="${AVATAR_PLATE}"/><text x="50%" y="52%" text-anchor="middle" dominant-baseline="middle" fill="${AVATAR_INK}" font-family="ui-sans-serif, system-ui, sans-serif" font-size="82" font-weight="600">${initial}</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function getUserAvatarUrl(user: AvatarSource = {}): string {
  return trimToNull(user.avatarUrl) ?? getUserAvatarFallbackUrl(user);
}

function applyAvatarFallback(
  event: SyntheticEvent<HTMLImageElement>,
  fallbackUrl: string,
): void {
  const image = event.currentTarget;
  if (image.dataset.avatarFallbackApplied === "true") return;
  image.dataset.avatarFallbackApplied = "true";
  image.src = fallbackUrl;
}

export function AvatarTile({ children }: { children: ReactNode }) {
  return (
    <div className="relative size-10 shrink-0 overflow-hidden rounded-full bg-fill">
      {children}
    </div>
  );
}

export function AccountAvatarImage({
  account,
  alt,
}: {
  account: AvatarSource;
  alt: string;
}) {
  return (
    <Image
      alt={alt}
      className="size-full rounded-[inherit] object-cover"
      onError={(event) =>
        applyAvatarFallback(event, getUserAvatarFallbackUrl(account))
      }
      src={getUserAvatarUrl(account)}
      wrapperClassName="size-full rounded-[inherit]"
    />
  );
}

export function StatusTile({
  description,
  icon,
  title,
}: {
  description: string;
  icon: string;
  title: string;
}) {
  return (
    <div className="flex min-h-44 w-full flex-col items-center justify-center gap-3 px-6 py-8 text-center">
      <div className="center size-12 rounded-full bg-fill text-content-tertiary ring-1 ring-border ring-inset">
        <Icon icon={icon} size={22} />
      </div>
      <div className="flex flex-col gap-0.5">
        <p className="text-body font-semibold text-content">{title}</p>
        <p className="text-footnote text-content-tertiary text-balance">
          {description}
        </p>
      </div>
    </div>
  );
}

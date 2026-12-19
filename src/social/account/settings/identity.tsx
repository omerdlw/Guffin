"use client";

import { type ReactNode, useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@omerdlw/base-framework/notification";
import { accountHref } from "@/lib/site";
import { updateAccountAction } from "../actions";
import {
  LINK_LENGTH_MAX,
  LINKS_MAX,
  LOCATION_LENGTH_MAX,
  normalizeLink,
  profileLink,
} from "../links";
import { MEDIA_ACCEPT, type MediaKind } from "../media";
import { getUsernameError, normalizeUsername } from "../model";
import { useAccount } from "../provider";
import { Mark } from "./panel";
import { prepareImage, uploadImage } from "./upload";
import { Button } from "@/design/primitives/button";
import { Icon } from "@/design/primitives/icon";
import { Image } from "@/design/primitives/image";
import { Input, Textarea } from "@/design/primitives/input";
import {
  SURFACE_META,
  SURFACE_STACK,
  SURFACE_TEXT,
  SURFACE_TILE_END,
  SURFACE_TITLE,
  tileVariants,
} from "@/design/dock/surface";
import { Switch } from "@/design/primitives/switch";
import { Field } from "@/design/primitives/field";
import { cn } from "@/design/tokens";

export function AccountForm({
  onSaved,
  profileHref = accountHref,
}: {
  onSaved: () => void;
  profileHref?: (username: string) => string;
}) {
  const { account: current, refresh } = useAccount();
  const router = useRouter();
  const toast = useToast();

  const [fields, setFields] = useState({
    bio: current?.bio ?? "",
    displayName: current?.displayName ?? "",
    isPrivate: Boolean(current?.isPrivate),
    links: current?.links ?? [],
    location: current?.location ?? "",
    username: current?.username ?? "",
  });
  const { bio, displayName, isPrivate, links, location, username } = fields;
  const setField =
    <K extends keyof typeof fields>(name: K) =>
    (value: (typeof fields)[K]) =>
      setFields((current) => ({ ...current, [name]: value }));

  const [, submit, pending] = useActionState<null, FormData>(async () => {
    const name = displayName.trim();
    const handle = normalizeUsername(username);
    if (!name) {
      toast("Add your name");
      return null;
    }
    const problem = getUsernameError(handle);
    if (problem) {
      toast(problem);
      return null;
    }

    const broken = links.find((link) => link.trim() && !normalizeLink(link));
    if (broken) {
      toast(`"${broken.trim()}" isn't a valid link`);
      return null;
    }

    const previous = current?.username;
    const update = await updateAccountAction({
      bio: bio.trim(),
      displayName: name,
      isPrivate,
      links: links.filter((link) => link.trim()),
      location: location.trim(),
      username: handle,
    });
    if (!update.success) {
      toast(update.error || "Couldn't save your profile. Please try again");
      return null;
    }
    await refresh();
    toast("Profile updated");
    router.refresh();
    const saved = update.account.username || handle;
    if (saved !== previous) router.replace(profileHref(saved));
    onSaved();
    return null;
  }, null);

  return (
    <form action={submit} className={SURFACE_STACK}>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <Field label="Display name">
          <Input
            disabled={pending}
            maxLength={80}
            name="displayName"
            onChange={(event) => setField("displayName")(event.target.value)}
            placeholder="Display Name"
            required
            value={displayName}
          />
        </Field>
        <Field hint="3 to 30 letters, numbers, _ or -" label="Username">
          <Input
            disabled={pending}
            maxLength={30}
            name="username"
            onChange={(event) => setField("username")(event.target.value)}
            pattern="[a-zA-Z0-9_\-]{3,30}"
            placeholder="Username"
            required
            spellCheck={false}
            value={username}
          />
        </Field>
      </div>
      <Field label="Bio">
        <Textarea
          minHeight={144}
          disabled={pending}
          maxLength={500}
          name="bio"
          onChange={(event) => setField("bio")(event.target.value)}
          placeholder="Bio"
          rows={4}
          value={bio}
        />
      </Field>
      <Field label="Location">
        <Input
          disabled={pending}
          icon="solar:map-point-bold"
          maxLength={LOCATION_LENGTH_MAX}
          name="location"
          onChange={(event) => setField("location")(event.target.value)}
          placeholder="City, country"
          value={location}
        />
      </Field>
      <LinksField
        disabled={pending}
        links={links}
        onChange={setField("links")}
      />
      <label
        className={cn(
          tileVariants(),
          tileVariants({ interactive: true }),
          SURFACE_TILE_END,
          "group cursor-pointer select-none",
        )}
      >
        <Mark icon={isPrivate ? "solar:lock-bold" : "solar:eye-bold"} />
        <span className={SURFACE_TEXT}>
          <span className={SURFACE_TITLE}>
            {isPrivate ? "Private profile" : "Public profile"}
          </span>
          <span className={SURFACE_META}>
            {isPrivate
              ? "Only people you approve can see your activity"
              : "Anyone can see your activity"}
          </span>
        </span>
        <Switch
          aria-label="Private profile"
          checked={isPrivate}
          disabled={pending}
          onCheckedChange={setField("isPrivate")}
        />
      </label>
      <Button
        intent="primary"
        width="full"
        disabled={pending}
        loading={pending}
        type="submit"
      >
        Save changes
      </Button>
    </form>
  );
}

function LinksField({
  disabled,
  links,
  onChange,
}: {
  disabled: boolean;
  links: string[];
  onChange: (links: string[]) => void;
}) {
  const rows = links.length < LINKS_MAX ? [...links, ""] : links;
  const change = (at: number, value: string) =>
    onChange(
      at === links.length
        ? [...links, value]
        : links.map((link, index) => (index === at ? value : link)),
    );
  const remove = (at: number) =>
    onChange(links.filter((_, index) => index !== at));

  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend className="mb-1.5 px-1 text-footnote font-medium text-content-secondary">
        Links
      </legend>
      {rows.map((link, index) => (
        <Input
          aria-label={`Link ${index + 1}`}
          autoCapitalize="none"
          disabled={disabled}
          end={
            index < links.length ? (
              <Button
                aria-label={`Remove link ${index + 1}`}
                className="rounded-tile text-content-tertiary"
                disabled={disabled}
                icon
                intent="ghost"
                onClick={() => remove(index)}
                size="sm"
              >
                <Icon icon="solar:close-bold" size={14} />
              </Button>
            ) : undefined
          }
          icon={profileLink(link)?.icon ?? "solar:link-bold"}
          inputMode="url"
          key={index}
          maxLength={LINK_LENGTH_MAX}
          onChange={(event) => change(index, event.target.value)}
          placeholder={
            index === 0 ? "instagram.com/you or your website" : "Add another"
          }
          spellCheck={false}
          value={link}
        />
      ))}
      <p className="px-1 text-footnote text-content-tertiary">
        Up to {LINKS_MAX}. Instagram, X, Letterboxd and others get their own
        icon
      </p>
    </fieldset>
  );
}

function Preview({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex h-32 w-full items-center justify-center overflow-hidden rounded-card bg-fill ring-1 ring-inset ring-border">
      {children}
    </div>
  );
}

function UrlInput({
  disabled,
  kind,
  onChange,
  placeholder,
  value,
}: {
  disabled: boolean;
  kind: MediaKind;
  onChange: (value: string) => void;
  placeholder: string;
  value: string;
}) {
  return (
    <Input
      disabled={disabled}
      end={
        <>
          {value ? (
            <Button
              aria-label="Clear input"
              className="rounded-tile text-content-tertiary"
              icon
              intent="ghost"
              size="sm"
              disabled={disabled}
              onClick={() => onChange("")}
            >
              <Icon icon="solar:close-bold" size={14} />
            </Button>
          ) : null}
          <UploadButton disabled={disabled} kind={kind} onUploaded={onChange} />
        </>
      }
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      type="url"
      value={value}
    />
  );
}

const UPLOAD_LABEL: Record<MediaKind, string> = {
  avatar: "Upload an avatar",
  background: "Upload a cover",
};

function UploadButton({
  disabled,
  kind,
  onUploaded,
}: {
  disabled: boolean;
  kind: MediaKind;
  onUploaded: (url: string) => void;
}) {
  const toast = useToast();
  const picker = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const send = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const result = await uploadImage(kind, await prepareImage(file, kind));
      if ("error" in result) toast(result.error);
      else onUploaded(result.url);
    } catch {
      toast("Couldn't read that image. Try another one");
    } finally {
      setBusy(false);
      if (picker.current) picker.current.value = "";
    }
  };

  return (
    <>
      <input
        accept={MEDIA_ACCEPT}
        aria-hidden
        className="hidden"
        onChange={(event) => void send(event.target.files?.[0])}
        ref={picker}
        tabIndex={-1}
        type="file"
      />
      <Button
        aria-label={UPLOAD_LABEL[kind]}
        className="rounded-tile text-content-tertiary"
        icon
        intent="ghost"
        size="sm"
        disabled={disabled || busy}
        loading={busy}
        onClick={() => picker.current?.click()}
      >
        <Icon icon="solar:gallery-edit-bold" size={14} />
      </Button>
    </>
  );
}

export function MediaForm({ onSaved }: { onSaved: () => void }) {
  const { account: current, refresh } = useAccount();
  const router = useRouter();
  const toast = useToast();

  const [images, setImages] = useState({
    avatarUrl: current?.avatarUrl ?? "",
    backgroundUrl: current?.backgroundUrl ?? "",
  });
  const { avatarUrl, backgroundUrl } = images;
  const setImage = (name: keyof typeof images) => (value: string) =>
    setImages((current) => ({ ...current, [name]: value }));

  const [, submit, pending] = useActionState<null, FormData>(async () => {
    const update = await updateAccountAction({
      avatarUrl: avatarUrl.trim() || null,
      backgroundUrl: backgroundUrl.trim() || null,
    });
    if (!update.success) {
      toast(update.error || "Couldn't save your images. Please try again");
      return null;
    }
    await refresh();
    toast("Images updated");
    router.refresh();
    onSaved();
    return null;
  }, null);

  return (
    <form action={submit} className="flex flex-col gap-2.5">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="flex flex-col gap-2.5">
          <Preview>
            <div className="center relative size-20 shrink-0 overflow-hidden rounded-full bg-scrim text-content-tertiary">
              {avatarUrl ? (
                <Image
                  alt="Avatar preview"
                  className="size-full object-cover"
                  src={avatarUrl}
                />
              ) : (
                <Icon icon="solar:user-circle-bold" size={24} />
              )}
            </div>
          </Preview>
          <UrlInput
            disabled={pending}
            kind="avatar"
            onChange={setImage("avatarUrl")}
            placeholder="Upload or paste an image URL"
            value={avatarUrl}
          />
        </div>
        <div className="flex flex-col gap-2.5">
          <Preview>
            {backgroundUrl ? (
              <Image
                alt="Cover preview"
                className="size-full object-cover"
                src={backgroundUrl}
              />
            ) : (
              <Icon
                className="text-content-tertiary"
                icon="solar:wallpaper-bold"
                size={24}
              />
            )}
          </Preview>
          <UrlInput
            disabled={pending}
            kind="background"
            onChange={setImage("backgroundUrl")}
            placeholder="Upload or paste a cover URL"
            value={backgroundUrl}
          />
        </div>
      </div>

      <Button
        intent="primary"
        width="full"
        disabled={pending}
        loading={pending}
        type="submit"
      >
        Save changes
      </Button>
    </form>
  );
}

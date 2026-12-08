"use client";

import {
  type Dispatch,
  type SetStateAction,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { globalEvents } from "@omerdlw/base-framework/events";
import { useToast } from "@omerdlw/base-framework/notification";
import {
  report,
  toUserMessage,
  UserError,
} from "@omerdlw/base-framework/utils";
import { usePages } from "@/lib/hooks";
import { followUserAction, unfollowUserAction } from "@/social/follows/actions";
import {
  acceptFollowRequest,
  fetchFollowRequests,
  getFollowState,
  rejectFollowRequest,
  removeFollower,
} from "@/social/follows/api";
import {
  type FollowUser,
  SOCIAL_EVENTS,
  type SocialAction,
  type SocialCollection,
  type SocialPageLoader,
} from "@/social/follows/model";
import { useGlobalEvent } from "@omerdlw/base-framework/hooks";
import { useDockCommands } from "@/design";
import type { PublicAccount } from "@/social/account/model";
import { useAuth, useOpenSignIn } from "@/social/account/auth/provider";

interface SocialActionPlan {
  apply: () => () => void;
  failure: string;
  request: () => Promise<void>;
}

function snapshotState<T>(
  setter: Dispatch<SetStateAction<T>>,
  change: (value: T) => T,
) {
  let previous: T | undefined;
  setter((value) => {
    previous = value;
    return change(value);
  });
  return () => {
    if (previous !== undefined) setter(previous as T);
  };
}

export const loadRequests: SocialPageLoader = async () => ({
  items: await fetchFollowRequests(),
  next: null,
  total: null,
});

export function useCollection(
  load: SocialPageLoader,
  enabled: boolean,
): SocialCollection {
  return usePages({
    enabled,
    id: (user) => user.id,
    key: load,
    load,
    name: "Social collection",
  });
}

export function useFollowStatuses(
  followers: FollowUser[],
  following: FollowUser[],
) {
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [seen, setSeen] = useState({ followers, following });

  if (seen.followers !== followers || seen.following !== following) {
    setSeen({ followers, following });
    setStatuses((current) => {
      const next = { ...current };
      for (const user of [...followers, ...following]) {
        next[user.id] = user.viewerStatus || "";
      }
      return next;
    });
  }

  return [statuses, setStatuses] as const;
}

export function useSocialActions({
  collections,
  ownAccount,
  setFollowStatus,
  viewerId,
}: {
  collections: Record<"followers" | "following" | "requests", SocialCollection>;
  ownAccount: boolean;
  setFollowStatus: Dispatch<SetStateAction<Record<string, string>>>;
  viewerId: string | null;
}) {
  const toast = useToast();
  const [pending, setPending] = useState<Record<string, SocialAction>>({});
  const { followers, following, requests } = collections;

  const planAction = useCallback(
    (action: SocialAction, id: string): SocialActionPlan => {
      switch (action) {
        case "accept":
          return {
            apply: () => requests.drop((user) => user.id === id),
            failure: "Couldn't accept this request. Please try again",
            request: async () => {
              await acceptFollowRequest(id);
              globalEvents.emit(SOCIAL_EVENTS.FOLLOW_CHANGE, {
                followingId: viewerId,
                status: "accepted",
              });
              globalEvents.emit(SOCIAL_EVENTS.INBOX_CHANGE);
            },
          };
        case "reject":
          return {
            apply: () => requests.drop((user) => user.id === id),
            failure: "Couldn't decline this request. Please try again",
            request: async () => {
              await rejectFollowRequest(id);
              globalEvents.emit(SOCIAL_EVENTS.INBOX_CHANGE);
            },
          };
        case "remove":
          return {
            apply: () => followers.drop((user) => user.id === id),
            failure: "Couldn't remove this follower. Please try again",
            request: async () => {
              await removeFollower(id);
              globalEvents.emit(SOCIAL_EVENTS.FOLLOW_CHANGE, {
                followingId: viewerId,
                status: null,
              });
            },
          };
        case "unfollow":
          return {
            apply: () => {
              const revertStatus = snapshotState(
                setFollowStatus,
                ({ [id]: _, ...rest }) => rest,
              );
              const revertList = ownAccount
                ? following.drop((user) => user.id === id)
                : () => {};
              return () => {
                revertStatus();
                revertList();
              };
            },
            failure: "Couldn't unfollow this account. Please try again",
            request: async () => {
              const result = await unfollowUserAction(id);
              if (!result.success) throw new UserError(result.error);
              globalEvents.emit(SOCIAL_EVENTS.FOLLOW_CHANGE, {
                followingId: id,
                status: null,
              });
            },
          };
        case "follow":
          return {
            apply: () =>
              snapshotState(setFollowStatus, (statuses) => ({
                ...statuses,
                [id]: "accepted",
              })),
            failure: "Couldn't follow this account. Please try again",
            request: async () => {
              const result = await followUserAction(id);
              if (!result.success) throw new UserError(result.error);
              setFollowStatus((statuses) => ({
                ...statuses,
                [id]: result.status,
              }));
              globalEvents.emit(SOCIAL_EVENTS.FOLLOW_CHANGE, {
                followingId: id,
                status: result.status,
              });
            },
          };
      }
    },
    [followers, following, ownAccount, requests, setFollowStatus, viewerId],
  );

  const runAction = useCallback(
    async (action: SocialAction, id: string) => {
      if (!viewerId || pending[id]) return;
      const { apply, failure, request } = planAction(action, id);
      setPending((current) => ({ ...current, [id]: action }));
      const revert = apply();
      try {
        await request();
      } catch (error) {
        revert();
        toast(toUserMessage(error, { fallback: failure }));
      } finally {
        setPending(({ [id]: _, ...rest }) => rest);
      }
    },
    [pending, planAction, toast, viewerId],
  );

  return { pending, runAction };
}

type FollowStatus = "accepted" | "pending" | null;

const FOLLOW_ORDER = 10;

const PENDING_POLL_MS = 15_000;

const asStatus = (value: string | null | undefined): FollowStatus =>
  value === "accepted" || value === "pending" ? value : null;

function buttonOf(
  status: FollowStatus,
  busy: boolean,
  username: string,
): { icon: string; tooltip: string } {
  if (busy) {
    return { icon: "svg-spinners:90-ring-with-bg", tooltip: "Updating..." };
  }
  if (status === "accepted") {
    return { icon: "solar:user-minus-bold", tooltip: `Unfollow @${username}` };
  }
  if (status === "pending") {
    return {
      icon: "solar:user-hand-up-bold",
      tooltip: "Requested · cancel request",
    };
  }
  return { icon: "solar:user-plus-bold", tooltip: `Follow @${username}` };
}

export function useFollow({
  account,
  enabled,
}: {
  account: PublicAccount;
  enabled: boolean;
}): void {
  const { id, isPrivate, username } = account;
  const auth = useAuth();
  const signedIn = auth.isAuthenticated;
  const active = enabled && signedIn;
  const toast = useToast();
  const openSignIn = useOpenSignIn();
  const [owned, setOwned] = useState<{ id: string; status: FollowStatus }>({
    id,
    status: null,
  });
  const status = active && owned.id === id ? owned.status : null;
  const setStatus = useCallback(
    (next: FollowStatus) => setOwned({ id, status: next }),
    [id],
  );
  const [busy, setBusy] = useState(false);
  const ticket = useRef(0);
  const writing = useRef(false);

  const read = useCallback(() => {
    if (!active || writing.current) return;
    const mine = ++ticket.current;
    void getFollowState(id).then(
      (next) => {
        if (mine === ticket.current) setStatus(asStatus(next));
      },
      () => null,
    );
  }, [active, id, setStatus]);

  useEffect(() => {
    ticket.current += 1;
    read();
  }, [read]);

  useEffect(() => {
    if (!active) return;
    const onVisible = () => {
      if (document.visibilityState === "visible") read();
    };
    window.addEventListener("focus", read);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", read);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [active, read]);

  useEffect(() => {
    if (!active || status !== "pending") return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") read();
    }, PENDING_POLL_MS);
    return () => window.clearInterval(timer);
  }, [active, read, status]);

  useGlobalEvent(active ? SOCIAL_EVENTS.NOTIFICATION_CHANGE : null, read, {
    debounceMs: 150,
  });

  useGlobalEvent(active ? SOCIAL_EVENTS.FOLLOW_CHANGE : null, (payload) => {
    if (payload.followingId !== id || writing.current) return;
    ticket.current += 1;
    setStatus(asStatus(payload.status));
  });

  const toggle = useCallback(
    async (event?: SyntheticEvent) => {
      event?.preventDefault();
      event?.stopPropagation();
      if (!signedIn) {
        openSignIn();
        return;
      }
      if (writing.current) return;

      const previous = status;
      const following = previous !== null;
      const mine = ++ticket.current;
      writing.current = true;
      setBusy(true);
      setStatus(following ? null : isPrivate ? "pending" : "accepted");

      let settled: FollowStatus = previous;
      try {
        const result = following
          ? await unfollowUserAction(id, username)
          : await followUserAction(id, username);
        if (!result.success) throw new UserError(result.error);
        settled = asStatus(result.status);
      } catch (error) {
        report("Social follow status", error);
        toast(
          toUserMessage(error, {
            fallback: "Couldn't update this follow. Please try again",
          }),
        );
      } finally {
        writing.current = false;
        setBusy(false);
        if (mine === ticket.current) setStatus(settled);
      }
      if (settled !== previous) {
        globalEvents.emit(SOCIAL_EVENTS.FOLLOW_CHANGE, {
          followingId: id,
          status: settled,
        });
      }
    },
    [id, isPrivate, openSignIn, setStatus, signedIn, status, toast, username],
  );

  const commands = useMemo(
    () => [
      {
        ...buttonOf(status, busy, username),
        disabled: busy,
        key: "social.follow",
        onClick: (event?: SyntheticEvent) => void toggle(event),
        order: FOLLOW_ORDER,
        visible: enabled,
      },
    ],
    [busy, enabled, status, toggle, username],
  );

  useDockCommands(commands);
}

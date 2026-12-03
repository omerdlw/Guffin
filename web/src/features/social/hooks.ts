"use client";

import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useState,
} from "react";
import { globalEvents } from "@omerdlw/base-framework/events";
import { useToast } from "@omerdlw/base-framework/notification";
import { toUserMessage, UserError } from "@omerdlw/base-framework/utils";
import { SOCIAL_EVENTS } from "@/features/account/model";
import { usePages } from "@/shared/pages";
import { followUserAction, unfollowUserAction } from "./actions";
import {
  acceptFollowRequest,
  fetchFollowRequests,
  rejectFollowRequest,
  removeFollower,
} from "./api";
import type {
  FollowUser,
  SocialAction,
  SocialCollection,
  SocialPageLoader,
} from "./model";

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
  ownProfile,
  setFollowStatus,
  viewerId,
}: {
  collections: Record<"followers" | "following" | "requests", SocialCollection>;
  ownProfile: boolean;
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
              const revertList = ownProfile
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
    [followers, following, ownProfile, requests, setFollowStatus, viewerId],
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

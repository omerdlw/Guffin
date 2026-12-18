import { SILENT_UNAUTHORIZED } from "@/social/follows/model";
import { requestJson, sendJson, shareInFlight } from "@/lib/http";
import type { NotificationItem } from "./model";

const NOTIFICATIONS_URL = "/api/notifications";

export async function fetchNotifications(
  limit = 50,
): Promise<NotificationItem[]> {
  const response = await requestJson<{ data: NotificationItem[] }>(
    `${NOTIFICATIONS_URL}?limitCount=${limit}`,
    { notifyOnError: false },
  );
  return response.data;
}

export const fetchUnreadCount = shareInFlight(async () => {
  const response = await requestJson<{ data?: number }>(
    `${NOTIFICATIONS_URL}?resource=unread-count`,
    SILENT_UNAUTHORIZED,
  ).catch(() => ({ data: 0 }));
  return Number(response.data) || 0;
});

export async function markAsRead(notificationId: string): Promise<void> {
  if (!notificationId) return;
  await sendJson(NOTIFICATIONS_URL, "PATCH", {
    action: "mark-read",
    notificationId,
  });
}

export async function markAllAsRead(): Promise<void> {
  await sendJson(NOTIFICATIONS_URL, "PATCH", { action: "mark-all-read" });
}

export async function deleteNotification(
  notificationId: string,
): Promise<void> {
  if (!notificationId) return;
  await requestJson(
    `${NOTIFICATIONS_URL}?action=delete&notificationId=${encodeURIComponent(notificationId)}`,
    { method: "DELETE" },
  );
}

export async function deleteAllNotifications(): Promise<void> {
  await requestJson(`${NOTIFICATIONS_URL}?action=delete-all`, {
    method: "DELETE",
  });
}

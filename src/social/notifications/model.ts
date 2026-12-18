export interface NotificationItem {
  actor: {
    avatar_url: string | null;
    display_name: string | null;
    id: string;
    username: string | null;
  } | null;
  created_at: string;
  id: string;
  payload: {
    message?: string;
    subjectHref?: string;
    subjectTitle?: string;
    targetTitle?: string;
    title?: string;
  } | null;
  read: boolean;
  type: string;
}

export const NOTIFICATIONS_ICON = "solar:bell-bold";

export const NOTIFICATIONS_TITLE = "Notifications";

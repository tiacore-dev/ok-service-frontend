import type { INotification } from "../interfaces/notifications/INotification";

const commentNotificationTypes = new Set([
  "shift_report.comment_created",
  "acceptance.comment_created",
]);

const isInternalRoute = (route: string) =>
  route.startsWith("/") && !route.startsWith("//");

export const getCommentRoute = (route: string | null | undefined) => {
  if (!route || !isInternalRoute(route)) return undefined;

  const url = new URL(route, window.location.origin);
  if (!/^\/(shifts|acceptances)\/[^/]+\/?$/.test(url.pathname)) {
    return undefined;
  }

  url.hash = "comments";
  return `${url.pathname}${url.search}${url.hash}`;
};

export const getCommentNotificationRoute = (
  notification: Pick<INotification, "notification_type" | "link">,
) => {
  if (!commentNotificationTypes.has(notification.notification_type)) {
    return undefined;
  }

  return getCommentRoute(notification.link);
};

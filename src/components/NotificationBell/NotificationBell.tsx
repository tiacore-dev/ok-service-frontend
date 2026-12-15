import { BellOutlined } from "@ant-design/icons";
import {
  Badge,
  Button,
  Dropdown,
  Empty,
  List,
  Spin,
  Typography,
  message,
  notification,
} from "antd";
import * as React from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { getCurrentRole } from "../../store/modules/auth";
import { RoleId } from "../../interfaces/roles/IRole";
import { requestWebPushToken } from "../../notifications/firebase";
import { subscribeToForegroundMessages } from "../../notifications/firebase";
import {
  useMarkNotificationViewedMutation,
  useNotificationsQuery,
  useNotificationSubscriptionsQuery,
  useRegisterNotificationSubscriptionMutation,
  useRevokeNotificationSubscriptionMutation,
  useUnreadNotificationsCountQuery,
} from "../../queries/notifications";
import {
  getCommentNotificationRoute,
  getCommentRoute,
} from "../../utils/commentNotificationRoute";

export const NotificationBell = () => {
  const navigate = useNavigate();
  const role = useSelector(getCurrentRole);
  const personalNotificationsPath =
    role === RoleId.ADMIN ? "/notifications/personal" : "/notifications";
  const [open, setOpen] = React.useState(false);
  const notificationsQuery = useNotificationsQuery({ offset: 0, limit: 5 });
  const countQuery = useUnreadNotificationsCountQuery();
  const subscriptionsQuery = useNotificationSubscriptionsQuery();
  const markViewed = useMarkNotificationViewedMutation();
  const registerSubscription = useRegisterNotificationSubscriptionMutation();
  const revokeSubscription = useRevokeNotificationSubscriptionMutation();
  const [messageApi, messageContextHolder] = message.useMessage();
  const [notificationApi, notificationContextHolder] =
    notification.useNotification();
  const activeSubscription = subscriptionsQuery.data?.items.find(
    (subscription) => subscription.platform === "web" && subscription.active,
  );
  const pushLoading =
    registerSubscription.isPending || revokeSubscription.isPending;

  React.useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    void subscribeToForegroundMessages((payload) => {
      void notificationsQuery.refetch();
      void countQuery.refetch();
      const title = payload.data?.title || "Новое уведомление";
      const text = payload.data?.body || "У вас появилось новое уведомление";
      const notificationId = payload.data?.notification_id;
      const commentRoute = getCommentRoute(payload.data?.route);
      notificationApi.info({
        key: notificationId,
        message: title,
        description: (
          <span
            style={{
              display: "block",
              maxWidth: 360,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {text.split(/\r?\n/, 1)[0]}
          </span>
        ),
        placement: "topRight",
        duration: 6,
        style: {
          cursor: notificationId || commentRoute ? "pointer" : "default",
        },
        onClick:
          notificationId || commentRoute
            ? async () => {
                try {
                  if (notificationId) {
                    await markViewed.mutateAsync(notificationId);
                  }
                  if (commentRoute) {
                    navigate(commentRoute);
                    return;
                  }
                  if (!notificationId) return;
                  navigate(
                    `${personalNotificationsPath}?notification_id=${notificationId}`,
                  );
                } catch {
                  return;
                }
              }
            : undefined,
      });
    }).then((cleanup) => {
      unsubscribe = cleanup;
    });
    return () => unsubscribe?.();
  }, [
    countQuery.refetch,
    markViewed,
    navigate,
    notificationApi,
    notificationsQuery.refetch,
  ]);

  const enablePush = async () => {
    try {
      if (activeSubscription) {
        await revokeSubscription.mutateAsync(
          activeSubscription.subscription_id,
        );
        messageApi.success("Уведомления выключены");
        return;
      }
      const token = await requestWebPushToken();
      await registerSubscription.mutateAsync({ platform: "web", token });
      messageApi.success("Уведомления включены");
    } catch (error) {
      if (error && typeof error === "object" && "response" in error) {
        return;
      }
      messageApi.error("Уведомления временно недоступны");
    }
  };

  const openNotification = async (
    notification: NonNullable<typeof notificationsQuery.data>["items"][number],
  ) => {
    if (!notification.viewed) {
      try {
        await markViewed.mutateAsync(notification.notification_id);
      } catch {
        return;
      }
    }
    setOpen(false);
    const commentRoute = getCommentNotificationRoute(notification);
    if (commentRoute) {
      navigate(commentRoute);
      return;
    }
    navigate(
      `${personalNotificationsPath}?notification_id=${notification.notification_id}`,
    );
  };

  return (
    <>
      {messageContextHolder}
      {notificationContextHolder}
      <Dropdown
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (nextOpen) {
            void notificationsQuery.refetch();
            void countQuery.refetch();
            void subscriptionsQuery.refetch();
          }
        }}
        trigger={["click"]}
        placement="bottomRight"
        getPopupContainer={() => document.body}
        overlayClassName="notification-dropdown"
        dropdownRender={() => (
          <div
            className="notification-dropdown__content"
            style={{
              width: "min(360px, calc(100vw - 24px))",
              maxWidth: "calc(100vw - 24px)",
              boxSizing: "border-box",
              background: "#fff",
              padding: 12,
              boxShadow: "0 6px 16px rgba(0,0,0,.15)",
            }}
          >
            <Typography.Text strong>Уведомления</Typography.Text>
            <Button
              type="link"
              danger
              onClick={() => void enablePush()}
              loading={pushLoading}
            >
              {activeSubscription
                ? "Выключить уведомления"
                : "Включить уведомления"}
            </Button>
            {notificationsQuery.isLoading ? (
              <Spin style={{ display: "block", margin: "24px auto" }} />
            ) : notificationsQuery.isError ? (
              <Typography.Text type="danger">
                Не удалось загрузить уведомления
              </Typography.Text>
            ) : notificationsQuery.data?.items.length ? (
              <List
                size="small"
                dataSource={notificationsQuery.data.items.slice(0, 5)}
                renderItem={(item) => (
                  <List.Item
                    style={{
                      cursor: "pointer",
                      background: item.viewed ? undefined : "#fff5f5",
                    }}
                    onClick={() => void openNotification(item)}
                  >
                    <List.Item.Meta
                      style={{ minWidth: 0 }}
                      title={
                        <Typography.Text
                          strong
                          ellipsis={{ tooltip: item.title }}
                          style={{ display: "block", maxWidth: "100%" }}
                        >
                          {item.title}
                        </Typography.Text>
                      }
                      description={
                        <Typography.Text
                          style={{
                            display: "block",
                            maxWidth: 280,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {item.text}
                        </Typography.Text>
                      }
                    />
                  </List.Item>
                )}
              />
            ) : (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Нет уведомлений"
              />
            )}
            <Button
              type="link"
              onClick={() => {
                setOpen(false);
                navigate("/notifications");
              }}
            >
              Все уведомления
            </Button>
          </div>
        )}
      >
        <button
          type="button"
          className="header__notification-button"
          aria-label="Уведомления"
          style={{
            width: 32,
            height: 32,
            border: 0,
            background: "transparent",
            color: "inherit",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            fontSize: 20,
            padding: 0,
          }}
        >
          <Badge count={countQuery.data ?? 0} size="small">
            <BellOutlined />
          </Badge>
        </button>
      </Dropdown>
    </>
  );
};

import {
  Alert,
  Button,
  Card,
  Empty,
  List,
  Pagination,
  Skeleton,
  Spin,
  Tabs,
  Typography,
} from "antd";
import { LinkOutlined } from "@ant-design/icons";
import * as React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { isMobile } from "../../utils/isMobile";
import { ArrowLeftOutlined } from "@ant-design/icons";
import {
  useNotificationSubscriptionsQuery,
  useNotificationsQuery,
  useMarkNotificationViewedMutation,
  useRevokeNotificationSubscriptionMutation,
} from "../../queries/notifications";
import { getCommentNotificationRoute } from "../../utils/commentNotificationRoute";

export const Notifications = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [offset, setOffset] = React.useState(0);
  const [selectedId, setSelectedId] = React.useState<string>();
  const [openingId, setOpeningId] = React.useState<string>();
  const [openError, setOpenError] = React.useState<string>();
  const limit = 20;
  const notifications = useNotificationsQuery({ offset, limit });
  const subscriptions = useNotificationSubscriptionsQuery();
  const revoke = useRevokeNotificationSubscriptionMutation();
  const markViewed = useMarkNotificationViewedMutation();

  React.useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);
  const items = notifications.data?.items ?? [];
  const selected = items.find((item) => item.notification_id === selectedId);

  React.useEffect(() => {
    const requestedId = searchParams.get("notification_id");
    const requested = items.find(
      (item) => item.notification_id === requestedId,
    );
    if (!requested || selectedId === requested.notification_id || openingId) {
      return;
    }
    const commentRoute = getCommentNotificationRoute(requested);
    if (requested.viewed) {
      if (commentRoute) {
        navigate(commentRoute, { replace: true });
        return;
      }
      setSelectedId(requested.notification_id);
      return;
    }
    setOpeningId(requested.notification_id);
    void markViewed
      .mutateAsync(requested.notification_id)
      .then(() => {
        if (commentRoute) {
          navigate(commentRoute, { replace: true });
          return;
        }
        setSelectedId(requested.notification_id);
      })
      .catch(() => setOpenError("Не удалось открыть уведомление"))
      .finally(() => setOpeningId(undefined));
  }, [items, openingId, searchParams, selectedId, markViewed, navigate]);

  const formatDate = (value: number | null | undefined) => {
    if (!value) return "—";
    const timestamp =
      value < 100_000_000_000
        ? value * 1000
        : value > 100_000_000_000_000
          ? value / 1000
          : value;
    return new Date(timestamp).toLocaleString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const history = (
    <div
      className={`notifications-history${selected ? " notifications-history--selected" : ""}`}
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(280px, 380px) minmax(0, 1fr)",
        gap: 16,
        minHeight: "calc(100vh - 220px)",
        minWidth: 0,
      }}
    >
      <Card
        size="small"
        bodyStyle={{
          padding: 0,
          display: "flex",
          flexDirection: "column",
          height: "100%",
        }}
      >
        {notifications.isLoading ? (
          <Spin />
        ) : notifications.isError ? (
          <Alert type="error" message="Не удалось загрузить уведомления" />
        ) : (
          <List
            dataSource={items}
            locale={{ emptyText: <Empty description="Нет уведомлений" /> }}
            renderItem={(item) => (
              <List.Item
                onClick={async () => {
                  setOpenError(undefined);
                  if (!item.viewed) {
                    setOpeningId(item.notification_id);
                    try {
                      await markViewed.mutateAsync(item.notification_id);
                    } catch {
                      setOpenError("Не удалось открыть уведомление");
                      setOpeningId(undefined);
                      return;
                    }
                    setOpeningId(undefined);
                  }
                  const commentRoute = getCommentNotificationRoute(item);
                  if (commentRoute) {
                    navigate(commentRoute);
                    return;
                  }
                  setSelectedId(item.notification_id);
                  navigate(
                    `/notifications?notification_id=${item.notification_id}`,
                    { replace: true },
                  );
                }}
                style={{
                  cursor: "pointer",
                  padding: "14px 16px",
                  background:
                    item.notification_id === selected?.notification_id
                      ? "#fff1f0"
                      : undefined,
                  borderInlineStart: item.viewed
                    ? "3px solid transparent"
                    : "3px solid #ff1616",
                }}
              >
                <List.Item.Meta
                  title={
                    <Typography.Text strong={!item.viewed}>
                      {item.title}
                    </Typography.Text>
                  }
                  description={
                    <>
                      <Typography.Text type="secondary" ellipsis>
                        {item.text}
                      </Typography.Text>
                      <br />
                      <Typography.Text
                        type="secondary"
                        style={{ fontSize: 12 }}
                      >
                        {formatDate(item.created_at)}
                      </Typography.Text>
                    </>
                  }
                />
              </List.Item>
            )}
          />
        )}
        <div style={{ padding: "8px 12px 12px", marginTop: "auto" }}>
          <Pagination
            current={offset / limit + 1}
            pageSize={limit}
            total={offset + items.length + (items.length === limit ? limit : 0)}
            onChange={(page) => setOffset((page - 1) * limit)}
            showSizeChanger={false}
            size="small"
          />
        </div>
      </Card>
      <Card size="small" style={{ minHeight: 320 }}>
        {openingId ? (
          <Skeleton active paragraph={{ rows: 5 }} />
        ) : openError ? (
          <Alert type="error" message={openError} />
        ) : selected ? (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {isMobile() && (
                <ArrowLeftOutlined
                  aria-label="К списку уведомлений"
                  onClick={() => {
                    setSelectedId(undefined);
                    navigate("/notifications", { replace: true });
                  }}
                  style={{ color: "#e40808", cursor: "pointer", fontSize: 18 }}
                />
              )}
              <Typography.Title level={4} style={{ margin: 0 }}>
                {selected.title}
              </Typography.Title>
            </div>
            <Typography.Paragraph
              style={{ whiteSpace: "pre-wrap", marginTop: 24 }}
            >
              {selected.text}
            </Typography.Paragraph>
            <div
              style={{
                display: "grid",
                gap: 4,
                marginTop: 16,
                fontSize: 12,
              }}
            >
              <Typography.Text type="secondary">
                Доставлено: {formatDate(selected.created_at)}
              </Typography.Text>
              {selected.viewed_at && (
                <Typography.Text type="secondary">
                  Прочитано: {formatDate(selected.viewed_at)}
                </Typography.Text>
              )}
            </div>
            {selected.link && (
              <Button
                type="primary"
                icon={<LinkOutlined />}
                onClick={() => navigate(selected.link as string)}
              >
                Открыть связанную запись
              </Button>
            )}
          </>
        ) : (
          <Empty description="Выберите уведомление" />
        )}
      </Card>
    </div>
  );

  const devices = subscriptions.isLoading ? (
    <Spin />
  ) : subscriptions.isError ? (
    <Alert type="error" message="Не удалось загрузить устройства" />
  ) : (
    <List
      dataSource={(subscriptions.data?.items ?? []).filter(
        (item) => item.active,
      )}
      locale={{ emptyText: <Empty description="Активных устройств нет" /> }}
      renderItem={(item) => (
        <List.Item
          actions={[
            <Button
              danger
              type="link"
              onClick={() => revoke.mutate(item.subscription_id)}
              loading={revoke.isPending}
            >
              Отключить
            </Button>,
          ]}
        >
          <List.Item.Meta
            title={item.platform === "web" ? "Браузер" : item.platform}
            description={`Подключено: ${new Date(item.created_at).toLocaleString("ru-RU")}`}
          />
        </List.Item>
      )}
    />
  );

  return (
    <main
      className="notifications-page"
      style={{ padding: "0 20px 20px 20px" }}
    >
      <Tabs
        items={[
          {
            key: "history",
            label: "История",
            children: <div>{history}</div>,
          },
          {
            key: "devices",
            label: "Мои устройства",
            children: <div>{devices}</div>,
          },
        ]}
      />
    </main>
  );
};

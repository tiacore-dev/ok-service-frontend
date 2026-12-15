import {
  Alert,
  Breadcrumb,
  Card,
  Empty,
  Layout,
  Pagination,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import React from "react";
import { Link, useParams } from "react-router-dom";
import type { IAdminMailingRecipient } from "../../interfaces/notifications/INotification";
import {
  useAdminMailingQuery,
  useAdminMailingRecipientsQuery,
} from "../../queries/notifications";
import { formatNotificationDateTime } from "../../utils/formatNotificationDateTime";
import "./admin-mailings.less";

const RECIPIENTS_PAGE_SIZE = 50;

export const AdminMailingDetailPage = () => {
  const { mailingId = "" } = useParams();
  const [offset, setOffset] = React.useState(0);
  const mailingQuery = useAdminMailingQuery(mailingId);
  const recipientsQuery = useAdminMailingRecipientsQuery(mailingId, {
    offset,
    limit: RECIPIENTS_PAGE_SIZE,
  });
  const mailing = mailingQuery.data;
  const recipients = recipientsQuery.data?.items ?? [];

  const columns: ColumnsType<IAdminMailingRecipient> = [
    {
      title: "Получатель",
      dataIndex: "user_name",
      key: "user_name",
    },
    {
      title: "Статус",
      dataIndex: "viewed",
      key: "viewed",
      width: 180,
      render: (viewed: boolean) => (
        <Tag color={viewed ? "green" : "default"}>
          {viewed ? "Прочитано" : "Не прочитано"}
        </Tag>
      ),
    },
    {
      title: "Первый просмотр",
      dataIndex: "viewed_at",
      key: "viewed_at",
      width: 200,
      render: (value: number | null) => formatNotificationDateTime(value),
    },
  ];

  return (
    <>
      <Breadcrumb
        className="breadcrumb"
        items={[
          { title: <Link to="/home">Главная</Link> },
          {
            title: <Link to="/notifications">Журнал рассылок</Link>,
          },
          { title: "Рассылка" },
        ]}
      />

      <Layout.Content className="admin-mailing-detail">
        {mailingQuery.isLoading ? (
          <div className="admin-mailings__loading">
            <Spin />
          </div>
        ) : mailingQuery.isError || !mailing ? (
          <Alert
            type="error"
            showIcon
            message="Не удалось открыть рассылку"
            description="Рассылка не найдена или у вас нет доступа."
          />
        ) : (
          <>
            <Typography.Title level={3} className="admin-mailing-detail__title">
              {mailing.title}
            </Typography.Title>
            <Card size="small" className="admin-mailing-detail__summary">
              <div className="admin-mailing-detail__meta">
                <Typography.Text>
                  <Typography.Text type="secondary">Автор: </Typography.Text>
                  {mailing.author_name ?? "—"}
                </Typography.Text>
                <Typography.Text>
                  <Typography.Text type="secondary">Тип: </Typography.Text>
                  {mailing.notification_type === "admin.bulk"
                    ? "Массовая рассылка"
                    : mailing.notification_type}
                </Typography.Text>
                <Typography.Text>
                  <Typography.Text type="secondary">
                    Отправлено:{" "}
                  </Typography.Text>
                  {formatNotificationDateTime(mailing.created_at)}
                </Typography.Text>
                <Space size={8} wrap>
                  <Tag color="green">
                    {mailing.read_count} из {mailing.total_count} прочитано
                  </Tag>
                  <Tag color={mailing.unread_count ? "orange" : "default"}>
                    Не прочитано: {mailing.unread_count}
                  </Tag>
                </Space>
              </div>
              <Typography.Paragraph className="admin-mailing-detail__text">
                {mailing.text}
              </Typography.Paragraph>
            </Card>

            <Typography.Title
              level={4}
              className="admin-mailing-detail__recipients-title"
            >
              Получатели ({mailing.total_count})
            </Typography.Title>
            {recipientsQuery.isError ? (
              <Alert
                type="error"
                showIcon
                message="Не удалось загрузить получателей"
              />
            ) : (
              <Table<IAdminMailingRecipient>
                rowKey="notification_id"
                columns={columns}
                dataSource={recipients}
                loading={recipientsQuery.isLoading}
                pagination={false}
                locale={{
                  emptyText: <Empty description="Получателей нет" />,
                }}
                scroll={{ x: 600 }}
              />
            )}
            {!recipientsQuery.isLoading && !recipientsQuery.isError && (
              <div className="admin-mailing-detail__pagination">
                <Pagination
                  current={offset / RECIPIENTS_PAGE_SIZE + 1}
                  pageSize={RECIPIENTS_PAGE_SIZE}
                  total={
                    offset +
                    recipients.length +
                    (recipients.length === RECIPIENTS_PAGE_SIZE
                      ? RECIPIENTS_PAGE_SIZE
                      : 0)
                  }
                  showSizeChanger={false}
                  hideOnSinglePage
                  onChange={(page) =>
                    setOffset((page - 1) * RECIPIENTS_PAGE_SIZE)
                  }
                />
              </div>
            )}
          </>
        )}
      </Layout.Content>
    </>
  );
};

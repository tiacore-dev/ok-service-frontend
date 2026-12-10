import {
  Alert,
  Breadcrumb,
  DatePicker,
  Empty,
  Input,
  Layout,
  Pagination,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import type { Dayjs } from "dayjs";
import React from "react";
import { Link, useNavigate } from "react-router-dom";
import type { IAdminMailing } from "../../interfaces/notifications/INotification";
import { useAdminMailingsQuery } from "../../queries/notifications";
import { useUsersMap } from "../../queries/users";
import { formatNotificationDateTime } from "../../utils/formatNotificationDateTime";
import "./admin-mailings.less";

const { RangePicker } = DatePicker;
const PAGE_SIZE = 20;

export const AdminMailingsPage = () => {
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [recipientId, setRecipientId] = React.useState<string>();
  const [dateRange, setDateRange] = React.useState<
    [Dayjs | null, Dayjs | null] | null
  >(null);
  const [offset, setOffset] = React.useState(0);
  const usersQuery = useUsersMap();

  React.useEffect(() => {
    const timeoutId = window.setTimeout(
      () => setSearch(searchInput.trim()),
      300,
    );
    return () => window.clearTimeout(timeoutId);
  }, [searchInput]);

  const queryParams = {
    offset,
    limit: PAGE_SIZE,
    search: search || undefined,
    recipient_id: recipientId,
    date_from: dateRange?.[0]?.startOf("day").valueOf(),
    date_to: dateRange?.[1]?.endOf("day").valueOf(),
  };
  const mailingsQuery = useAdminMailingsQuery(queryParams);
  const mailings = mailingsQuery.data?.items ?? [];
  const recipientOptions = usersQuery.users
    .map((user) => ({ value: user.user_id, label: user.name }))
    .sort((a, b) => a.label.localeCompare(b.label, "ru"));

  const columns: ColumnsType<IAdminMailing> = [
    {
      title: "Автор",
      dataIndex: "author_name",
      key: "author_name",
      width: 180,
      render: (name: string | null) => name ?? "—",
    },
    {
      title: "Тема",
      dataIndex: "title",
      key: "title",
      render: (_: string, mailing) => (
        <div className="admin-mailings__subject">
          <Typography.Text strong>{mailing.title}</Typography.Text>
          <Typography.Text type="secondary" ellipsis>
            {mailing.text}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: "Тип",
      dataIndex: "notification_type",
      key: "notification_type",
      width: 180,
      render: (type: string) =>
        type === "admin.bulk" ? "Массовая рассылка" : type,
    },
    {
      title: "Отправлено",
      dataIndex: "created_at",
      key: "created_at",
      width: 160,
      render: (value: number) => formatNotificationDateTime(value),
    },
    {
      title: "Просмотры",
      key: "read_count",
      width: 170,
      render: (_, mailing) => (
        <Space size={6} wrap>
          <Tag color="green">
            {mailing.read_count} из {mailing.total_count} прочитано
          </Tag>
          {mailing.unread_count > 0 && (
            <Typography.Text type="secondary">
              Не прочитано: {mailing.unread_count}
            </Typography.Text>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <Breadcrumb
        className="breadcrumb"
        items={[
          { title: <Link to="/home">Главная</Link> },
          { title: "Журнал рассылок" },
        ]}
      />
      <Layout.Content className="admin-mailings">
        <Space className="admin-mailings__filters" wrap>
          <Input.Search
            allowClear
            value={searchInput}
            onChange={(event) => {
              setSearchInput(event.target.value);
              setOffset(0);
            }}
            placeholder="Поиск по теме и тексту"
            className="admin-mailings__search"
          />
          <Select
            showSearch
            allowClear
            value={recipientId}
            onChange={(value) => {
              setRecipientId(value);
              setOffset(0);
            }}
            loading={usersQuery.isLoading}
            options={recipientOptions}
            placeholder="Получатель"
            optionFilterProp="label"
            filterOption={(input, option) =>
              (option?.label as string)
                .toLocaleLowerCase()
                .includes(input.toLocaleLowerCase())
            }
            className="admin-mailings__recipient"
          />
          <RangePicker
            value={dateRange}
            format="DD.MM.YYYY"
            allowEmpty={[true, true]}
            onChange={(range) => {
              setDateRange(range);
              setOffset(0);
            }}
            className="admin-mailings__dates"
            placeholder={["Дата отправки с", "Дата по"]}
          />
        </Space>

        {usersQuery.isError && (
          <Alert
            type="warning"
            showIcon
            message="Не удалось загрузить список получателей для фильтра"
            className="admin-mailings__users-error"
          />
        )}

        {mailingsQuery.isError ? (
          <Alert
            type="error"
            showIcon
            message="Не удалось загрузить журнал рассылок"
            description="Проверьте доступ администратора и попробуйте ещё раз."
          />
        ) : (
          <Table<IAdminMailing>
            rowKey="mailing_id"
            columns={columns}
            dataSource={mailings}
            loading={mailingsQuery.isLoading}
            pagination={false}
            locale={{
              emptyText: <Empty description="Рассылок не найдено" />,
            }}
            onRow={(mailing) => ({
              onClick: () =>
                navigate(`/notifications/mailings/${mailing.mailing_id}`),
              className: "admin-mailings__row",
            })}
            scroll={{ x: 900 }}
          />
        )}
        {!mailingsQuery.isLoading && !mailingsQuery.isError && (
          <div className="admin-mailings__pagination">
            <Pagination
              current={offset / PAGE_SIZE + 1}
              pageSize={PAGE_SIZE}
              total={
                offset +
                mailings.length +
                (mailings.length === PAGE_SIZE ? PAGE_SIZE : 0)
              }
              showSizeChanger={false}
              hideOnSinglePage
              onChange={(page) => setOffset((page - 1) * PAGE_SIZE)}
            />
          </div>
        )}
      </Layout.Content>
    </>
  );
};

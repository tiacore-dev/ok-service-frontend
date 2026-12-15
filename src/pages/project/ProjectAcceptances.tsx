import * as React from "react";
import dayjs from "dayjs";
import { Button, Dropdown, Modal, Select, Table, Tag, Tooltip } from "antd";
import {
  DeleteTwoTone,
  EditTwoTone,
  MoreOutlined,
  PlusCircleTwoTone,
} from "@ant-design/icons";
import { Link } from "react-router-dom";
import Title from "antd/es/typography/Title";
import { AcceptanceFormModal } from "../../components/acceptances/AcceptanceFormModal";
import { NotificationContext } from "../../contexts/NotificationContext";
import type { IAcceptance } from "../../interfaces/acceptances/IAcceptance";
import {
  useAcceptancesQuery,
  useDeleteAcceptanceMutation,
  useUpdateAcceptanceMutation,
} from "../../queries/acceptances";
import { dateFormat } from "../../utils/dateConverter";
import { isMobile } from "../../utils/isMobile";

const statusLabels = {
  presented: "Предъявлено",
  violations_found: "Выявлены нарушения",
  accepted_on_site: "Принято на объекте",
  documents_signed: "Документы подписаны",
} as const;
const statusColors = {
  presented: "blue",
  violations_found: "orange",
  accepted_on_site: "green",
  documents_signed: "success",
} as const;

export const ProjectAcceptances = ({
  projectId,
  canManage,
  canCreate,
  canManageSigned,
}: {
  projectId: string;
  canManage: boolean;
  canCreate: boolean;
  canManageSigned: boolean;
}) => {
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingAcceptance, setEditingAcceptance] =
    React.useState<IAcceptance | null>(null);
  const notificationApi = React.useContext(NotificationContext);
  const { data: acceptances = [], isPending } = useAcceptancesQuery(projectId);
  const deleteMutation = useDeleteAcceptanceMutation();
  const updateMutation = useUpdateAcceptanceMutation();
  const canManageAcceptance = (acceptance: IAcceptance) =>
    canManage && (acceptance.status !== "documents_signed" || canManageSigned);

  const closeModal = () => {
    setModalOpen(false);
    setEditingAcceptance(null);
  };

  const remove = async (acceptance: IAcceptance) => {
    try {
      await deleteMutation.mutateAsync({ id: acceptance.id, projectId });
    } catch (error) {
      notificationApi?.error({
        message: "Ошибка",
        description:
          error instanceof Error ? error.message : "Не удалось удалить приёмку",
        placement: "bottomRight",
      });
    }
  };

  const updateStatus = async (
    acceptance: IAcceptance,
    status: IAcceptance["status"],
  ) => {
    try {
      await updateMutation.mutateAsync({
        id: acceptance.id,
        payload: {
          project_id: projectId,
          date: acceptance.date,
          status,
          comment: acceptance.comment,
        },
      });
    } catch (error) {
      notificationApi?.error({
        message: "Ошибка",
        description:
          error instanceof Error
            ? error.message
            : "Не удалось изменить статус приёмки",
        placement: "bottomRight",
      });
    }
  };

  return (
    <section className="project__acceptances-section">
      <div className="project__section-header">
        <Title level={4} className="project__section-title">
          Приёмки работ
        </Title>
        {canCreate && (
          <Button
            icon={<PlusCircleTwoTone twoToneColor="#ff1616" />}
            onClick={() => setModalOpen(true)}
          >
            Добавить приёмку
          </Button>
        )}
      </div>
      {isMobile() ? (
        <div className="project__acceptance-cards">
          {isPending ? (
            <div className="project__acceptance-cards-state">Загрузка…</div>
          ) : acceptances.length === 0 ? (
            <div className="project__acceptance-cards-state">
              Приёмок пока нет
            </div>
          ) : (
            acceptances.map((acceptance) => {
              const manageable = canManageAcceptance(acceptance);
              const status = acceptance.status as keyof typeof statusLabels;
              const menuItems = [
                ...(manageable
                  ? [{ key: "edit", label: "Редактировать" }]
                  : []),
                ...(manageable
                  ? [{ key: "delete", label: "Удалить", danger: true as const }]
                  : []),
              ];

              return (
                <article
                  className="project__acceptance-card"
                  key={acceptance.id}
                >
                  <div className="project__acceptance-card-heading">
                    <Link
                      className="project__acceptance-date"
                      to={`/acceptances/${acceptance.id}`}
                    >
                      {dayjs(acceptance.date).format(dateFormat)}
                    </Link>
                    {menuItems.length > 0 && (
                      <Dropdown
                        trigger={["click"]}
                        menu={{
                          items: menuItems,
                          onClick: ({ key }) => {
                            if (key === "edit") {
                              setEditingAcceptance(acceptance);
                              setModalOpen(true);
                            }
                            if (key === "delete") {
                              Modal.confirm({
                                title: "Удалить приёмку?",
                                content:
                                  "Все добавленные работы будут удалены.",
                                okText: "Удалить",
                                cancelText: "Отмена",
                                okButtonProps: { danger: true },
                                onOk: () => remove(acceptance),
                              });
                            }
                          },
                        }}
                      >
                        <Button
                          type="text"
                          aria-label="Действия с приёмкой"
                          icon={<MoreOutlined />}
                        />
                      </Dropdown>
                    )}
                  </div>
                  {manageable ? (
                    <Select
                      value={acceptance.status}
                      options={Object.entries(statusLabels).map(
                        ([value, label]) => ({ value, label }),
                      )}
                      loading={updateMutation.isPending}
                      disabled={updateMutation.isPending}
                      className="project__acceptance-card-status"
                      onChange={(nextStatus: IAcceptance["status"]) =>
                        updateStatus(acceptance, nextStatus)
                      }
                    />
                  ) : (
                    <Tag color={statusColors[status]}>
                      {statusLabels[status] ?? acceptance.status}
                    </Tag>
                  )}
                  <div className="project__acceptance-card-comment">
                    {acceptance.comment || "Комментарий не указан"}
                  </div>
                </article>
              );
            })
          )}
        </div>
      ) : (
        <Table
          bordered={!isMobile()}
          rowKey="id"
          loading={isPending}
          pagination={false}
          dataSource={acceptances}
          className="project__table"
          columns={[
            {
              title: "Дата",
              dataIndex: "date",
              width: 130,
              render: (value: number, record: IAcceptance) => (
                <Link
                  className="project__acceptance-date"
                  to={`/acceptances/${record.id}`}
                >
                  {dayjs(value).format(dateFormat)}
                </Link>
              ),
            },
            {
              title: "Статус",
              dataIndex: "status",
              width: 214,
              render: (
                value: keyof typeof statusLabels,
                record: IAcceptance,
              ) =>
                canManageAcceptance(record) ? (
                  <Select
                    size="small"
                    value={value}
                    options={Object.entries(statusLabels).map(
                      ([status, label]) => ({ value: status, label }),
                    )}
                    loading={updateMutation.isPending}
                    disabled={updateMutation.isPending}
                    style={{ width: 190 }}
                    onChange={(status: IAcceptance["status"]) =>
                      updateStatus(record, status)
                    }
                  />
                ) : (
                  <Tag color={statusColors[value]}>{statusLabels[value]}</Tag>
                ),
            },
            {
              title: "Комментарий",
              dataIndex: "comment",
              render: (value?: string) => value || "—",
            },
            ...(canManage
              ? [
                  {
                    title: "",
                    width: 80,
                    render: (_: unknown, record: IAcceptance) => (
                      <div className="project__table-actions">
                        {canManageAcceptance(record) && (
                          <Tooltip title="Редактировать">
                            <Button
                              type="link"
                              className="project__table-action"
                              icon={<EditTwoTone twoToneColor="#e40808" />}
                              onClick={() => {
                                setEditingAcceptance(record);
                                setModalOpen(true);
                              }}
                            />
                          </Tooltip>
                        )}
                        {canManageAcceptance(record) && (
                          <Button
                            type="link"
                            className="project__table-action"
                            icon={<DeleteTwoTone twoToneColor="#e40808" />}
                            onClick={() =>
                              Modal.confirm({
                                title: "Удалить приёмку?",
                                content:
                                  "Все добавленные работы будут удалены.",
                                okText: "Удалить",
                                cancelText: "Отмена",
                                okButtonProps: { danger: true },
                                onOk: () => remove(record),
                              })
                            }
                          />
                        )}
                      </div>
                    ),
                  },
                ]
              : []),
          ]}
        />
      )}
      {canCreate && (
        <AcceptanceFormModal
          open={modalOpen}
          projectId={projectId}
          acceptance={editingAcceptance}
          onClose={closeModal}
        />
      )}
    </section>
  );
};

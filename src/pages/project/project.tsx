"use client";

import * as React from "react";
import {
  Breadcrumb,
  Button,
  Card,
  Checkbox,
  Dropdown,
  Layout,
  Modal,
  Popconfirm,
  Select,
  Space,
  Spin,
  Table,
  Tooltip,
} from "antd";
import Title from "antd/es/typography/Title";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { isMobile } from "../../utils/isMobile";
import { formatNumber } from "../../utils/formatNumber";
import { getApiErrorMessage } from "../../utils/getApiErrorMessage";
import { EditableProjectDialog } from "../../components/ActionDialogs/EditableProjectDialog/EditableProjectDialog";
import { DeleteProjectDialog } from "../../components/ActionDialogs/DeleteProjectDialog";
import type { IProjectWorksListColumn } from "../../interfaces/projectWorks/IProjectWorksList";
import { useUsersMap } from "../../queries/users";
import { useObjectsMap } from "../../queries/objects";
import { DeleteTwoTone, EditTwoTone, MoreOutlined } from "@ant-design/icons";
import { getCurrentRole, getCurrentUserId } from "../../store/modules/auth";
import { RoleId } from "../../interfaces/roles/IRole";
import { ImportProjectWorks } from "./ImportProjectWorks";
import { ImportProjectSpecification } from "./ImportProjectSpecification";
import { EditableProjectWorkDialog } from "./EditableProjectWorkDialog";
import { ProjectMaterialsTable } from "./ProjectMaterialsTable";
import {
  useDeleteProjectMutation,
  useProjectQuery,
  useProjectStatusesQuery,
  useUpdateProjectStatusMutation,
} from "../../queries/projects";
import {
  useDeleteProjectWorkMutation,
  useProjectWorksMap,
  useUpdateProjectWorkMutation,
} from "../../queries/projectWorks";
import { NotificationContext } from "../../contexts/NotificationContext";
import "./project.less";
import { ProjectWorksFilters } from "./ProjectWorksFilters";
import type { IProjectWorksFiltersState } from "../../interfaces/projectWorks/IProjectWorksFiltersState";
import { defaultProjectWorksFiltersState } from "../../interfaces/projectWorks/IProjectWorksFiltersState";
import { saveProjectWorksFiltersState } from "../../store/modules/settings/projectWorks";
import { ProjectPlaces } from "./ProjectPlaces";
import { ProjectAcceptances } from "./ProjectAcceptances";
import { ProjectAllowances } from "./ProjectAllowances";
import type { IState } from "../../store/modules";
import { ObjectStatusId } from "../../interfaces/objectStatuses/IObjectStatus";
import { useAcceptancesQuery } from "../../queries/acceptances";

export const Project = () => {
  const { Content } = Layout;
  const dispatch = useDispatch();
  const [modalVisible, setModalVisible] = React.useState(false);
  const [editingRecord, setEditingRecord] =
    React.useState<IProjectWorksListColumn | null>(null);
  const currentRole = useSelector(getCurrentRole);
  const { usersMap } = useUsersMap();
  const { objectsMap } = useObjectsMap();
  const [importMode, setImportMode] = React.useState(false);
  const [aiImportMode, setAiImportMode] = React.useState(false);
  const routeParams = useParams();
  const navigate = useNavigate();
  const notificationApi = React.useContext(NotificationContext);
  const projectId = routeParams.projectId;
  const {
    data: projectData,
    isPending: isProjectPending,
    isFetching: isProjectFetching,
  } = useProjectQuery(projectId, { enabled: Boolean(projectId) });
  const {
    projectWorks,
    isPending: isProjectWorksPending,
    isFetching: isProjectWorksFetching,
  } = useProjectWorksMap(projectId, { enabled: Boolean(projectId) });
  const deleteProjectMutation = useDeleteProjectMutation();
  const updateProjectStatusMutation = useUpdateProjectStatusMutation();
  const { data: projectStatuses = [], isPending: isProjectStatusesPending } =
    useProjectStatusesQuery();
  const updateProjectWorkMutation = useUpdateProjectWorkMutation();
  const deleteProjectWorkMutation = useDeleteProjectWorkMutation();
  const { data: acceptances = [], isPending: isAcceptancesPending } =
    useAcceptancesQuery(projectId ?? "");

  const currentUserId = useSelector(getCurrentUserId);
  const isProjectLoading = isProjectPending || isProjectFetching;
  const projectWorksLoading = isProjectWorksPending || isProjectWorksFetching;
  const projectWorksList = projectWorks ?? [];
  const projectWorksData: IProjectWorksListColumn[] = React.useMemo(
    () =>
      projectWorksList.map((doc) => ({
        ...doc,
        key: doc.project_work_id,
      })),
    [projectWorksList],
  );
  const projectFiltersKey = projectId ?? "unknown";
  const projectWorksFilters = useSelector((state: IState) => {
    const filtersByProject =
      state.settings.projectWorksSettings.filtersByProject;
    return (
      filtersByProject[projectFiltersKey] ?? defaultProjectWorksFiltersState
    );
  });

  const handleProjectWorksFiltersChange = React.useCallback(
    (nextFilters: IProjectWorksFiltersState) => {
      dispatch(
        saveProjectWorksFiltersState({
          projectId: projectFiltersKey,
          filters: nextFilters,
        }),
      );
    },
    [dispatch, projectFiltersKey],
  );

  const workOptions = React.useMemo(() => {
    const worksById = new Map<string, string>();

    projectWorksData.forEach((projectWork) => {
      const workInfo = projectWork.work_info;
      if (workInfo?.id && !worksById.has(workInfo.id)) {
        worksById.set(workInfo.id, workInfo.name);
      }
    });

    return Array.from(worksById, ([value, label]) => ({ value, label })).sort(
      (a, b) =>
        a.label.localeCompare(b.label, undefined, { sensitivity: "base" }),
    );
  }, [projectWorksData]);

  const filteredProjectWorksData: IProjectWorksListColumn[] =
    React.useMemo(() => {
      const searchValue = projectWorksFilters.search.trim().toLowerCase();

      const filtered = projectWorksData.filter((item) => {
        const name = item.project_work_name?.toLowerCase() ?? "";
        const workName = item.work_info?.name?.toLowerCase() ?? "";
        const matchesSearch = searchValue
          ? name.includes(searchValue) || workName.includes(searchValue)
          : true;
        const matchesWork = projectWorksFilters.workId
          ? item.work === projectWorksFilters.workId
          : true;
        const matchesSigned =
          projectWorksFilters.signed === "all"
            ? true
            : projectWorksFilters.signed === "signed"
              ? item.signed
              : !item.signed;

        return matchesSearch && matchesWork && matchesSigned;
      });

      const direction = projectWorksFilters.sortOrder === "ascend" ? 1 : -1;
      const compareText = (a: string, b: string) =>
        a.localeCompare(b, undefined, { sensitivity: "base" }) * direction;

      return filtered.sort((a, b) => {
        switch (projectWorksFilters.sortField) {
          case "quantity":
            return (
              (Number(a.quantity ?? 0) - Number(b.quantity ?? 0)) * direction
            );
          case "name":
          default:
            return compareText(
              a.project_work_name ?? "",
              b.project_work_name ?? "",
            );
        }
      });
    }, [projectWorksData, projectWorksFilters]);

  const isAdmin = currentRole === RoleId.ADMIN;
  const canViewPayrollPlan = isAdmin || currentRole === RoleId.MANAGER;
  const object = projectData ? objectsMap[projectData.object] : undefined;
  const isObjectActive = object?.status === ObjectStatusId.ACTIVE;
  const isObjectWaiting = object?.status === ObjectStatusId.WAITING;
  const isProjectClosed = React.useMemo(
    () =>
      projectData?.status === "Закрыто" ||
      projectStatuses.some(
        (status) =>
          status.value === projectData?.status && status.label === "Закрыто",
      ),
    [projectData?.status, projectStatuses],
  );
  const canManageProject =
    Boolean(
      projectData?.project_leader &&
        currentRole === RoleId.PROJECT_LEADER &&
        currentUserId === projectData.project_leader,
    ) ||
    currentRole === RoleId.MANAGER ||
    isAdmin;
  const canEdit = canManageProject && (!isProjectClosed || isAdmin);
  const canDelete = isAdmin;
  // Keep the control visible for every role that may manage specification
  // statuses. Restrictions on a particular transition are shown on its option.
  const canManageProjectStatus = currentRole === RoleId.MANAGER || isAdmin;
  const canCloseProject =
    !isAcceptancesPending &&
    acceptances.every((acceptance) => acceptance.status === "documents_signed");
  const isClosingProjectStatus = React.useCallback(
    (status: string) =>
      projectStatuses.some(
        (projectStatus) =>
          projectStatus.value === status && projectStatus.label === "Закрыто",
      ),
    [projectStatuses],
  );
  const projectStatusOptions = React.useMemo(() => {
    const currentStatus = projectStatuses.find(
      (status) => status.value === projectData?.status,
    );
    const adjacentStatusLabels: Record<string, string[]> = {
      "На согласовании": ["В работе"],
      "В работе": ["На согласовании", "Работы выполнены"],
      "Работы выполнены": ["В работе", "Закрыто"],
      Закрыто: ["Работы выполнены"],
    };
    const allowedLabels = new Set(
      adjacentStatusLabels[currentStatus?.label ?? ""] ?? [],
    );

    return projectStatuses.map((status) => {
      let disabledReason: string | undefined;

      if (status.value === projectData?.status) {
        disabledReason = "Это текущий статус спецификации.";
      } else if (!isObjectActive) {
        disabledReason =
          "Статусы спецификации можно менять только у действующего объекта.";
      } else if (isProjectClosed && !isAdmin) {
        disabledReason =
          "Вернуть спецификацию из статуса «Закрыто» может только администратор.";
      } else if (!allowedLabels.has(status.label)) {
        disabledReason =
          "Статус можно изменить только на один шаг вперёд или назад.";
      } else if (status.label === "Закрыто" && !canCloseProject) {
        disabledReason =
          "Все приёмки работ должны иметь статус «Документы подписаны».";
      }

      return {
        ...status,
        disabled: Boolean(disabledReason),
        label: disabledReason ? (
          <Tooltip title={disabledReason}>
            <span>{status.label}</span>
          </Tooltip>
        ) : (
          status.label
        ),
      };
    });
  }, [
    projectData?.status,
    projectStatuses,
    canCloseProject,
    isObjectActive,
    isProjectClosed,
    isAdmin,
  ]);

  const handleSignedChange = React.useCallback(
    async (record: IProjectWorksListColumn, checked: boolean) => {
      if (!projectData?.project_id) return;
      try {
        await updateProjectWorkMutation.mutateAsync({
          projectWorkId: record.project_work_id,
          payload: {
            project: projectData.project_id,
            project_work_name: record.project_work_name,
            work: record.work,
            quantity: Number(record.quantity),
            ...(record.price === undefined || record.price === null
              ? {}
              : { price: Number(record.price) }),
            signed: checked,
          },
        });
      } catch (error) {
        const description =
          error instanceof Error
            ? error.message
            : "Не удалось обновить работу спецификации";
        notificationApi?.error({
          message: "Ошибка",
          description,
          placement: "bottomRight",
          duration: 2,
        });
      }
    },
    [projectData, updateProjectWorkMutation, notificationApi],
  );

  const handleAdd = () => {
    setEditingRecord(null);
    setModalVisible(true);
  };

  const handleEdit = (record: IProjectWorksListColumn) => {
    setEditingRecord(record);
    setModalVisible(true);
  };

  const handleDelete = React.useCallback(
    async (projectWorkId: string) => {
      if (!projectData?.project_id) return;
      try {
        await deleteProjectWorkMutation.mutateAsync({
          projectWorkId,
          projectId: projectData.project_id,
        });
        notificationApi?.success({
          message: "Удалено",
          description: "Работа удалена из спецификации",
          placement: "bottomRight",
          duration: 2,
        });
      } catch (error) {
        const errorMessage = getApiErrorMessage(
          error,
          "Не удалось удалить работу спецификации",
        );
        const description = /project material.*linked to it/i.test(errorMessage)
          ? "Сначала отвяжите материалы от работы"
          : errorMessage;
        notificationApi?.error({
          message: "Ошибка",
          description,
          placement: "bottomRight",
          duration: 2,
        });
      }
    },
    [projectData, deleteProjectWorkMutation, notificationApi],
  );

  const handleDeleteProject = React.useCallback(async () => {
    if (!projectData?.project_id) return;
    try {
      await deleteProjectMutation.mutateAsync(projectData.project_id);
      notificationApi?.success({
        message: "Удалено",
        description: "Спецификация удалена",
        placement: "bottomRight",
        duration: 2,
      });
      navigate("/projects");
    } catch (error) {
      const description =
        error instanceof Error
          ? error.message
          : "Не удалось удалить спецификацию";
      notificationApi?.error({
        message: "Ошибка",
        description,
        placement: "bottomRight",
        duration: 2,
      });
    }
  }, [projectData, deleteProjectMutation, notificationApi, navigate]);

  const handleStatusChange = React.useCallback(
    async (status: string) => {
      if (!projectData?.project_id) return;
      if (isClosingProjectStatus(status) && !canCloseProject) {
        notificationApi?.error({
          message: "Нельзя закрыть спецификацию",
          description:
            "Все приёмки работ должны иметь статус «Документы подписаны».",
          placement: "bottomRight",
          duration: 2,
        });
        return;
      }

      try {
        await updateProjectStatusMutation.mutateAsync({
          projectId: projectData.project_id,
          status,
        });
        notificationApi?.success({
          message: "Успешно",
          description: "Статус спецификации изменён",
          placement: "bottomRight",
          duration: 2,
        });
      } catch (error) {
        const description =
          error instanceof Error
            ? error.message
            : "Не удалось изменить статус спецификации";
        notificationApi?.error({
          message: "Ошибка",
          description,
          placement: "bottomRight",
          duration: 2,
        });
      }
    },
    [
      projectData,
      updateProjectStatusMutation,
      notificationApi,
      isClosingProjectStatus,
      canCloseProject,
    ],
  );

  const handleModalCancel = () => {
    setModalVisible(false);
    setEditingRecord(null);
  };

  const handleModalSave = () => {
    setModalVisible(false);
    setEditingRecord(null);
  };

  const mobile = isMobile();

  const columns = [
    {
      title: "Наименование",
      dataIndex: "project_work_name",
      key: "project_work_name",
    },
    {
      title: "Работа",
      dataIndex: "work",
      key: "work",
      render: (value: string, record: IProjectWorksListColumn) =>
        record.work_info?.name ?? value,
    },
    {
      title: "Цена",
      dataIndex: "price",
      key: "price",
      width: "130px",
      render: (value?: number) =>
        value === undefined || value === null ? "—" : formatNumber(value),
    },
    {
      title: "Количество",
      dataIndex: "quantity",
      key: "quantity",
      width: "100px",
    },
    {
      title: "Сумма",
      dataIndex: "summ",
      key: "summ",
      width: "130px",
      render: (value?: number) =>
        value === undefined || value === null ? "—" : formatNumber(value),
    },
    {
      title: "Согласовано",
      dataIndex: "signed",
      key: "signed",
      width: "80px",
      render: (value: boolean, record: IProjectWorksListColumn) => (
        <Checkbox
          checked={value}
          onChange={(e) => handleSignedChange(record, e.target.checked)}
          disabled={!canEdit}
        />
      ),
    },
    ...(canEdit
      ? [
          {
            title: "Действия",
            dataIndex: "operation",
            width: mobile ? undefined : "116px",
            render: (_: string, record: IProjectWorksListColumn) => (
              <Space>
                <Button
                  disabled={
                    currentRole === RoleId.PROJECT_LEADER && record.signed
                  }
                  icon={<EditTwoTone twoToneColor="#e40808" />}
                  type="link"
                  onClick={() => handleEdit(record)}
                />
                <Popconfirm
                  title="Удалить?"
                  onConfirm={() => handleDelete(record.project_work_id)}
                >
                  <Button
                    disabled={
                      currentRole === RoleId.PROJECT_LEADER && record.signed
                    }
                    icon={<DeleteTwoTone twoToneColor="#e40808" />}
                    type="link"
                  />
                </Popconfirm>
              </Space>
            ),
          },
        ]
      : []),
  ];

  const isLoading = projectWorksLoading;
  const objectLink = projectData
    ? `/objects/${projectData.object}`
    : "/objects";
  const isLoaded =
    !isProjectLoading &&
    Boolean(projectData && projectId === projectData.project_id);

  return (
    <>
      <Breadcrumb
        className="breadcrumb"
        items={[
          { title: <Link to="/home">Главная</Link> },
          { title: <Link to="/objects">Объекты</Link> },
          { title: <Link to={objectLink}>{object?.name}</Link> },
          { title: projectData?.name || "Проект" },
        ]}
      />
      {isLoaded &&
      projectData &&
      routeParams.projectId === projectData.project_id ? (
        <Content className="project__content">
          <Title level={3}>{projectData.name}</Title>
          <Space
            direction={mobile ? "vertical" : "horizontal"}
            size="small"
            className="project__header-actions"
          >
            {canEdit && <EditableProjectDialog project={projectData} />}
            {canDelete && (
              <DeleteProjectDialog
                onDelete={handleDeleteProject}
                name={projectData.name}
              />
            )}
          </Space>
          <Card className="project__card">
            <p>Наименование: {projectData.name}</p>
            <p>Объект: {objectsMap[projectData.object]?.name}</p>
            <p>Прораб: {usersMap[projectData.project_leader]?.name}</p>
            {canViewPayrollPlan && (
              <p>
                Плановый ФОТ:{" "}
                {projectData.payroll_plan == null
                  ? "—"
                  : formatNumber(projectData.payroll_plan)}
              </p>
            )}
            <p>
              Статус:{" "}
              {canManageProjectStatus ? (
                <Select
                  value={projectData.status}
                  options={projectStatusOptions}
                  loading={isProjectStatusesPending}
                  disabled={
                    isProjectStatusesPending ||
                    updateProjectStatusMutation.isPending
                  }
                  onChange={handleStatusChange}
                  className="project__status-select"
                />
              ) : (
                projectStatuses.find(
                  (status) => status.value === projectData.status,
                )?.label ??
                projectData.status ??
                "—"
              )}
            </p>
          </Card>

          {importMode ? (
            <ImportProjectWorks
              project={projectData}
              close={() => {
                setImportMode(false);
              }}
            />
          ) : aiImportMode ? (
            <ImportProjectSpecification
              project={projectData}
              close={() => {
                setAiImportMode(false);
              }}
            />
          ) : (
            <>
              {canEdit && (
                <Space
                  direction={mobile ? "vertical" : "horizontal"}
                  className="project__actions"
                >
                  <Button onClick={handleAdd} type="primary">
                    Добавить запись в спецификацию
                  </Button>
                  <Button
                    loading={projectWorksLoading}
                    onClick={() => {
                      setImportMode(true);
                    }}
                    type="default"
                  >
                    Загрузить
                  </Button>
                  <Button
                    onClick={() => {
                      setAiImportMode(true);
                    }}
                    type="default"
                  >
                    Загрузить с ИИ
                  </Button>
                </Space>
              )}

              <ProjectWorksFilters
                filtersState={projectWorksFilters}
                onFiltersChange={handleProjectWorksFiltersChange}
                workOptions={workOptions}
              />
              {mobile ? (
                <Spin spinning={isLoading}>
                  <div className="project__work-cards">
                    {filteredProjectWorksData.length ? (
                      filteredProjectWorksData.map((record) => {
                        const actionsDisabled =
                          currentRole === RoleId.PROJECT_LEADER &&
                          record.signed;

                        return (
                          <article
                            className="project__work-card"
                            key={record.project_work_id}
                          >
                            <div className="project__work-card-heading">
                              <div className="project__work-card-names">
                                <strong>
                                  {record.project_work_name || "—"}
                                </strong>
                                <span>
                                  {record.work_info?.name ?? record.work ?? "—"}
                                </span>
                              </div>
                              {canEdit && (
                                <Dropdown
                                  trigger={["click"]}
                                  menu={{
                                    items: [
                                      {
                                        key: "edit",
                                        label: "Редактировать",
                                        disabled: actionsDisabled,
                                      },
                                      {
                                        key: "delete",
                                        label: "Удалить",
                                        danger: true,
                                        disabled: actionsDisabled,
                                      },
                                    ],
                                    onClick: ({ key }) => {
                                      if (key === "edit") handleEdit(record);
                                      if (key === "delete") {
                                        Modal.confirm({
                                          title: "Удалить запись?",
                                          okText: "Удалить",
                                          cancelText: "Отмена",
                                          okButtonProps: { danger: true },
                                          onOk: () =>
                                            handleDelete(
                                              record.project_work_id,
                                            ),
                                        });
                                      }
                                    },
                                  }}
                                >
                                  <Button
                                    type="text"
                                    aria-label="Действия с работой"
                                    icon={<MoreOutlined />}
                                  />
                                </Dropdown>
                              )}
                            </div>
                            <div className="project__work-card-details">
                              <span>
                                Цена:{" "}
                                {record.price == null
                                  ? "—"
                                  : formatNumber(record.price)}
                              </span>
                              <span>
                                Количество:{" "}
                                {formatNumber(Number(record.quantity ?? 0))}
                              </span>
                              <span>
                                Сумма:{" "}
                                {record.summ == null
                                  ? "—"
                                  : formatNumber(record.summ)}
                              </span>
                            </div>
                            <label className="project__work-card-signed">
                              <Checkbox
                                checked={Boolean(record.signed)}
                                disabled={!canEdit}
                                onChange={(event) =>
                                  handleSignedChange(
                                    record,
                                    event.target.checked,
                                  )
                                }
                              />
                              Согласовано
                            </label>
                          </article>
                        );
                      })
                    ) : (
                      <div className="project__work-cards-empty">
                        {isLoading ? null : "Нет записей по выбранным условиям"}
                      </div>
                    )}
                  </div>
                </Spin>
              ) : (
                <Table
                  bordered
                  pagination={false}
                  dataSource={filteredProjectWorksData}
                  columns={columns}
                  loading={isLoading}
                  className="project__table"
                />
              )}
            </>
          )}
          {currentRole !== RoleId.USER && (
            <ProjectPlaces
              projectId={projectData.project_id}
              objectId={projectData.object}
              canAdd={canEdit}
              canDelete={isAdmin}
            />
          )}
          {canManageProject && (
            <ProjectAllowances
              projectId={projectData.project_id}
              canManage={canEdit}
            />
          )}
          {(isAdmin ||
            currentRole === RoleId.MANAGER ||
            (currentRole === RoleId.PROJECT_LEADER &&
              currentUserId === projectData.project_leader)) && (
            <ProjectAcceptances
              projectId={projectData.project_id}
              canManage={
                (currentRole === RoleId.MANAGER || isAdmin) &&
                (!isProjectClosed || isAdmin)
              }
              canCreate={
                (currentRole === RoleId.MANAGER || isAdmin) &&
                (!isProjectClosed || isAdmin) &&
                !isObjectWaiting
              }
              canManageSigned={isAdmin}
            />
          )}
          <section className="project__materials-section">
            <Title level={4} className="project__section-title">
              Материалы
            </Title>
            <ProjectMaterialsTable
              projectId={projectData.project_id}
              canManage={canEdit}
            />
          </section>

          <EditableProjectWorkDialog
            visible={modalVisible}
            onCancel={handleModalCancel}
            onSave={handleModalSave}
            initialValues={editingRecord}
            projectId={projectData?.project_id ?? ""}
            isEditing={!!editingRecord}
          />
        </Content>
      ) : (
        <Spin spinning={isProjectLoading || projectWorksLoading} />
      )}
    </>
  );
};

import * as React from "react";
import {
  Button,
  Dropdown,
  Form,
  Input,
  InputNumber,
  Modal,
  Typography,
  Popconfirm,
  Space,
  Table,
} from "antd";
import {
  DeleteTwoTone,
  EditTwoTone,
  MoreOutlined,
  PlusCircleTwoTone,
} from "@ant-design/icons";
import { isMobile } from "../../utils/isMobile";
import { AsyncSelect } from "../../components/AsyncSelect";
import type { IProjectMaterialsListColumn } from "../../interfaces/projectMaterials/IProjectMaterialsList";
import type { IMaterialsList } from "../../interfaces/materials/IMaterialsList";
import type { IProjectWorksList } from "../../interfaces/projectWorks/IProjectWorksList";
import {
  useCreateProjectMaterialMutation,
  useDeleteProjectMaterialMutation,
  useProjectMaterialsQuery,
  useUpdateProjectMaterialMutation,
} from "../../queries/projectMaterials";
import { materialsKeys, useMaterialsQuery } from "../../queries/materials";
import {
  projectWorksKeys,
  useProjectWorksSelectPageFetcher,
} from "../../queries/projectWorks";
import { NotificationContext } from "../../contexts/NotificationContext";
import { formatNumber } from "../../utils/formatNumber";
import "./ProjectMaterialsTable.less";

interface ProjectMaterialsTableProps {
  projectId: string;
  canManage: boolean;
}

export const ProjectMaterialsTable = ({
  projectId,
  canManage,
}: ProjectMaterialsTableProps) => {
  const [form] = Form.useForm<{
    material: string;
    project_material_name: string;
    quantity: number;
    price: number;
    project_work?: string | null;
  }>();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [editingRecord, setEditingRecord] =
    React.useState<IProjectMaterialsListColumn | null>(null);
  const notificationApi = React.useContext(NotificationContext);

  const {
    data: projectMaterials = [],
    isPending,
    isFetching,
  } = useProjectMaterialsQuery(projectId, { enabled: Boolean(projectId) });
  const { fetchPage: fetchMaterialsPage } = useMaterialsQuery();
  const getMaterialOption = React.useCallback(
    (material: IMaterialsList) => ({
      value: material.material_id!,
      label: material.name,
      title: material.name,
    }),
    [],
  );
  const fetchProjectWorksPage = useProjectWorksSelectPageFetcher(projectId);
  const getProjectWorkOption = React.useCallback(
    (work: IProjectWorksList) => ({
      value: work.project_work_id!,
      label: work.project_work_name,
      title: work.project_work_name,
    }),
    [],
  );
  const createProjectMaterialMutation = useCreateProjectMaterialMutation();
  const updateProjectMaterialMutation = useUpdateProjectMaterialMutation();
  const deleteProjectMaterialMutation = useDeleteProjectMaterialMutation();

  const projectMaterialsData: IProjectMaterialsListColumn[] = React.useMemo(
    () =>
      (projectMaterials ?? []).map((doc) => ({
        ...doc,
        key:
          doc.project_material_id ??
          `${doc.project}-${doc.material}-${doc.project_work ?? "manual"}`,
      })),
    [projectMaterials],
  );
  const totalMaterialsSum = React.useMemo(
    () =>
      projectMaterialsData.reduce((total, material) => {
        const sum =
          typeof material.summ === "number"
            ? material.summ
            : typeof material.price === "number"
              ? material.quantity * material.price
              : 0;
        return total + sum;
      }, 0),
    [projectMaterialsData],
  );

  const openCreateModal = () => {
    if (!projectId) return;
    setEditingRecord(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEditModal = (record: IProjectMaterialsListColumn) => {
    setEditingRecord(record);
    form.setFieldsValue({
      material: record.material,
      project_material_name: record.project_material_name,
      quantity: Number(record.quantity ?? 0),
      price: Number(record.price ?? 0),
      project_work:
        record.project_work ??
        record.project_work_info?.project_work_id ??
        null,
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingRecord(null);
    form.resetFields();
  };

  const save = async () => {
    try {
      const projectWorkWasTouched = form.isFieldTouched("project_work");
      const rowData = await form.validateFields();
      if (!projectId) {
        throw new Error("Не удалось определить спецификацию");
      }
      if (!rowData.material) {
        throw new Error("Не удалось определить материал");
      }

      setSaving(true);
      if (editingRecord) {
        if (!editingRecord.project_material_id) {
          throw new Error("Не удалось определить запись");
        }
        const payload = {
          project: projectId,
          material: rowData.material,
          project_material_name: rowData.project_material_name,
          quantity: Number(rowData.quantity),
          price: Number(rowData.price),
          ...(projectWorkWasTouched
            ? { project_work: rowData.project_work ?? null }
            : {}),
        };
        await updateProjectMaterialMutation.mutateAsync({
          projectMaterialId: editingRecord.project_material_id,
          payload,
        });
        notificationApi?.success({
          message: "Успешно",
          description: "Запись обновлена",
          placement: "bottomRight",
          duration: 2,
        });
      } else {
        await createProjectMaterialMutation.mutateAsync({
          project: projectId,
          material: rowData.material,
          project_material_name: rowData.project_material_name,
          quantity: Number(rowData.quantity),
          price: Number(rowData.price),
          project_work: rowData.project_work ?? null,
        });
        notificationApi?.success({
          message: "Успешно",
          description: "Запись добавлена",
          placement: "bottomRight",
          duration: 2,
        });
      }
      closeModal();
    } catch (errInfo) {
      const description =
        errInfo instanceof Error
          ? errInfo.message
          : "Не удалось сохранить запись";
      notificationApi?.error({
        message: "Ошибка",
        description,
        placement: "bottomRight",
        duration: 2,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProjectMaterial = async (projectMaterialId?: string) => {
    if (!projectId || !projectMaterialId) return;
    try {
      await deleteProjectMaterialMutation.mutateAsync({
        projectMaterialId,
        projectId,
      });
      notificationApi?.success({
        message: "Удалено",
        description: "Запись удалена",
        placement: "bottomRight",
        duration: 2,
      });
    } catch (error) {
      const description =
        error instanceof Error ? error.message : "Не удалось удалить запись";
      notificationApi?.error({
        message: "Ошибка",
        description,
        placement: "bottomRight",
        duration: 2,
      });
    }
  };

  const columns = [
    {
      title: "Материал",
      dataIndex: "material",
      key: "material",
      render: (value: string, record: IProjectMaterialsListColumn) =>
        record.material_info?.name ?? value,
    },
    {
      title: "Наименование в спецификации",
      dataIndex: "project_material_name",
      key: "project_material_name",
      render: (value: string | undefined) => value ?? "—",
    },
    {
      title: "Количество",
      dataIndex: "quantity",
      key: "quantity",
    },
    {
      title: "Сметная стоимость, ₽/шт.",
      dataIndex: "price",
      key: "price",
      render: (value?: number) =>
        typeof value === "number" ? formatNumber(value) : "—",
    },
    {
      title: "Итого",
      dataIndex: "summ",
      key: "summ",
      render: (
        value: number | undefined,
        record: IProjectMaterialsListColumn,
      ) => {
        const sum =
          typeof value === "number"
            ? value
            : typeof record.price === "number"
              ? record.quantity * record.price
              : undefined;
        return typeof sum === "number" ? formatNumber(sum) : "—";
      },
    },
    {
      title: "Работа",
      dataIndex: "project_work",
      key: "project_work",
      render: (value: string | null, record: IProjectMaterialsListColumn) => {
        if (!value) {
          return "-";
        }
        return record.project_work_info?.project_work_name ?? "—";
      },
    },
    {
      title: "Действия",
      dataIndex: "operation",
      hidden: !canManage,
      width: isMobile() ? undefined : "116px",
      render: (_: string, record: IProjectMaterialsListColumn) => {
        return (
          <Space>
            <Button
              icon={<EditTwoTone twoToneColor="#e40808" />}
              type="link"
              onClick={() => openEditModal(record)}
            />
            <Popconfirm
              title="Удалить?"
              onConfirm={() =>
                handleDeleteProjectMaterial(record.project_material_id)
              }
            >
              <Button
                icon={<DeleteTwoTone twoToneColor="#e40808" />}
                type="link"
              />
            </Popconfirm>
          </Space>
        );
      },
    },
  ];
  const tableColumns = canManage
    ? columns
    : columns.filter((col) => !col.hidden);
  const mobile = isMobile();

  return (
    <>
      {canManage && (
        <Button
          onClick={openCreateModal}
          type="default"
          icon={<PlusCircleTwoTone twoToneColor="#ff1616" />}
          className="project-materials__add-button"
        >
          Добавить материал
        </Button>
      )}

      {mobile ? (
        <div className="project-materials__mobile-list">
          {isPending || isFetching ? (
            <div className="project-materials__mobile-state">Загрузка…</div>
          ) : projectMaterialsData.length === 0 ? (
            <div className="project-materials__mobile-state">
              Материалов пока нет
            </div>
          ) : (
            projectMaterialsData.map((record) => {
              const materialName =
                record.material_info?.name ?? record.material;
              const total =
                typeof record.summ === "number"
                  ? record.summ
                  : typeof record.price === "number"
                    ? record.quantity * record.price
                    : undefined;

              return (
                <article
                  className="project-materials__mobile-item"
                  key={record.key}
                >
                  <div className="project-materials__mobile-heading">
                    <div className="project-materials__mobile-names">
                      <Typography.Text strong>{materialName}</Typography.Text>
                      <Typography.Text type="secondary">
                        {record.project_material_name || "—"}
                      </Typography.Text>
                    </div>
                    {canManage && (
                      <Dropdown
                        trigger={["click"]}
                        menu={{
                          items: [
                            { key: "edit", label: "Редактировать" },
                            { key: "delete", label: "Удалить", danger: true },
                          ],
                          onClick: ({ key }) => {
                            if (key === "edit") openEditModal(record);
                            if (key === "delete") {
                              Modal.confirm({
                                title: "Удалить материал?",
                                okText: "Удалить",
                                cancelText: "Отмена",
                                okButtonProps: { danger: true },
                                onOk: () =>
                                  handleDeleteProjectMaterial(
                                    record.project_material_id,
                                  ),
                              });
                            }
                          },
                        }}
                      >
                        <Button
                          type="text"
                          aria-label="Действия с материалом"
                          icon={<MoreOutlined />}
                        />
                      </Dropdown>
                    )}
                  </div>
                  <div className="project-materials__mobile-details">
                    <span>
                      Количество: {formatNumber(Number(record.quantity ?? 0))}
                    </span>
                    <span>
                      Стоимость:{" "}
                      {record.price == null ? "—" : formatNumber(record.price)}
                    </span>
                    <span>
                      Итого: {total == null ? "—" : formatNumber(total)}
                    </span>
                    <span>
                      Работа:{" "}
                      {record.project_work
                        ? record.project_work_info?.project_work_name ?? "—"
                        : "—"}
                    </span>
                  </div>
                </article>
              );
            })
          )}
          <div className="project-materials__mobile-total">
            <span>Итого по материалам</span>
            <strong>{formatNumber(totalMaterialsSum)}</strong>
          </div>
        </div>
      ) : (
        <Table
          pagination={false}
          bordered
          dataSource={projectMaterialsData}
          columns={tableColumns}
          loading={isPending || isFetching}
          className="project__materials-table"
          summary={() => (
            <Table.Summary>
              <Table.Summary.Row>
                <Table.Summary.Cell index={0} colSpan={4}>
                  Итого
                </Table.Summary.Cell>
                <Table.Summary.Cell index={4}>
                  {formatNumber(totalMaterialsSum)}
                </Table.Summary.Cell>
                <Table.Summary.Cell index={5} colSpan={canManage ? 2 : 1} />
              </Table.Summary.Row>
            </Table.Summary>
          )}
        />
      )}
      <Modal
        title={
          editingRecord ? "Редактирование материала" : "Добавление материала"
        }
        open={modalOpen}
        onOk={save}
        onCancel={closeModal}
        confirmLoading={saving}
        okText="Сохранить"
        cancelText="Отмена"
      >
        <Form form={form} layout="vertical">
          <Form.Item
            label="Материал"
            name="material"
            rules={[{ required: true, message: "Выберите материал" }]}
          >
            <AsyncSelect<IMaterialsList>
              queryKey={materialsKeys.list()}
              fetchPage={fetchMaterialsPage}
              getOption={getMaterialOption}
              selectedOptions={
                editingRecord
                  ? {
                      value: editingRecord.material,
                      label:
                        editingRecord.material_info?.name ??
                        editingRecord.material,
                    }
                  : undefined
              }
              pageSize={100}
              placeholder="Выберите материал"
            />
          </Form.Item>
          <Form.Item label="Работа" name="project_work">
            <AsyncSelect<IProjectWorksList>
              queryKey={projectWorksKeys.listByProject(projectId)}
              fetchPage={fetchProjectWorksPage}
              getOption={getProjectWorkOption}
              selectedOptions={
                editingRecord?.project_work
                  ? {
                      value: editingRecord.project_work,
                      label:
                        editingRecord.project_work_info?.project_work_name ??
                        editingRecord.project_work,
                    }
                  : undefined
              }
              pageSize={100}
              placeholder="Выберите работу"
              allowClear
            />
          </Form.Item>
          <Form.Item
            label="Наименование в спецификации"
            name="project_material_name"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Введите наименование",
              },
            ]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            label="Количество"
            name="quantity"
            rules={[
              {
                validator: (_, value) =>
                  typeof value === "number" && value > 0
                    ? Promise.resolve()
                    : Promise.reject(
                        new Error("Укажите количество больше нуля"),
                      ),
              },
            ]}
          >
            <InputNumber min={0} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item
            label="Сметная стоимость, ₽/шт."
            name="price"
            rules={[
              {
                validator: (_, value) =>
                  typeof value === "number" && value >= 0
                    ? Promise.resolve()
                    : Promise.reject(new Error("Укажите сметную стоимость")),
              },
            ]}
          >
            <InputNumber min={0} style={{ width: "100%" }} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

import * as React from "react";
import {
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
} from "antd";
import {
  DeleteTwoTone,
  EditTwoTone,
  PlusCircleTwoTone,
} from "@ant-design/icons";
import { isMobile } from "../../utils/isMobile";
import type { IProjectMaterialsListColumn } from "../../interfaces/projectMaterials/IProjectMaterialsList";
import {
  useCreateProjectMaterialMutation,
  useDeleteProjectMaterialMutation,
  useProjectMaterialsQuery,
  useUpdateProjectMaterialMutation,
} from "../../queries/projectMaterials";
import { useMaterialsMap } from "../../queries/materials";
import { useProjectWorksQuery } from "../../queries/projectWorks";
import { NotificationContext } from "../../contexts/NotificationContext";
import { selectFilterHandler } from "../../utils/selectFilterHandler";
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
  const { materials, materialsMap } = useMaterialsMap();
  const projectWorksQuery = useProjectWorksQuery(projectId, {
    enabled: Boolean(projectId),
  });
  const projectWorkOptions = React.useMemo(
    () =>
      (projectWorksQuery.data ?? []).flatMap((work) =>
        work.project_work_id
          ? [{ label: work.project_work_name, value: work.project_work_id }]
          : [],
      ),
    [projectWorksQuery.data],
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

  const materialsOptions = React.useMemo(
    () =>
      materials
        .filter((material) => Boolean(material.material_id))
        .map((material) => ({
          label: material.name,
          value: material.material_id as string,
          deleted: material.deleted,
        })),
    [materials],
  );

  const selectableMaterialsOptions = React.useMemo(
    () => materialsOptions.filter((option) => !option.deleted),
    [materialsOptions],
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
        record.material_info?.name ?? materialsMap[value]?.name ?? value,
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

      <Table
        pagination={false}
        bordered={!isMobile()}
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
            <Select
              showSearch
              filterOption={selectFilterHandler}
              options={selectableMaterialsOptions}
            />
          </Form.Item>
          <Form.Item
            label="Работа"
            name="project_work"
            extra={
              projectWorksQuery.isError
                ? "Не удалось загрузить работы спецификации"
                : undefined
            }
          >
            <Select
              allowClear
              showSearch
              placeholder="Не выбрана"
              filterOption={selectFilterHandler}
              options={projectWorkOptions}
              loading={
                projectWorksQuery.isPending || projectWorksQuery.isFetching
              }
              disabled={projectWorksQuery.isError}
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

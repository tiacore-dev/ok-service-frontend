import React from "react";
import {
  Alert,
  Form,
  InputNumber,
  Modal,
  Space,
  Table,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { IShiftReportDetail } from "../../interfaces/shiftReportDetails/IShiftReportDetail";
import type { IProjectMaterialsList } from "../../interfaces/projectMaterials/IProjectMaterialsList";
import type { IProjectWorksList } from "../../interfaces/projectWorks/IProjectWorksList";
import { AsyncSelect } from "../../components/AsyncSelect";
import type {
  AsyncSelectOption,
  AsyncSelectPage,
  AsyncSelectPageParams,
} from "../../components/AsyncSelect";
import { useProjectWorkMaterialsQuery } from "../../queries/projectMaterials";
import "./EditableShiftReportDetailDialog.less";

interface ShiftReportDetailFormValues {
  project_work: string;
  quantity: number;
}

interface ShiftReportMaterialConsumption {
  project_material: string;
  quantity: number;
}

export interface SubmittedShiftReportDetail
  extends ShiftReportDetailFormValues {
  materials: ShiftReportMaterialConsumption[];
}

interface EditableShiftReportDetailDialogProps {
  visible: boolean;
  projectId: string;
  onCancel: () => void;
  onSave: (values: SubmittedShiftReportDetail) => void;
  initialValues?: Partial<IShiftReportDetail>;
  projectWorksQueryKey: readonly unknown[];
  fetchProjectWorksPage: (
    params: AsyncSelectPageParams,
  ) => Promise<AsyncSelectPage<IProjectWorksList>>;
  getProjectWorkOption: (projectWork: IProjectWorksList) => AsyncSelectOption;
  selectedProjectWorkOption?: AsyncSelectOption;
  loading?: boolean;
  optionsLoading?: boolean;
  optionsError?: string;
  saveError?: string;
  onValuesChange?: () => void;
  validateSelection?: (values: {
    project_work: string;
    quantity: number;
  }) => string | undefined;
}

export const EditableShiftReportDetailDialog: React.FC<
  EditableShiftReportDetailDialogProps
> = ({
  visible,
  projectId,
  onCancel,
  onSave,
  initialValues,
  projectWorksQueryKey,
  fetchProjectWorksPage,
  getProjectWorkOption,
  selectedProjectWorkOption,
  loading = false,
  optionsLoading = false,
  optionsError,
  saveError,
  onValuesChange,
  validateSelection,
}) => {
  const [form] = Form.useForm<ShiftReportDetailFormValues>();
  const [materialQuantities, setMaterialQuantities] = React.useState<
    Record<string, number | undefined>
  >({});
  const selectedWork = Form.useWatch("project_work", form);
  const quantity = Form.useWatch("quantity", form);
  const isEditing = Boolean(initialValues);
  const projectMaterialsQuery = useProjectWorkMaterialsQuery(
    projectId,
    selectedWork,
    { enabled: visible && !isEditing && Boolean(selectedWork) },
  );
  const projectMaterials = projectMaterialsQuery.data ?? [];
  const selectionError = selectedWork
    ? validateSelection?.({
        project_work: selectedWork,
        quantity: Number(quantity),
      })
    : undefined;

  React.useEffect(() => {
    setMaterialQuantities({});
    if (initialValues) {
      form.setFieldsValue(initialValues);
    } else {
      form.resetFields();
    }
  }, [visible, initialValues, form]);

  const handleValuesChange = (
    changedValues: Partial<ShiftReportDetailFormValues>,
  ) => {
    if (Object.prototype.hasOwnProperty.call(changedValues, "project_work")) {
      setMaterialQuantities({});
    }
    onValuesChange?.();
  };

  const getMeasurementUnit = (material: IProjectMaterialsList) =>
    material.measurement_unit ??
    material.material_info?.measurement_unit?.name ??
    "";

  const materialColumns: ColumnsType<IProjectMaterialsList> = [
    {
      title: "Материал",
      key: "material_name",
      render: (_, material) =>
        material.material_name ?? material.material_info?.name ?? "—",
    },
    {
      title: "Наименование в спецификации",
      dataIndex: "project_material_name",
      key: "project_material_name",
      render: (value?: string | null) => value ?? "—",
    },
    {
      title: "Плановое количество",
      dataIndex: "quantity",
      key: "quantity",
      render: (value: number, material) => {
        const unit = getMeasurementUnit(material);
        const formattedQuantity = value.toLocaleString("ru-RU", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
        return unit ? `${formattedQuantity} ${unit}` : formattedQuantity;
      },
    },
    {
      title: "Фактический расход",
      key: "actual_quantity",
      render: (_, material) => {
        const id = material.project_material_id;
        if (!id) return null;
        const unit = getMeasurementUnit(material);
        const isPieceUnit = unit.trim().toLocaleLowerCase("ru-RU") === "шт.";

        return (
          <Space
            className="shift-report-detail-dialog__consumption"
            align="center"
            wrap={false}
          >
            <InputNumber
              aria-label={`Фактический расход: ${material.material_name ?? material.material_info?.name ?? "материал"}`}
              min={isPieceUnit ? 1 : 0.001}
              step={isPieceUnit ? 1 : 0.001}
              precision={isPieceUnit ? 0 : undefined}
              value={materialQuantities[id]}
              placeholder="Необязательно"
              onChange={(value) => {
                setMaterialQuantities((current) => ({
                  ...current,
                  [id]: typeof value === "number" ? value : undefined,
                }));
                onValuesChange?.();
              }}
              style={{ width: "100%" }}
            />
            {unit && <Typography.Text type="secondary">{unit}</Typography.Text>}
          </Space>
        );
      },
    },
  ];

  const handleFinish = (values: ShiftReportDetailFormValues) => {
    const materials = isEditing
      ? []
      : projectMaterials.flatMap((material) => {
          const projectMaterialId = material.project_material_id;
          const consumedQuantity = projectMaterialId
            ? materialQuantities[projectMaterialId]
            : undefined;
          return projectMaterialId &&
            consumedQuantity != null &&
            consumedQuantity > 0
            ? [
                {
                  project_material: projectMaterialId,
                  quantity: consumedQuantity,
                },
              ]
            : [];
        });

    onSave({ ...values, materials });
  };

  return (
    <Modal
      title={initialValues ? "Редактировать запись" : "Добавить запись"}
      width={900}
      open={visible}
      onOk={() => form.submit()}
      onCancel={onCancel}
      confirmLoading={loading}
      okButtonProps={{
        disabled:
          optionsLoading ||
          Boolean(optionsError) ||
          Boolean(selectionError) ||
          (!isEditing &&
            Boolean(selectedWork) &&
            (projectMaterialsQuery.isFetching ||
              projectMaterialsQuery.isError)),
      }}
      cancelButtonProps={{ disabled: loading }}
      closable={!loading}
      maskClosable={!loading}
      keyboard={!loading}
      okText="Сохранить"
      cancelText="Отмена"
    >
      {optionsError && <Alert type="error" showIcon message={optionsError} />}
      {saveError && <Alert type="error" showIcon message={saveError} />}
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        onValuesChange={handleValuesChange}
        disabled={loading}
      >
        <Form.Item
          name="project_work"
          label="Работа"
          validateStatus={selectionError ? "error" : undefined}
          help={selectionError}
          rules={[
            { required: true, message: "Пожалуйста, выберите наименование" },
          ]}
        >
          <AsyncSelect<IProjectWorksList>
            queryKey={projectWorksQueryKey}
            fetchPage={fetchProjectWorksPage}
            getOption={getProjectWorkOption}
            selectedOptions={selectedProjectWorkOption}
            pageSize={100}
            placeholder="Выберите наименование"
            active={!optionsLoading && !optionsError}
            disabled={optionsLoading || Boolean(optionsError)}
            noResultsText={optionsError ?? "Работы не найдены"}
          />
        </Form.Item>

        <Form.Item
          name="quantity"
          label="Количество"
          rules={[
            {
              required: true,
              message: "Пожалуйста, введите количество",
              type: "number",
              min: 0.001,
              transform: (value) => Number(value),
            },
          ]}
        >
          <InputNumber
            min={0}
            step={0.001}
            className="shift-report-detail-dialog__input"
            placeholder="Введите количество"
          />
        </Form.Item>

        {!isEditing && selectedWork && (
          <Form.Item label="Материалы работы">
            {projectMaterialsQuery.isError ? (
              <Alert
                type="error"
                showIcon
                message="Не удалось загрузить материалы работы"
              />
            ) : (
              <Table<IProjectMaterialsList>
                rowKey="project_material_id"
                size="small"
                bordered
                pagination={false}
                loading={
                  projectMaterialsQuery.isPending ||
                  projectMaterialsQuery.isFetching
                }
                dataSource={projectMaterials}
                columns={materialColumns}
                scroll={{ x: 760 }}
                locale={{
                  emptyText: projectMaterialsQuery.isFetching
                    ? "Загрузка материалов…"
                    : "Для работы не привязаны материалы",
                }}
              />
            )}
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
};

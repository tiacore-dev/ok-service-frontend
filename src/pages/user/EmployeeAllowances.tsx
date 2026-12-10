import {
  Button,
  Card,
  DatePicker,
  Dropdown,
  Empty,
  Form,
  Modal,
  Popconfirm,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
} from "antd";
import type { Dayjs } from "dayjs";
import dayjs from "dayjs";
import {
  EditOutlined,
  MoreOutlined,
  PlusOutlined,
  StopOutlined,
} from "@ant-design/icons";
import React, { useMemo, useState } from "react";
import type { MenuProps } from "antd";
import type { IEmployeeAllowance } from "../../interfaces/allowances/IAllowance";
import {
  useAllowancesQuery,
  useCancelEmployeeAllowanceMutation,
  useCreateEmployeeAllowanceMutation,
  useEmployeeAllowancesQuery,
  useUpdateEmployeeAllowancePeriodMutation,
} from "../../queries/allowances";
import "./EmployeeAllowances.less";

const REPORT_TIMEZONE = "Asia/Novosibirsk";
const datePartsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: REPORT_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const dateTimePartsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: REPORT_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
const displayDateFormatter = new Intl.DateTimeFormat("ru-RU", {
  timeZone: REPORT_TIMEZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const numberFormatter = new Intl.NumberFormat("ru-RU", {
  maximumFractionDigits: 2,
});

interface EmployeeAllowanceFormValues {
  allowanceId?: string;
  startDate?: Dayjs;
  endDate?: Dayjs;
}

interface EmployeeAllowancesProps {
  userId: string;
}

const getDateString = (timestamp: number): string => {
  const parts = datePartsFormatter.formatToParts(new Date(timestamp));
  const part = (type: string) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
};

const dateStringToTimestamp = (dateString: string): number => {
  const [year, month, day] = dateString.split("-").map(Number);
  const utcDate = Date.UTC(year, month - 1, day);
  const parts = dateTimePartsFormatter.formatToParts(new Date(utcDate));
  const part = (type: string) =>
    Number(parts.find((item) => item.type === type)?.value);
  const dateAtZoneAsUtc = Date.UTC(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour"),
    part("minute"),
    part("second"),
  );
  return utcDate - (dateAtZoneAsUtc - utcDate);
};

const formatDate = (timestamp: number): string =>
  displayDateFormatter.format(new Date(timestamp));

const formatRate = (item: IEmployeeAllowance): string =>
  item.allowance.type === "percentage"
    ? `${numberFormatter.format(item.allowance.value)}%`
    : `${numberFormatter.format(item.allowance.value)} ₽`;

const getPeriodStatus = (
  item: IEmployeeAllowance,
  today: string,
): { label: string; color: string } => {
  if (item.cancelled) {
    return { label: "Отменена", color: "default" };
  }
  if (!item.allowance.is_active) {
    return { label: "Надбавка в архиве", color: "orange" };
  }
  if (getDateString(item.start_date) > today) {
    return { label: "Будет действовать", color: "blue" };
  }
  if (getDateString(item.end_date) < today) {
    return { label: "Завершена", color: "default" };
  }
  return { label: "Действует", color: "green" };
};

export const EmployeeAllowances = ({ userId }: EmployeeAllowancesProps) => {
  const [form] = Form.useForm<EmployeeAllowanceFormValues>();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPeriod, setEditingPeriod] = useState<IEmployeeAllowance>();
  const [formValues, setFormValues] = useState<EmployeeAllowanceFormValues>({});
  const {
    data: periods,
    isPending,
    isError,
    error,
    refetch,
  } = useEmployeeAllowancesQuery(userId);
  const {
    data: availableAllowances,
    isPending: isAllowancesPending,
    isError: isAllowancesError,
    refetch: refetchAllowances,
  } = useAllowancesQuery({ is_active: true });
  const createMutation = useCreateEmployeeAllowanceMutation();
  const updateMutation = useUpdateEmployeeAllowancePeriodMutation();
  const cancelMutation = useCancelEmployeeAllowanceMutation();

  const today = getDateString(Date.now());
  const selectedAllowanceId = formValues.allowanceId;
  const isValid = Boolean(
    formValues.startDate &&
      formValues.endDate &&
      formValues.endDate.format("YYYY-MM-DD") >=
        formValues.startDate.format("YYYY-MM-DD") &&
      (editingPeriod || selectedAllowanceId),
  );
  const isSaving = createMutation.isPending || updateMutation.isPending;
  const orderedPeriods = useMemo(
    () =>
      [...(periods ?? [])].sort(
        (a, b) =>
          b.start_date - a.start_date ||
          a.employee_allowance_id.localeCompare(b.employee_allowance_id),
      ),
    [periods],
  );

  const openCreateModal = () => {
    setEditingPeriod(undefined);
    const initialValues: EmployeeAllowanceFormValues = {
      allowanceId: undefined,
      startDate: dayjs(today),
      endDate: dayjs(today),
    };
    form.setFieldsValue(initialValues);
    setFormValues(initialValues);
    setModalOpen(true);
  };

  const openEditModal = (period: IEmployeeAllowance) => {
    setEditingPeriod(period);
    const initialValues: EmployeeAllowanceFormValues = {
      startDate: dayjs(getDateString(period.start_date)),
      endDate: dayjs(getDateString(period.end_date)),
    };
    form.setFieldsValue(initialValues);
    setFormValues(initialValues);
    setModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setModalOpen(false);
    setEditingPeriod(undefined);
    form.resetFields();
    setFormValues({});
  };

  const handleSubmit = async (values: EmployeeAllowanceFormValues) => {
    if (!values.startDate || !values.endDate) return;
    const payload = {
      start_date: dateStringToTimestamp(values.startDate.format("YYYY-MM-DD")),
      end_date: dateStringToTimestamp(values.endDate.format("YYYY-MM-DD")),
    };

    try {
      if (editingPeriod) {
        await updateMutation.mutateAsync({
          userId,
          employeeAllowanceId: editingPeriod.employee_allowance_id,
          payload,
        });
      } else if (values.allowanceId) {
        await createMutation.mutateAsync({
          userId,
          user: userId,
          allowance_id: values.allowanceId,
          ...payload,
        });
      }
    } catch {
      return;
    }

    setModalOpen(false);
    setEditingPeriod(undefined);
    form.resetFields();
    setFormValues({});
  };

  const handleCancelPeriod = async (period: IEmployeeAllowance) => {
    try {
      await cancelMutation.mutateAsync({
        userId,
        employeeAllowanceId: period.employee_allowance_id,
      });
    } catch {
      // The mutation displays the API error and the period remains unchanged.
    }
  };

  const renderActions = (period: IEmployeeAllowance) => {
    const menuItems: MenuProps["items"] = [
      {
        key: "edit",
        icon: <EditOutlined />,
        label: "Изменить период",
        onClick: () => openEditModal(period),
      },
      {
        key: "cancel",
        icon: <StopOutlined />,
        label: "Отменить период",
        onClick: () =>
          Modal.confirm({
            title: "Отменить назначение надбавки?",
            content:
              "Новые смены больше не будут получать эту надбавку. Ранее созданные смены не изменятся.",
            okText: "Отменить период",
            cancelText: "Назад",
            okButtonProps: { danger: true, loading: cancelMutation.isPending },
            onOk: () => handleCancelPeriod(period),
          }),
      },
    ];

    if (period.cancelled) return null;

    return (
      <div className="employee-allowances__actions">
        <Button
          type="link"
          size="small"
          className="employee-allowances__desktop-action"
          icon={<EditOutlined />}
          onClick={() => openEditModal(period)}
        >
          Изменить
        </Button>
        <Popconfirm
          title="Отменить назначение надбавки?"
          description="Новые смены больше не будут получать эту надбавку. Ранее созданные смены не изменятся."
          okText="Отменить период"
          cancelText="Назад"
          onConfirm={() => handleCancelPeriod(period)}
        >
          <Button
            type="link"
            danger
            size="small"
            className="employee-allowances__desktop-action"
            icon={<StopOutlined />}
            loading={
              cancelMutation.isPending &&
              cancelMutation.variables?.employeeAllowanceId ===
                period.employee_allowance_id
            }
          >
            Отменить
          </Button>
        </Popconfirm>
        <Dropdown menu={{ items: menuItems }} trigger={["click"]}>
          <Button
            className="employee-allowances__mobile-actions"
            aria-label={`Действия: ${period.allowance.name}`}
            icon={<MoreOutlined />}
          />
        </Dropdown>
      </div>
    );
  };

  const rows = orderedPeriods.map((period) => {
    const status = getPeriodStatus(period, today);
    return (
      <div
        className="employee-allowances__row"
        key={period.employee_allowance_id}
      >
        <div className="employee-allowances__period-info">
          <div className="employee-allowances__period-heading">
            <Typography.Text strong>{period.allowance.name}</Typography.Text>
            <Typography.Text type="secondary">
              {formatRate(period)}
            </Typography.Text>
            <Tag color={status.color}>{status.label}</Tag>
          </div>
          <Typography.Text type="secondary">
            {formatDate(period.start_date)} — {formatDate(period.end_date)}
          </Typography.Text>
        </div>
        {renderActions(period)}
      </div>
    );
  });

  return (
    <Card
      className="employee-allowances"
      title="Особые условия на период"
      extra={
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={openCreateModal}
          disabled={
            isAllowancesPending ||
            isAllowancesError ||
            !availableAllowances?.length
          }
        >
          Назначить надбавку
        </Button>
      }
    >
      {isPending ? (
        <div className="employee-allowances__state">
          <Spin />
        </div>
      ) : isError ? (
        <div className="employee-allowances__state">
          <Typography.Text type="danger">
            {error instanceof Error
              ? error.message
              : "Не удалось загрузить периоды надбавок"}
          </Typography.Text>
          <Button onClick={() => refetch()}>Повторить</Button>
        </div>
      ) : orderedPeriods.length ? (
        <div className="employee-allowances__list">{rows}</div>
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Назначений надбавок на период пока нет"
        />
      )}
      {isAllowancesError && (
        <div className="employee-allowances__catalog-error">
          <Typography.Text type="danger">
            Не удалось загрузить справочник надбавок.
          </Typography.Text>
          <Button type="link" size="small" onClick={() => refetchAllowances()}>
            Повторить
          </Button>
        </div>
      )}

      <Modal
        title={
          editingPeriod ? "Изменить период надбавки" : "Назначить надбавку"
        }
        open={modalOpen}
        onCancel={closeModal}
        onOk={() => form.submit()}
        okText={editingPeriod ? "Сохранить" : "Назначить"}
        cancelText="Отмена"
        confirmLoading={isSaving}
        okButtonProps={{ disabled: !isValid }}
        closable={!isSaving}
        maskClosable={!isSaving}
        keyboard={!isSaving}
        destroyOnClose
      >
        <Form<EmployeeAllowanceFormValues>
          form={form}
          layout="vertical"
          requiredMark={false}
          onFinish={handleSubmit}
          onValuesChange={(_, values) => setFormValues(values)}
        >
          {!editingPeriod && (
            <Form.Item
              name="allowanceId"
              label="Надбавка"
              rules={[{ required: true, message: "Выберите надбавку" }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                placeholder={
                  isAllowancesError
                    ? "Не удалось загрузить надбавки"
                    : "Выберите надбавку"
                }
                loading={isAllowancesPending}
                options={availableAllowances?.map((allowance) => ({
                  value: allowance.allowance_id,
                  label: `${allowance.name} — ${numberFormatter.format(allowance.value)}${allowance.type === "percentage" ? "%" : " ₽"}`,
                }))}
                notFoundContent={
                  isAllowancesError
                    ? "Не удалось загрузить надбавки"
                    : undefined
                }
              />
            </Form.Item>
          )}
          <Space
            direction="vertical"
            size={0}
            className="employee-allowances__date-fields"
          >
            <Form.Item
              name="startDate"
              label="Дата начала"
              rules={[{ required: true, message: "Укажите дату начала" }]}
            >
              <DatePicker
                format="DD.MM.YYYY"
                className="employee-allowances__date-picker"
              />
            </Form.Item>
            <Form.Item
              name="endDate"
              label="Дата окончания"
              dependencies={["startDate"]}
              rules={[
                { required: true, message: "Укажите дату окончания" },
                ({ getFieldValue }) => ({
                  validator(_, endDate?: Dayjs) {
                    const startDate = getFieldValue("startDate") as
                      | Dayjs
                      | undefined;
                    if (
                      !startDate ||
                      !endDate ||
                      endDate.format("YYYY-MM-DD") >=
                        startDate.format("YYYY-MM-DD")
                    ) {
                      return Promise.resolve();
                    }
                    return Promise.reject(
                      new Error(
                        "Дата окончания должна быть не раньше даты начала",
                      ),
                    );
                  },
                }),
              ]}
            >
              <DatePicker
                format="DD.MM.YYYY"
                className="employee-allowances__date-picker"
              />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </Card>
  );
};

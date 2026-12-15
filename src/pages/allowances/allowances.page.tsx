import * as React from "react";
import {
  Alert,
  Breadcrumb,
  Button,
  Form,
  Input,
  InputNumber,
  Layout,
  Modal,
  Popconfirm,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Tag,
} from "antd";
import { EditTwoTone, PlusOutlined } from "@ant-design/icons";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { getCurrentRole } from "../../store/modules/auth";
import { RoleId } from "../../interfaces/roles/IRole";
import type {
  AllowancePayload,
  IAllowance,
} from "../../interfaces/allowances/IAllowance";
import {
  useAllowancesQuery,
  useCreateAllowanceMutation,
  useUpdateAllowanceMutation,
} from "../../queries/allowances";
import { getApiErrorMessage } from "../../utils/getApiErrorMessage";
import "./allowances.page.less";

interface AllowanceFormValues extends AllowancePayload {}

export const Allowances = () => {
  const { Content } = Layout;
  const role = useSelector(getCurrentRole);
  const isAdmin = role === RoleId.ADMIN;
  const canCreate = [
    RoleId.ADMIN,
    RoleId.MANAGER,
    RoleId.PROJECT_LEADER,
  ].includes(role);
  const [form] = Form.useForm<AllowanceFormValues>();
  const { data = [], isPending, isError, error } = useAllowancesQuery();
  const createMutation = useCreateAllowanceMutation();
  const updateMutation = useUpdateAllowanceMutation();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<IAllowance | null>(null);
  const [search, setSearch] = React.useState("");

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      type: "percentage",
      is_active: true,
      is_default: false,
    });
    setModalOpen(true);
  };
  const openEdit = (allowance: IAllowance) => {
    setEditing(allowance);
    form.setFieldsValue(allowance);
    setModalOpen(true);
  };
  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
    form.resetFields();
  };
  const save = async () => {
    const values = await form.validateFields();
    try {
      if (editing) {
        await updateMutation.mutateAsync({
          allowanceId: editing.allowance_id,
          payload: values,
        });
      } else {
        await createMutation.mutateAsync(values);
      }
      closeModal();
    } catch {
      // The mutation displays the API error; keeping the modal open preserves the entered values.
    }
  };

  const columns = [
    { title: "Название", dataIndex: "name", key: "name" },
    {
      title: "Тип и ставка",
      key: "value",
      render: (_: unknown, row: IAllowance) =>
        row.type === "percentage" ? `${row.value}%` : `${row.value} ₽`,
    },
    {
      title: "Доступна по умолчанию",
      dataIndex: "is_default",
      key: "is_default",
      render: (isDefault: boolean) =>
        isDefault ? <Tag color="blue">Да</Tag> : <Tag>Нет</Tag>,
    },
    {
      title: "Статус",
      dataIndex: "is_active",
      key: "is_active",
      render: (active: boolean) =>
        active ? <Tag color="green">Активна</Tag> : <Tag>В архиве</Tag>,
    },
    ...(isAdmin
      ? [
          {
            title: "Действия",
            key: "actions",
            width: 150,
            render: (_: unknown, row: IAllowance) => (
              <Space>
                <Button
                  type="link"
                  icon={<EditTwoTone twoToneColor="#e40808" />}
                  onClick={() => openEdit(row)}
                />
                {row.is_active && (
                  <Popconfirm
                    title="Архивировать надбавку?"
                    description="Старые начисления сохранят исходные значения."
                    onConfirm={() =>
                      updateMutation.mutate({
                        allowanceId: row.allowance_id,
                        payload: { is_active: false },
                      })
                    }
                  >
                    <Button type="link" danger>
                      В архив
                    </Button>
                  </Popconfirm>
                )}
              </Space>
            ),
          },
        ]
      : []),
  ];
  const filtered = data.filter((item) =>
    item.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );

  if (!canCreate) {
    return (
      <Content>
        <Alert type="error" message="Нет доступа к справочнику надбавок" />
      </Content>
    );
  }

  return (
    <Content className="allowances-page">
      <Breadcrumb
        className="breadcrumb"
        items={[
          { title: <Link to="/home">Главная</Link> },
          { title: "Надбавки" },
        ]}
      />
      <div className="allowances-page__toolbar">
        <Input.Search
          allowClear
          placeholder="Поиск по названию"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="allowances-page__search"
        />
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Добавить надбавку
        </Button>
      </div>
      {isError ? (
        <Alert
          type="error"
          message="Не удалось загрузить надбавки"
          description={getApiErrorMessage(
            error,
            "Попробуйте обновить страницу",
          )}
          className="allowances-page__alert"
        />
      ) : null}
      <Spin spinning={isPending || updateMutation.isPending}>
        <Table
          rowKey="allowance_id"
          dataSource={filtered}
          columns={columns}
          pagination={{ pageSize: 20 }}
          locale={{
            emptyText: search ? "Ничего не найдено" : "Надбавок пока нет",
          }}
        />
      </Spin>
      <Modal
        title={editing ? "Изменить надбавку" : "Новая надбавка"}
        open={modalOpen}
        onCancel={closeModal}
        onOk={() => void save()}
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            type: "percentage",
            is_active: true,
            is_default: false,
          }}
        >
          <Form.Item
            name="name"
            label="Название"
            rules={[
              { required: true, whitespace: true, message: "Введите название" },
              { max: 255, message: "Максимум 255 символов" },
            ]}
          >
            <Input maxLength={255} />
          </Form.Item>
          <Form.Item name="type" label="Тип" rules={[{ required: true }]}>
            <Select
              options={[
                { label: "Процент", value: "percentage" },
                { label: "Фиксированная сумма", value: "fixed" },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="is_default"
            label="Доступна по умолчанию"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
          <Form.Item
            noStyle
            shouldUpdate={(previous, current) => previous.type !== current.type}
          >
            {({ getFieldValue }) => (
              <Form.Item
                name="value"
                label={
                  getFieldValue("type") === "percentage"
                    ? "Процент, %"
                    : "Сумма, ₽"
                }
                rules={[{ required: true, message: "Укажите ставку" }]}
              >
                <InputNumber precision={2} style={{ width: "100%" }} />
              </Form.Item>
            )}
          </Form.Item>
          {editing && (
            <Form.Item name="is_active" label="Статус">
              <Select
                options={[
                  { label: "Активна", value: true },
                  { label: "В архиве", value: false },
                ]}
              />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </Content>
  );
};

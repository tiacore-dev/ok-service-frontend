import {
  Alert,
  Breadcrumb,
  Button,
  Dropdown,
  Form,
  Input,
  Layout,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tooltip,
  TreeSelect,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  DeleteOutlined,
  DeleteTwoTone,
  EditTwoTone,
  MoreOutlined,
} from "@ant-design/icons";
import * as React from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { NotificationContext } from "../../contexts/NotificationContext";
import type { IMaterialCategory } from "../../interfaces/materialCategories/IMaterialCategory";
import { RoleId } from "../../interfaces/roles/IRole";
import { getCurrentRole } from "../../store/modules/auth";
import {
  useCreateMaterialCategoryMutation,
  useDeleteMaterialCategoryMutation,
  useMaterialCategoriesQuery,
  useUpdateMaterialCategoryMutation,
} from "../../queries/materialCategories";
import { getApiErrorMessage } from "../../utils/getApiErrorMessage";
import { isMobile } from "../../utils/isMobile";
import {
  buildMaterialCategoryTree,
  getMaterialCategoryDescendantIds,
  materialCategoryOptions,
  type MaterialCategoryTreeRow,
} from "../../utils/materialCategoryTree";
import "./material-categories.page.less";

interface CategoryFormValues {
  name: string;
  parent_id?: string | null;
}

export const MaterialCategories = () => {
  const { Content } = Layout;
  const [form] = Form.useForm<CategoryFormValues>();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [editingCategory, setEditingCategory] =
    React.useState<IMaterialCategory | null>(null);
  const currentRole = useSelector(getCurrentRole);
  const notificationApi = React.useContext(NotificationContext);
  const {
    data: categories = [],
    isPending,
    isFetching,
    isError,
    error,
  } = useMaterialCategoriesQuery();
  const createCategoryMutation = useCreateMaterialCategoryMutation();
  const updateCategoryMutation = useUpdateMaterialCategoryMutation();
  const deleteCategoryMutation = useDeleteMaterialCategoryMutation();

  const treeData = React.useMemo(
    () => buildMaterialCategoryTree(categories),
    [categories],
  );
  const parentOptions = React.useMemo(() => {
    const excludedIds = editingCategory
      ? new Set([
          editingCategory.material_category_id,
          ...getMaterialCategoryDescendantIds(
            categories,
            editingCategory.material_category_id,
          ),
        ])
      : undefined;
    return materialCategoryOptions(categories, excludedIds);
  }, [categories, editingCategory]);

  const openCreateModal = React.useCallback(() => {
    setEditingCategory(null);
    form.resetFields();
    setModalOpen(true);
  }, [form]);

  const openEditModal = React.useCallback(
    (category: MaterialCategoryTreeRow) => {
      setEditingCategory(category);
      form.setFieldsValue({
        name: category.name,
        parent_id: category.parent_id ?? undefined,
      });
      setModalOpen(true);
    },
    [form],
  );

  const closeModal = React.useCallback(() => {
    setModalOpen(false);
    setEditingCategory(null);
    form.resetFields();
  }, [form]);

  const save = React.useCallback(async () => {
    try {
      const values = await form.validateFields();
      const payload = {
        name: values.name.trim(),
        parent_id: values.parent_id ?? null,
      };
      setSaving(true);
      if (editingCategory) {
        await updateCategoryMutation.mutateAsync({
          categoryId: editingCategory.material_category_id,
          payload,
        });
        notificationApi?.success({
          message: "Успешно",
          description: "Категория материалов изменена",
          placement: "bottomRight",
          duration: 2,
        });
      } else {
        await createCategoryMutation.mutateAsync(payload);
        notificationApi?.success({
          message: "Успешно",
          description: "Категория материалов создана",
          placement: "bottomRight",
          duration: 2,
        });
      }
      closeModal();
    } catch (saveError) {
      if (
        saveError &&
        typeof saveError === "object" &&
        "errorFields" in saveError
      ) {
        return;
      }
      notificationApi?.error({
        message: "Ошибка",
        description: getApiErrorMessage(
          saveError,
          "Не удалось сохранить категорию материалов",
        ),
        placement: "bottomRight",
        duration: 2,
      });
    } finally {
      setSaving(false);
    }
  }, [
    closeModal,
    createCategoryMutation,
    editingCategory,
    form,
    notificationApi,
    updateCategoryMutation,
  ]);

  const removeCategory = React.useCallback(
    async (categoryId: string) => {
      try {
        await deleteCategoryMutation.mutateAsync(categoryId);
        notificationApi?.success({
          message: "Удалено",
          description: "Категория материалов удалена",
          placement: "bottomRight",
          duration: 2,
        });
      } catch (deleteError) {
        notificationApi?.error({
          message: "Ошибка",
          description: getApiErrorMessage(
            deleteError,
            "Не удалось удалить категорию. Она должна быть пустой.",
          ),
          placement: "bottomRight",
          duration: 2,
        });
      }
    },
    [deleteCategoryMutation, notificationApi],
  );

  const confirmDelete = React.useCallback(
    (category: MaterialCategoryTreeRow) => {
      Modal.confirm({
        title: "Удалить категорию?",
        content:
          "Удалить можно только категорию без материалов и подкатегорий.",
        okText: "Удалить",
        cancelText: "Отмена",
        okButtonProps: { danger: true },
        onOk: () => removeCategory(category.material_category_id),
      });
    },
    [removeCategory],
  );

  const renderActions = React.useCallback(
    (category: MaterialCategoryTreeRow) => {
      if (isMobile()) {
        return (
          <Dropdown
            menu={{
              items: [
                { key: "edit", label: "Переименовать или перенести" },
                { key: "delete", label: "Удалить", danger: true },
              ],
              onClick: ({ key }) => {
                if (key === "edit") openEditModal(category);
                if (key === "delete") confirmDelete(category);
              },
            }}
            trigger={["click"]}
          >
            <Button
              aria-label={`Действия для категории ${category.name}`}
              type="text"
              icon={<MoreOutlined />}
              onClick={(event) => event.stopPropagation()}
            />
          </Dropdown>
        );
      }

      return (
        <Space size="small">
          <Tooltip title="Переименовать или перенести">
            <Button
              aria-label={`Изменить категорию ${category.name}`}
              icon={<EditTwoTone twoToneColor="#e40808" />}
              type="link"
              onClick={() => openEditModal(category)}
            />
          </Tooltip>
          <Popconfirm
            title="Удалить пустую категорию?"
            description="Категория с материалами или подкатегориями не удалится."
            okText="Удалить"
            cancelText="Отмена"
            okButtonProps={{ danger: true }}
            onConfirm={() => removeCategory(category.material_category_id)}
          >
            <Button
              aria-label={`Удалить категорию ${category.name}`}
              icon={<DeleteTwoTone twoToneColor="#e40808" />}
              type="link"
            />
          </Popconfirm>
        </Space>
      );
    },
    [confirmDelete, openEditModal, removeCategory],
  );

  const columns = React.useMemo<ColumnsType<MaterialCategoryTreeRow>>(
    () => [
      {
        title: "Наименование",
        dataIndex: "name",
        key: "name",
        render: (_value, category) => (
          <span>
            {category.deleted && (
              <DeleteOutlined className="material-categories__deleted-icon" />
            )}
            {category.name}
          </span>
        ),
      },
      {
        title: "Действия",
        dataIndex: "operation",
        key: "operation",
        width: isMobile() ? undefined : "116px",
        hidden: currentRole !== RoleId.ADMIN,
        render: (_value, category) => renderActions(category),
      },
    ],
    [currentRole, renderActions],
  );

  return (
    <>
      <Breadcrumb
        className="breadcrumb"
        items={[
          { title: <Link to="/home">Главная</Link> },
          { title: <Link to="/materials">Материалы</Link> },
          { title: "Категории материалов" },
        ]}
      />
      <Content className="material-categories__content">
        {currentRole === RoleId.ADMIN && (
          <Space
            direction={isMobile() ? "vertical" : "horizontal"}
            className="material-categories__actions"
          >
            <Button
              onClick={openCreateModal}
              type="primary"
              className="material-categories__add-button"
            >
              Добавить категорию
            </Button>
          </Space>
        )}
        {isError && (
          <Alert
            type="error"
            showIcon
            message={getApiErrorMessage(
              error,
              "Не удалось загрузить категории материалов",
            )}
          />
        )}
        <Table<MaterialCategoryTreeRow>
          rowKey="key"
          bordered={!isMobile()}
          pagination={false}
          dataSource={treeData}
          columns={columns}
          loading={isPending || isFetching}
          expandable={{ defaultExpandAllRows: false }}
        />
      </Content>
      <Modal
        title={
          editingCategory
            ? "Редактирование категории материалов"
            : "Создание категории материалов"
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
            label="Наименование"
            name="name"
            rules={[
              { required: true, whitespace: true, message: "Введите название" },
            ]}
          >
            <Input maxLength={255} />
          </Form.Item>
          <Form.Item label="Родительская категория" name="parent_id">
            <TreeSelect
              allowClear
              showSearch
              treeNodeFilterProp="title"
              placeholder="Верхний уровень"
              treeData={parentOptions}
              style={{ width: "100%" }}
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

import * as React from "react";
import {
  Alert,
  Button,
  Checkbox,
  Empty,
  Input,
  Modal,
  Spin,
  Tag,
  Typography,
  notification,
} from "antd";
import { EditTwoTone, PlusCircleTwoTone } from "@ant-design/icons";
import Title from "antd/es/typography/Title";
import {
  useAllowancesQuery,
  useProjectAllowancesMutation,
} from "../../queries/allowances";
import type { IAllowance } from "../../interfaces/allowances/IAllowance";

const formatAllowanceRate = (allowance: IAllowance) =>
  allowance.type === "percentage"
    ? `${allowance.value}%`
    : `${allowance.value} ₽`;

export const ProjectAllowances = ({
  projectId,
  canManage,
}: {
  projectId: string;
  canManage: boolean;
}) => {
  const {
    data: activeAllowances = [],
    isPending: isCatalogPending,
    isError: isCatalogError,
  } = useAllowancesQuery({ is_active: true });
  const {
    data: configuredAllowances = [],
    isPending: isConfiguredPending,
    isError: isConfiguredError,
  } = useAllowancesQuery({ project_id: projectId });
  const mutation = useProjectAllowancesMutation();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [searchValue, setSearchValue] = React.useState("");
  const [draftIds, setDraftIds] = React.useState<string[]>([]);

  const options: IAllowance[] = React.useMemo(() => {
    const byId = new Map<string, IAllowance>();
    [...activeAllowances, ...configuredAllowances].forEach((item) =>
      byId.set(item.allowance_id, item),
    );
    return Array.from(byId.values()).sort((a, b) =>
      a.name.localeCompare(b.name, "ru"),
    );
  }, [activeAllowances, configuredAllowances]);

  const configuredIds = React.useMemo(
    () => configuredAllowances.map((allowance) => allowance.allowance_id),
    [configuredAllowances],
  );
  const configuredIdSet = React.useMemo(
    () => new Set(configuredIds),
    [configuredIds],
  );
  const configuredItems = React.useMemo(
    () =>
      options.filter((allowance) =>
        configuredIdSet.has(allowance.allowance_id),
      ),
    [options, configuredIdSet],
  );

  React.useEffect(() => {
    if (!modalOpen) setDraftIds(configuredIds);
  }, [configuredIds, modalOpen]);

  const filteredOptions = React.useMemo(() => {
    const normalizedSearch = searchValue.trim().toLocaleLowerCase("ru");
    if (!normalizedSearch) return options;
    return options.filter((allowance) =>
      `${allowance.name} ${formatAllowanceRate(allowance)}`
        .toLocaleLowerCase("ru")
        .includes(normalizedSearch),
    );
  }, [options, searchValue]);

  const hasChanges = React.useMemo(() => {
    if (draftIds.length !== configuredIds.length) return true;
    return draftIds.some((id) => !configuredIdSet.has(id));
  }, [draftIds, configuredIds.length, configuredIdSet]);

  const openModal = () => {
    setDraftIds(configuredIds);
    setSearchValue("");
    setModalOpen(true);
  };

  const closeModal = () => {
    if (mutation.isPending) return;
    setModalOpen(false);
    setSearchValue("");
  };

  const save = async () => {
    try {
      await mutation.mutateAsync({
        projectId,
        allowanceIds: Array.from(new Set(draftIds)),
      });
      setModalOpen(false);
      notification.success({ message: "Надбавки спецификации сохранены" });
    } catch {
      // The mutation displays the API error. Keep the draft for correction or retry.
    }
  };

  const loading = isCatalogPending || isConfiguredPending;
  const error = isCatalogError || isConfiguredError;

  return (
    <section className="project__allowances-section">
      <div className="project__section-header">
        <Title level={4} className="project__section-title">
          Надбавки для смен
        </Title>
        {canManage && !loading && !error && (
          <Button
            icon={
              configuredItems.length ? (
                <EditTwoTone twoToneColor="#ff1616" />
              ) : (
                <PlusCircleTwoTone twoToneColor="#ff1616" />
              )
            }
            onClick={openModal}
          >
            Настроить
          </Button>
        )}
      </div>

      {error ? (
        <Alert type="error" showIcon message="Не удалось загрузить надбавки" />
      ) : loading ? (
        <Spin />
      ) : configuredItems.length ? (
        <div className="project__allowances-list">
          {configuredItems.map((allowance) => (
            <div
              className="project__allowances-item"
              key={allowance.allowance_id}
            >
              <Typography.Text strong>{allowance.name}</Typography.Text>
              <div className="project__allowances-item-meta">
                <Typography.Text type="secondary">
                  {formatAllowanceRate(allowance)}
                </Typography.Text>
                {!allowance.is_active && <Tag>В архиве</Tag>}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Надбавки для смен не выбраны"
        />
      )}

      <Modal
        title="Надбавки спецификации"
        open={modalOpen}
        onCancel={closeModal}
        onOk={() => void save()}
        okText="Сохранить"
        cancelText="Отмена"
        confirmLoading={mutation.isPending}
        okButtonProps={{ disabled: !hasChanges }}
        width={560}
        destroyOnClose
      >
        <Typography.Paragraph type="secondary">
          Выберите надбавки, которые можно назначать сменам по этой
          спецификации.
        </Typography.Paragraph>
        {options.length ? (
          <>
            <Input.Search
              allowClear
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder="Поиск по названию"
              aria-label="Поиск надбавок"
            />
            {filteredOptions.length ? (
              <div className="project__allowances-picker">
                <Checkbox.Group
                  value={draftIds}
                  onChange={(values) => setDraftIds(values as string[])}
                  className="project__allowances-picker-list"
                >
                  {filteredOptions.map((allowance) => (
                    <Checkbox
                      key={allowance.allowance_id}
                      value={allowance.allowance_id}
                    >
                      <span className="project__allowances-option">
                        <span>{allowance.name}</span>
                        <span className="project__allowances-option-meta">
                          <Typography.Text type="secondary">
                            {formatAllowanceRate(allowance)}
                          </Typography.Text>
                          {!allowance.is_active && <Tag>В архиве</Tag>}
                        </span>
                      </span>
                    </Checkbox>
                  ))}
                </Checkbox.Group>
              </div>
            ) : (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Надбавки не найдены"
              />
            )}
          </>
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="В справочнике нет активных надбавок"
          />
        )}
      </Modal>
    </section>
  );
};

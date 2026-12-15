import {
  Alert,
  Button,
  Checkbox,
  Empty,
  Input,
  Popover,
  Select,
  Spin,
  Typography,
} from "antd";
import React, { useContext, useMemo, useRef, useState } from "react";
import type { CreateShiftReportsBulkPayload } from "../../../api/shift-reports.api";
import { NotificationContext } from "../../../contexts/NotificationContext";
import { getApiErrorMessage } from "../../../utils/getApiErrorMessage";
import { useCreateShiftReportsBulkMutation } from "../../../hooks/QueryActions/shift-reports/shift-reports.mutations";
import { usePlacesQuery } from "../../../queries/places";
import { useProjectPlaceRelationsQuery } from "../../../queries/projectPlaceRelations";
import { useAllowancesQuery } from "../../../queries/allowances";
import "./ProjectBulkAssignment.less";

interface Option {
  value: string;
  label: string;
}

interface ProjectBulkAssignmentProps {
  projectId: string;
  date: number;
  userOptions: Option[];
  usersLoading: boolean;
  usersError: boolean;
  disabled?: boolean;
}

const createIdempotencyKey = () => {
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
};

export const ProjectBulkAssignment = ({
  projectId,
  date,
  userOptions,
  usersLoading,
  usersError,
  disabled = false,
}: ProjectBulkAssignmentProps) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [selectedPlaces, setSelectedPlaces] = useState<string[]>([]);
  const [selectedAllowances, setSelectedAllowances] = useState<string[]>([]);
  const [submitError, setSubmitError] = useState<string>();
  const submitInProgress = useRef(false);
  const notificationApi = useContext(NotificationContext);
  const createBulkMutation = useCreateShiftReportsBulkMutation();
  const placesQuery = usePlacesQuery();
  const relationsQuery = useProjectPlaceRelationsQuery();
  const allowancesQuery = useAllowancesQuery({
    is_active: true,
    available_for_project_id: projectId,
  });

  const visibleUsers = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return normalizedSearch
      ? userOptions.filter((option) =>
          option.label.toLocaleLowerCase().includes(normalizedSearch),
        )
      : userOptions;
  }, [search, userOptions]);

  const placeOptions = useMemo(() => {
    const relatedPlaceIds = new Set(
      (relationsQuery.data ?? [])
        .filter((relation) => relation.project_id === projectId)
        .map((relation) => relation.place_id),
    );

    return (placesQuery.data ?? [])
      .filter((place) => relatedPlaceIds.has(place.place_id) && !place.deleted)
      .map((place) => ({ value: place.place_id, label: place.name }));
  }, [placesQuery.data, projectId, relationsQuery.data]);

  const placesLoading = placesQuery.isPending || relationsQuery.isPending;
  const placesError = placesQuery.isError || relationsQuery.isError;
  const allowances = allowancesQuery.data ?? [];
  const allowancesLoading = allowancesQuery.isPending;
  const allowancesError = allowancesQuery.isError;
  const isSubmitting = createBulkMutation.isPending;

  const toggleUser = (userId: string, checked: boolean) => {
    setSelectedUsers((current) =>
      checked
        ? current.includes(userId)
          ? current
          : [...current, userId]
        : current.filter((id) => id !== userId),
    );
  };

  const toggleVisibleUsers = (checked: boolean) => {
    const visibleIds = new Set(visibleUsers.map((user) => user.value));
    setSelectedUsers((current) => {
      const remaining = current.filter((id) => !visibleIds.has(id));
      return checked
        ? [...remaining, ...visibleUsers.map((user) => user.value)]
        : remaining;
    });
  };

  const handleSubmit = async () => {
    if (!selectedUsers.length || submitInProgress.current || isSubmitting) {
      return;
    }

    submitInProgress.current = true;
    setSubmitError(undefined);
    const payload: CreateShiftReportsBulkPayload = {
      user_ids: selectedUsers,
      date,
      project: projectId,
      places: selectedPlaces,
      signed: false,
      short_shift: false,
      allowances: selectedAllowances,
    };

    try {
      const response = await createBulkMutation.mutateAsync({
        payload,
        idempotencyKey: createIdempotencyKey(),
      });
      notificationApi?.success({
        message: "Смены назначены",
        description: `Создано смен: ${response.shift_report_ids.length}`,
        placement: "bottomRight",
        duration: 3,
      });
      setSelectedUsers([]);
      setSelectedPlaces([]);
      setSelectedAllowances([]);
      setSearch("");
      setOpen(false);
    } catch (error) {
      setSubmitError(
        getApiErrorMessage(
          error,
          "Не удалось создать смены. Проверьте данные.",
        ),
      );
    } finally {
      submitInProgress.current = false;
    }
  };

  const content = (
    <div className="project-bulk-assignment">
      {usersError && (
        <Alert
          type="error"
          showIcon
          message="Не удалось загрузить список сотрудников"
          className="project-bulk-assignment__alert"
        />
      )}
      {placesError && (
        <Alert
          type="error"
          showIcon
          message="Не удалось загрузить места работ"
          className="project-bulk-assignment__alert"
        />
      )}
      {allowancesError && (
        <Alert
          type="error"
          showIcon
          message="Не удалось загрузить надбавки спецификации"
          className="project-bulk-assignment__alert"
        />
      )}
      {submitError && (
        <Alert
          type="error"
          showIcon
          message={submitError}
          className="project-bulk-assignment__alert"
        />
      )}
      <Input.Search
        allowClear
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Найти сотрудника"
        disabled={usersLoading || usersError || isSubmitting}
      />
      <div className="project-bulk-assignment__toolbar">
        <Typography.Text type="secondary">
          Выбрано: {selectedUsers.length}
        </Typography.Text>
        {visibleUsers.length > 0 && (
          <Checkbox
            checked={visibleUsers.every((user) =>
              selectedUsers.includes(user.value),
            )}
            indeterminate={
              visibleUsers.some((user) => selectedUsers.includes(user.value)) &&
              visibleUsers.some((user) => !selectedUsers.includes(user.value))
            }
            onChange={(event) => toggleVisibleUsers(event.target.checked)}
            disabled={usersLoading || usersError || isSubmitting}
          >
            Выбрать найденных
          </Checkbox>
        )}
      </div>
      <Spin spinning={usersLoading}>
        {visibleUsers.length ? (
          <div className="project-bulk-assignment__users">
            {visibleUsers.map((user) => (
              <Checkbox
                key={user.value}
                checked={selectedUsers.includes(user.value)}
                onChange={(event) =>
                  toggleUser(user.value, event.target.checked)
                }
                disabled={usersError || isSubmitting}
              >
                {user.label}
              </Checkbox>
            ))}
          </div>
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={search ? "Ничего не найдено" : "Нет сотрудников"}
          />
        )}
      </Spin>
      <Select
        mode="multiple"
        showSearch
        allowClear
        maxTagCount="responsive"
        value={selectedPlaces}
        onChange={setSelectedPlaces}
        loading={placesLoading}
        disabled={placesLoading || placesError || isSubmitting}
        options={placeOptions}
        placeholder="Места работ (необязательно)"
        optionFilterProp="label"
        className="project-bulk-assignment__places"
        notFoundContent={placesLoading ? undefined : "Нет мест работ"}
      />
      <Select
        mode="multiple"
        showSearch
        allowClear
        maxTagCount="responsive"
        value={selectedAllowances}
        onChange={setSelectedAllowances}
        loading={allowancesLoading}
        disabled={allowancesLoading || allowancesError || isSubmitting}
        options={allowances.map((allowance) => ({
          value: allowance.allowance_id,
          label: `${allowance.name} (${allowance.type === "percentage" ? `${allowance.value}%` : `${allowance.value} ₽`})`,
        }))}
        placeholder="Надбавки (необязательно)"
        optionFilterProp="label"
        className="project-bulk-assignment__places"
        notFoundContent={allowancesLoading ? undefined : "Нет надбавок"}
      />
      <Button
        type="primary"
        block
        loading={isSubmitting}
        disabled={
          !selectedUsers.length ||
          usersError ||
          placesError ||
          allowancesError ||
          allowancesLoading
        }
        onClick={handleSubmit}
      >
        Назначить смены ({selectedUsers.length})
      </Button>
    </div>
  );

  return (
    <Popover
      trigger="click"
      open={open}
      onOpenChange={(nextOpen) => {
        if (isSubmitting) return;
        setOpen(nextOpen);
        if (!nextOpen) setSubmitError(undefined);
      }}
      content={content}
      placement="bottomLeft"
      overlayClassName="project-bulk-assignment-popover"
    >
      <Button disabled={disabled || usersLoading}>Добавить сотрудников</Button>
    </Popover>
  );
};

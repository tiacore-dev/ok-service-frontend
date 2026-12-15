import React, { useCallback, useMemo } from "react";
import { ActionDialog } from "../ActionDialog";
import { EditTwoTone, PlusCircleTwoTone } from "@ant-design/icons";
import { Alert, Checkbox, DatePicker, Form, Input, Select, Space } from "antd";
import { IShiftReport } from "../../../interfaces/shiftReports/IShiftReport";
import {
  clearCreateShiftReportState,
  editShiftReportAction,
} from "../../../store/modules/editableEntities/editableShiftReport";
import { useDispatch, useSelector } from "react-redux";
import { IState } from "../../../store/modules";
import "./EditableShiftReportDialog.less";
import dayjs, { Dayjs } from "dayjs";
import { dateFormat } from "../../../utils/dateConverter";
import { getCurrentRole, getCurrentUserId } from "../../../store/modules/auth";
import { RoleId } from "../../../interfaces/roles/IRole";
import { selectFilterHandler } from "../../../utils/selectFilterHandler";
import {
  useCreateShiftReportMutation,
  useEditShiftReportMutation,
} from "../../../hooks/QueryActions/shift-reports/shift-reports.mutations";
import { useUsersMap } from "../../../queries/users";
import { useObjectsMap } from "../../../queries/objects";
import {
  useProjectsMap,
  useProjectStatusesQuery,
} from "../../../queries/projects";
import { useAllowancesQuery } from "../../../queries/allowances";

interface IEditableShiftReportDialogProps {
  shiftReport?: IShiftReport;
  iconOnly?: boolean;
}

export const EditableShiftReportDialog = (
  props: IEditableShiftReportDialogProps,
) => {
  const { shiftReport, iconOnly } = props;
  const [object, setObject] = React.useState("");
  const { mutate: editReportMutation } = useEditShiftReportMutation();
  const { mutate: createReportMutation } = useCreateShiftReportMutation();

  const buttonText = shiftReport ? "Редактировать" : "Создать";
  const popoverText = shiftReport
    ? "Редактировать отчет по смене"
    : "Создать отчет по смене";
  const buttonIcon = shiftReport ? (
    <EditTwoTone twoToneColor="#ff1616" />
  ) : (
    <PlusCircleTwoTone twoToneColor="#ff1616" />
  );
  const modalTitle = shiftReport
    ? "Редактирование отчета по смене"
    : "Создание отчета по смене";

  const userId = useSelector(getCurrentUserId);
  const role = useSelector(getCurrentRole);
  const canSetShortShift =
    role === RoleId.ADMIN ||
    role === RoleId.MANAGER ||
    role === RoleId.PROJECT_LEADER;

  const dispatch = useDispatch();

  const data = useSelector(
    (state: IState) => state.editableEntities.editableShiftReport,
  );

  const { objects } = useObjectsMap();
  const objectMap = objects.map((el) => ({
    label: el.name,
    value: el.object_id,
  }));

  const { projects: projectsList, projectsMap } = useProjectsMap();
  const { data: projectStatuses = [] } = useProjectStatusesQuery();
  const inProgressStatus = projectStatuses.find(
    (status) => status.value === "in_progress",
  )?.value;

  const filteredProjectMapData = useMemo(
    () =>
      projectsList.filter(
        (el) =>
          (!object || el.object === object) && el.status === inProgressStatus,
      ),
    [projectsList, object, inProgressStatus],
  );

  const projectMap = useMemo(
    () =>
      filteredProjectMapData.map((el) => ({
        label: el.name,
        value: el.project_id,
      })),
    [filteredProjectMapData],
  );

  const { users } = useUsersMap();
  const { data: availableAllowances = [], isPending: allowancesPending } =
    useAllowancesQuery(
      {
        is_active: true,
        available_for_project_id: data.project || undefined,
      },
      { enabled: role !== RoleId.USER && Boolean(data.project) },
    );
  const allowanceOptions = useMemo(() => {
    const optionsById = new Map<string, { label: string; value: string }>();
    availableAllowances.forEach((allowance) => {
      const amountLabel =
        allowance.type === "percentage"
          ? `${allowance.value}%`
          : `${allowance.value} ₽`;
      optionsById.set(allowance.allowance_id, {
        label: `${allowance.name} (${amountLabel})`,
        value: allowance.allowance_id,
      });
    });

    if (shiftReport?.project === data.project) {
      (shiftReport.allowances ?? []).forEach((allowance) => {
        const amountLabel =
          allowance.type === "percentage"
            ? `${allowance.value}%`
            : `${allowance.value} ₽`;
        optionsById.set(allowance.allowance_id, {
          label: `${allowance.name} (${amountLabel}${allowance.source === "automatic" ? ", автоматически" : ""})`,
          value: allowance.allowance_id,
        });
      });
    }

    return Array.from(optionsById.values());
  }, [availableAllowances, data.project, shiftReport]);
  const userMap = users
    .filter((user) => user.role === RoleId.USER || user.user_id === userId)
    .map((el) => ({
      label: el.name,
      value: el.user_id,
    }));

  const { sent, ...shiftReportData } = data;
  const canEditComment =
    !shiftReport || (shiftReport.user === userId && !data.signed);

  const handleConfirm = useCallback(() => {
    const { allowance_ids, night_shift, extreme_conditions, ...editableData } =
      shiftReportData;
    const hasLegacyAllowanceFlags = Boolean(
      shiftReport?.night_shift || shiftReport?.extreme_conditions,
    );
    const reportData = {
      ...editableData,
      ...(hasLegacyAllowanceFlags ? { night_shift, extreme_conditions } : {}),
      ...(hasLegacyAllowanceFlags ? {} : { allowances: allowance_ids }),
    };
    if (shiftReport) {
      editReportMutation({
        report_id: shiftReport.shift_report_id,
        reportData,
      });
    } else {
      const createData = {
        ...reportData,
        user: role === RoleId.USER ? userId : shiftReportData.user,
      };
      createReportMutation(createData);
    }
  }, [
    shiftReport,
    shiftReportData,
    editReportMutation,
    createReportMutation,
    role,
    userId,
  ]);

  const handeOpen = useCallback(() => {
    if (shiftReport) {
      dispatch(editShiftReportAction.setShiftReportData(shiftReport));
      setObject(projectsMap[shiftReport.project]?.object ?? "");
    } else {
      dispatch(clearCreateShiftReportState());
    }
  }, [shiftReport, dispatch, projectsMap]);

  const date: Dayjs = data.date ? dayjs(data.date) : null;
  const handleDateChange = useCallback((value: Dayjs) => {
    dispatch(editShiftReportAction.setDate(value ? value.valueOf() : null));
  }, []);

  React.useEffect(() => {
    if (!shiftReport && !data.project && filteredProjectMapData.length === 1) {
      dispatch(
        editShiftReportAction.setProject(filteredProjectMapData[0].project_id),
      );
    }
  }, [filteredProjectMapData, shiftReport, data.project, dispatch]);

  return (
    <ActionDialog
      modalOkText="Сохранить"
      onConfirm={handleConfirm}
      onOpen={handeOpen}
      buttonText={iconOnly ? "" : buttonText}
      popoverText={iconOnly && popoverText}
      buttonType="primary"
      buttonIcon={buttonIcon}
      modalTitle={modalTitle}
      modalText={
        <Space className="editable_shiftReport_dialog">
          <Form layout="horizontal" className="editable-shift-report__form">
            {role !== RoleId.USER && (
              <Form.Item
                labelCol={{ span: 6 }}
                wrapperCol={{ span: 18 }}
                label="Исполнитель"
              >
                <Select
                  showSearch
                  filterOption={selectFilterHandler}
                  value={data.user}
                  onChange={(value: string) =>
                    dispatch(editShiftReportAction.setUser(value))
                  }
                  options={userMap}
                  disabled={sent}
                />
              </Form.Item>
            )}
            <Form.Item
              labelCol={{ span: 6 }}
              wrapperCol={{ span: 18 }}
              label="Дата"
            >
              <DatePicker
                value={date}
                onChange={handleDateChange}
                format={dateFormat}
                onFocus={(e) => e.target.blur()}
              />
            </Form.Item>
            <Form.Item
              labelCol={{ span: 6 }}
              wrapperCol={{ span: 18 }}
              label="Объект"
            >
              <Select
                showSearch
                filterOption={selectFilterHandler}
                value={object}
                onChange={setObject}
                options={objectMap}
                disabled={sent}
              />
            </Form.Item>
            <Form.Item
              labelCol={{ span: 6 }}
              wrapperCol={{ span: 18 }}
              label="Спецификация"
            >
              <Select
                showSearch
                filterOption={selectFilterHandler}
                value={data.project}
                onChange={(value: string) =>
                  dispatch(editShiftReportAction.setProject(value))
                }
                options={projectMap}
                disabled={sent}
              />
            </Form.Item>

            <Form.Item
              labelCol={{ span: 6 }}
              wrapperCol={{ span: 18 }}
              label="Комментарий"
            >
              <Input.TextArea
                value={data.comment}
                onChange={(event) =>
                  dispatch(editShiftReportAction.setComment(event.target.value))
                }
                autoSize={{ minRows: 3, maxRows: 6 }}
                disabled={sent || !canEditComment}
              />
            </Form.Item>
            {role !== RoleId.USER &&
              (shiftReport?.night_shift || shiftReport?.extreme_conditions ? (
                <Form.Item label="Начисления">
                  <Alert
                    type="info"
                    showIcon
                    message="Для этой исторической смены сохранены прежние условия начисления. Они останутся без изменений."
                  />
                </Form.Item>
              ) : (
                <Form.Item
                  labelCol={{ span: 6 }}
                  wrapperCol={{ span: 18 }}
                  label="Надбавки"
                >
                  <Select
                    mode="multiple"
                    allowClear
                    showSearch
                    filterOption={selectFilterHandler}
                    value={data.allowance_ids}
                    onChange={(value: string[]) =>
                      dispatch(editShiftReportAction.setAllowanceIds(value))
                    }
                    loading={allowancesPending}
                    disabled={sent || !data.project || allowancesPending}
                    options={allowanceOptions}
                    placeholder={
                      data.project
                        ? "Выберите надбавки"
                        : "Сначала выберите спецификацию"
                    }
                  />
                </Form.Item>
              ))}
            {canSetShortShift && (
              <Form.Item
                labelCol={{ span: 10 }}
                wrapperCol={{ span: 14 }}
                label="Неполная смена"
              >
                <Checkbox
                  checked={data.short_shift}
                  onChange={() =>
                    dispatch(editShiftReportAction.toggleShortShift())
                  }
                  disabled={sent}
                />
              </Form.Item>
            )}
            {role !== RoleId.USER && shiftReport?.signed && (
              <Form.Item
                labelCol={{ span: 10 }}
                wrapperCol={{ span: 14 }}
                label="Согласовано"
              >
                <Checkbox
                  checked={data.signed}
                  onChange={() =>
                    dispatch(editShiftReportAction.toggleSigned())
                  }
                  disabled={sent}
                />
              </Form.Item>
            )}
          </Form>
        </Space>
      }
    />
  );
};

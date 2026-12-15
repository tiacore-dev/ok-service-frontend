"use client";

import * as React from "react";
import { Breadcrumb, Card, Layout, Spin, Table, Tag, Typography } from "antd";
import Title from "antd/es/typography/Title";
import { useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { useQueryClient } from "@tanstack/react-query";
import { isMobile } from "../../utils/isMobile";
import { Link } from "react-router-dom";
import type { IShiftReportDetail } from "../../interfaces/shiftReportDetails/IShiftReportDetail";
import type { IShiftReportDetailsListColumn } from "../../interfaces/shiftReportDetails/IShiftReportDetailsList";
import { useShiftReportDetailsQuery } from "../../hooks/QueryActions/shift-reports/shift-reports-details/shift-report-details.query";
import { useUsersMap } from "../../queries/users";
import { RoleId } from "../../interfaces/roles/IRole";
import { getCurrentRole, getCurrentUserId } from "../../store/modules/auth";
import { useShiftReportQuery } from "../../hooks/QueryActions/shift-reports/shift-reports.query";
import {
  useFinishShiftReportMutation,
  useHardDeleteShiftReportMutation,
  useRestoreShiftReportMutation,
  useSignShiftReportMutation,
  useStartShiftReportMutation,
  useSoftDeleteShiftReportMutation,
} from "../../hooks/QueryActions/shift-reports/shift-reports.mutations";
import {
  useDeleteShiftReportDetailMutation,
  useEditShiftReportDetailMutation,
} from "../../hooks/QueryActions/shift-reports/shift-reports-details/shift-report-details.mutations";
import { useImportShiftReportMutation } from "../../hooks/QueryActions/shift-reports/shift-report-import.mutations";
import {
  EditableShiftReportDetailDialog,
  type SubmittedShiftReportDetail,
} from "./EditableShiftReportDetailDialog";
import { useObjectsMap } from "../../queries/objects";
import { useProjectsMap, useProjectStatQuery } from "../../queries/projects";
import {
  projectWorksKeys,
  useProjectWorksMap,
  useProjectWorksSelectPageFetcher,
} from "../../queries/projectWorks";
import { useWorksQuery } from "../../queries/works";
import { usePlacesQuery } from "../../queries/places";
import { ShiftReportMaterialsTable } from "./ShiftReportMaterialsTable";
import { ShiftReportHeader } from "./ShiftReportHeader";
import { ShiftReportInfoCard } from "./ShiftReportInfoCard";
import { ShiftReportActions } from "./ShiftReportActions";
import { createShiftReportColumns } from "./shiftReport.table";
import { useShiftReportMap } from "./useShiftReportMap";
import { useShiftReportShiftActions } from "./useShiftReportShiftActions";
import "./shiftReport.less";
import { ShiftReportPlaces } from "./ShiftReportPlaces";
import { ShiftReportAttachments } from "./ShiftReportAttachments";
import { ShiftCompletionModal } from "./ShiftCompletionModal";
import { useShiftStandardsQuery } from "../../queries/shiftStandards";
import { ReportCommentsSection } from "../../components/ReportComments/ReportCommentsSection";
import {
  getShiftDetailSaveError,
  getShiftDetailWorkError,
  getShiftWorkAvailability,
  getUnavailableShiftWorkIds,
} from "../../utils/shiftWorkAvailability";
import { formatNumber } from "../../utils/formatNumber";
import type { AsyncSelectOption } from "../../components/AsyncSelect";
import type { IProjectWorksList } from "../../interfaces/projectWorks/IProjectWorksList";

export const ShiftReport = () => {
  const currentRole = useSelector(getCurrentRole);
  const currentUserId = useSelector(getCurrentUserId);
  const queryClient = useQueryClient();
  const { Content } = Layout;
  const mobile = isMobile();

  // Query hooks
  const routeParams = useParams();
  const { data: shiftReportData, isLoading: isShiftReportLoading } =
    useShiftReportQuery(routeParams.shiftId);
  const { data: shiftReportDetailsData, isLoading: isDetailsLoading } =
    useShiftReportDetailsQuery(routeParams.shiftId);
  const {
    data: allPlaces = [],
    isPending: isObjectPlacesPending,
    isError: isObjectPlacesError,
  } = usePlacesQuery();

  // Mutation hooks
  const { mutate: startShiftMutation } = useStartShiftReportMutation();
  const { mutate: finishShiftMutation } = useFinishShiftReportMutation();
  const { mutate: signShiftReportMutation } = useSignShiftReportMutation();
  const { mutate: deleteReportMutation } = useSoftDeleteShiftReportMutation();
  const { mutate: restoreReportMutation } = useRestoreShiftReportMutation();
  const { mutate: hardDeleteReportMutation } =
    useHardDeleteShiftReportMutation();
  const { mutateAsync: importShiftReport } = useImportShiftReportMutation();
  const { mutateAsync: editDetail } = useEditShiftReportDetailMutation();
  const { mutate: deleteDetail } = useDeleteShiftReportDetailMutation();

  // State for modal
  const [modalVisible, setModalVisible] = React.useState(false);
  const [currentRecord, setCurrentRecord] =
    React.useState<IShiftReportDetailsListColumn | null>(null);
  const [loading, setLoading] = React.useState(false);
  const saveInProgressRef = React.useRef(false);
  const importIdempotencyKeyRef = React.useRef<string>();
  const [saveError, setSaveError] = React.useState<string>();
  const [serverBlockedWorkIds, setServerBlockedWorkIds] = React.useState<
    Set<string>
  >(new Set());
  const [isCompletionModalOpen, setCompletionModalOpen] = React.useState(false);
  const [completionTime, setCompletionTime] = React.useState<number>();

  // API actions
  const {
    usersMap,
    isPending: usersPending,
    isFetching: usersFetching,
    isError: usersError,
  } = useUsersMap();
  const { data: shiftStandards = [] } = useShiftStandardsQuery({
    enabled: isCompletionModalOpen,
  });
  const { objectsMap } = useObjectsMap();
  const { projectsMap } = useProjectsMap({
    enabled: Boolean(shiftReportData?.project),
  });
  const { data: projectStat } = useProjectStatQuery(
    shiftReportData?.project ?? "",
    { enabled: Boolean(shiftReportData?.project) },
  );
  const {
    projectWorksMap,
    isPending: projectWorksPending,
    isFetching: projectWorksFetching,
    isError: projectWorksError,
  } = useProjectWorksMap(shiftReportData?.project, {
    enabled: Boolean(shiftReportData?.project),
  });
  const fetchProjectWorksPage = useProjectWorksSelectPageFetcher(
    shiftReportData?.project ?? "",
  );
  const [worksPageCount, setWorksPageCount] = React.useState(1);
  const worksQueries = useWorksQuery(
    Array.from({ length: worksPageCount }, (_, pageIndex) => ({
      params: {
        offset: pageIndex * 500,
        limit: 500,
        sort_by: "work_id",
        sort_order: "asc" as const,
      },
    })),
  );
  const worksData = worksQueries.works;
  const worksMap = worksQueries.worksMap;
  const worksPending = worksQueries.isPending;
  const worksFetching = worksQueries.isFetching;
  const worksError = worksQueries.isError;
  const worksTotal = worksQueries.queries[0]?.data?.total ?? 0;
  React.useEffect(() => {
    const requiredPageCount = Math.max(1, Math.ceil(worksTotal / 500));
    if (requiredPageCount !== worksPageCount) {
      setWorksPageCount(requiredPageCount);
    }
  }, [worksPageCount, worksTotal]);
  const performerCategory = shiftReportData
    ? usersMap[shiftReportData.user]?.category
    : undefined;
  const optionsLoading =
    usersPending ||
    usersFetching ||
    worksPending ||
    worksFetching ||
    projectWorksPending ||
    projectWorksFetching;
  const optionsError =
    usersError || worksError || projectWorksError
      ? "Не удалось загрузить данные для выбора работы"
      : !optionsLoading && performerCategory == null
        ? "Не удалось определить разряд сотрудника смены"
        : undefined;
  React.useEffect(() => {
    setServerBlockedWorkIds(new Set());
    setSaveError(undefined);
  }, [routeParams.shiftId, performerCategory, worksData]);
  const stat = React.useMemo(() => projectStat?.stats ?? {}, [projectStat]);

  const projectData = React.useMemo(
    () => (shiftReportData ? projectsMap[shiftReportData.project] : undefined),
    [projectsMap, shiftReportData],
  );
  const objectId = projectData?.object;
  const hasObjectPlaces = React.useMemo(
    () =>
      !objectId ||
      allPlaces.some((place) => place.object_id === objectId && !place.deleted),
    [allPlaces, objectId],
  );
  const showShiftPlaces =
    isObjectPlacesPending || isObjectPlacesError || hasObjectPlaces;

  const hasShiftReport = Boolean(shiftReportData);
  const isSigned = Boolean(shiftReportData?.signed);

  const canManageReport = React.useMemo(
    () => currentRole !== RoleId.USER || !isSigned,
    [currentRole, isSigned],
  );
  const isShiftExecutor =
    Boolean(currentUserId) && currentUserId === shiftReportData?.user;
  const isProjectLeader =
    Boolean(currentUserId) && currentUserId === projectData?.project_leader;
  const isProjectLeaderForShiftPlaces =
    currentRole === RoleId.PROJECT_LEADER && isProjectLeader;
  const canEdit =
    !shiftReportData?.deleted &&
    (isSigned
      ? currentRole === RoleId.ADMIN ||
        currentRole === RoleId.MANAGER ||
        isProjectLeader
      : canManageReport);
  const canEditPlaces =
    !shiftReportData?.deleted &&
    (currentRole === RoleId.ADMIN ||
      isProjectLeaderForShiftPlaces ||
      (!isSigned && isShiftExecutor));
  const canViewShiftPlaces =
    currentRole === RoleId.ADMIN ||
    currentRole === RoleId.MANAGER ||
    currentRole === RoleId.PROJECT_LEADER ||
    isShiftExecutor;
  const canViewAttachments =
    isShiftExecutor ||
    isProjectLeader ||
    currentRole === RoleId.PROJECT_LEADER ||
    currentRole === RoleId.MANAGER ||
    currentRole === RoleId.ADMIN;
  const canManageAttachments =
    !shiftReportData?.deleted &&
    (currentRole === RoleId.ADMIN ||
      currentRole === RoleId.MANAGER ||
      isProjectLeader ||
      (!isSigned && isShiftExecutor));
  const isAdmin = currentRole === RoleId.ADMIN;
  const canDelete =
    !shiftReportData?.deleted && (isSigned ? isAdmin : canManageReport);
  const canRestore =
    Boolean(shiftReportData?.deleted) && (isSigned ? isAdmin : canManageReport);
  const canHardDelete = canRestore;
  const canCancelByLeave =
    !shiftReportData?.deleted &&
    !shiftReportData?.date_start &&
    currentRole !== RoleId.USER;

  const userName = React.useMemo(
    () => (shiftReportData ? usersMap[shiftReportData.user]?.name : undefined),
    [shiftReportData, usersMap],
  );
  const shiftStandard = React.useMemo(() => {
    const userCategory = shiftReportData
      ? usersMap[shiftReportData.user]?.category
      : undefined;
    return shiftStandards.find(
      (standard) => standard.category === userCategory,
    );
  }, [shiftReportData, shiftStandards, usersMap]);

  const projectName = projectData?.name;
  const projectLeaderName = projectData
    ? usersMap[projectData.project_leader]?.name ?? projectData.project_leader
    : undefined;

  const objectName = React.useMemo(
    () => (objectId ? objectsMap[objectId]?.name : undefined),
    [objectId, objectsMap],
  );

  const canSign = !isSigned && currentRole !== RoleId.USER;

  const getProjectWorkOption = React.useCallback(
    (projectWork: IProjectWorksList): AsyncSelectOption => {
      const availability = getShiftWorkAvailability(
        worksMap[projectWork.work],
        performerCategory,
        serverBlockedWorkIds,
      );
      return {
        label: availability.available
          ? projectWork.project_work_name
          : `${projectWork.project_work_name} — ${availability.reason}`,
        value: projectWork.project_work_id ?? "",
        disabled: !availability.available,
        title: availability.reason,
      };
    },
    [worksMap, performerCategory, serverBlockedWorkIds],
  );
  const selectedProjectWorkOption = React.useMemo(() => {
    if (!currentRecord) return undefined;
    const projectWorkId =
      typeof currentRecord.project_work === "string"
        ? currentRecord.project_work
        : currentRecord.project_work?.project_work_id;
    if (!projectWorkId) return undefined;
    const projectWork = projectWorksMap[projectWorkId];
    if (projectWork) return getProjectWorkOption(projectWork);

    const availability = getShiftWorkAvailability(
      worksMap[currentRecord.work],
      performerCategory,
      serverBlockedWorkIds,
    );
    const projectWorkName =
      typeof currentRecord.project_work === "string"
        ? currentRecord.project_work
        : currentRecord.project_work?.name ?? projectWorkId;
    return {
      value: projectWorkId,
      label: availability.available
        ? projectWorkName
        : `${projectWorkName} — ${availability.reason}`,
      disabled: !availability.available,
      title: availability.reason,
    };
  }, [
    currentRecord,
    projectWorksMap,
    getProjectWorkOption,
    worksMap,
    performerCategory,
    serverBlockedWorkIds,
  ]);
  const validateSelection = React.useCallback(
    (values: { project_work: string; quantity: number }) => {
      if (optionsLoading) return "Подождите загрузки работ";
      if (optionsError) return optionsError;
      const projectWork = projectWorksMap[values.project_work];
      if (!projectWork) return "Работа спецификации не найдена";
      return getShiftDetailWorkError(
        worksMap[projectWork.work],
        performerCategory,
        Number(values.quantity),
        currentRecord ?? undefined,
        serverBlockedWorkIds,
      );
    },
    [
      optionsLoading,
      optionsError,
      projectWorksMap,
      worksMap,
      performerCategory,
      currentRecord,
      serverBlockedWorkIds,
    ],
  );
  React.useEffect(() => {
    setSaveError(undefined);
  }, [modalVisible, currentRecord]);

  const {
    mapStartCoordinates,
    mapEndCoordinates,
    startDistance,
    endDistance,
    canShowStartMapButton,
    canShowEndMapButton,
  } = useShiftReportMap({
    shiftReport: shiftReportData,
    objectId,
    objectsMap,
    currentRole,
  });

  const {
    canStartShift,
    canCompleteShift,
    handleStartShift,
    handleCompleteShift,
    isStartingShift,
    isCompletingShift,
  } = useShiftReportShiftActions({
    shiftReport: shiftReportData,
    currentUserId,
    currentRole,
    objectId,
    objectsMap,
    startShiftMutation,
    finishShiftMutation,
  });

  const openCompletionModal = React.useCallback(() => {
    setCompletionTime(Date.now());
    setCompletionModalOpen(true);
  }, []);

  React.useEffect(() => {
    if (shiftReportData?.date_end) {
      setCompletionModalOpen(false);
    }
  }, [shiftReportData?.date_end]);

  const handleAdd = React.useCallback(() => {
    setCurrentRecord(null);
    setModalVisible(true);
  }, []);

  const shiftReportDetails = React.useMemo(
    () => shiftReportDetailsData ?? [],
    [shiftReportDetailsData],
  );

  const shiftReportDetailsRows = React.useMemo<IShiftReportDetailsListColumn[]>(
    () =>
      shiftReportDetails.map((doc, index) => ({
        ...doc,
        key:
          doc.shift_report_detail_id ??
          `${doc.shift_report?.id ?? "shift"}-${index}`,
      })),
    [shiftReportDetails],
  );

  const totalSum = React.useMemo(() => {
    if (!shiftReportDetails.length) return 0;
    return shiftReportDetails.reduce(
      (acc: number, val) => acc + (val.summ || 0),
      0,
    );
  }, [shiftReportDetails]);

  const savedAllowancesSum = (shiftReportData?.allowances ?? []).reduce(
    (sum, allowance) => sum + allowance.amount,
    0,
  );
  const allowances = shiftReportData?.allowances ?? [];
  const hasAllowances = allowances.length > 0;
  const hasPayrollSummary = Boolean(
    hasAllowances ||
      shiftReportData?.night_shift ||
      shiftReportData?.extreme_conditions ||
      shiftReportData?.shift_report_payroll_sum != null ||
      shiftReportDetails.length > 0,
  );
  const payrollBaseSum = shiftReportData?.signed
    ? shiftReportData.shift_report_details_sum ?? totalSum
    : totalSum;
  const displayedPayrollSum = shiftReportData?.signed
    ? shiftReportData.shift_report_payroll_sum ??
      payrollBaseSum + savedAllowancesSum
    : payrollBaseSum + savedAllowancesSum;

  const edit = React.useCallback((record: IShiftReportDetailsListColumn) => {
    setCurrentRecord(record);
    setModalVisible(true);
  }, []);

  const handleSave = React.useCallback(
    async (values: SubmittedShiftReportDetail) => {
      const validationError = validateSelection(values);
      if (validationError) {
        setSaveError(validationError);
        return;
      }
      if (saveInProgressRef.current) return;
      saveInProgressRef.current = true;
      try {
        setLoading(true);
        setSaveError(undefined);

        if (shiftReportData) {
          const projectWork = projectWorksMap[values.project_work];
          if (!projectWork) {
            throw new Error("Работа спецификации не найдена");
          }
          if (currentRecord) {
            const row = {
              project_work: values.project_work,
              work: projectWork.work,
              quantity: Number(values.quantity),
              shift_report: shiftReportData.shift_report_id,
            };
            await editDetail({
              id: currentRecord.shift_report_detail_id,
              data: row,
            });
          } else {
            await importShiftReport({
              payload: {
                shift_report: shiftReportData.shift_report_id,
                items: [
                  {
                    project_work: values.project_work,
                    quantity: Number(values.quantity),
                    materials: values.materials,
                  },
                ],
              },
              projectId: shiftReportData.project,
              idempotencyKey: (importIdempotencyKeyRef.current ??=
                crypto.randomUUID()),
            });
          }
          importIdempotencyKeyRef.current = undefined;
          setModalVisible(false);
          setCurrentRecord(null);
        }
      } catch (error) {
        setSaveError(getShiftDetailSaveError(error));
        const ids = getUnavailableShiftWorkIds(error);
        if (ids) {
          const workId = projectWorksMap[values.project_work]?.work;
          setServerBlockedWorkIds(
            (current) =>
              new Set([...current, ...ids, ...(workId ? [workId] : [])]),
          );
        }
      } finally {
        saveInProgressRef.current = false;
        setLoading(false);
      }
    },
    [
      currentRecord,
      editDetail,
      importShiftReport,
      projectWorksMap,
      shiftReportData,
      validateSelection,
    ],
  );

  const handleDelete = React.useCallback(
    (key: string) => {
      if (shiftReportData) {
        deleteDetail({
          id: key,
          shiftReportId: shiftReportData.shift_report_id,
        });
      }
    },
    [deleteDetail, shiftReportData],
  );

  const workRender = React.useCallback(
    (work: string) => worksMap[work]?.name,
    [worksMap],
  );

  const columns = React.useMemo(
    () =>
      createShiftReportColumns({
        canEdit,
        currentRole,
        hasShiftReport,
        isSigned,
        mobile,
        onEdit: edit,
        onDelete: handleDelete,
        workNameById: workRender,
      }),
    [
      canEdit,
      currentRole,
      edit,
      handleDelete,
      hasShiftReport,
      isSigned,
      mobile,
      workRender,
    ],
  );

  const handleDeleteShiftReport = React.useCallback(() => {
    if (
      !shiftReportData?.shift_report_id ||
      (shiftReportData.signed && currentRole !== RoleId.ADMIN)
    ) {
      return;
    }
    deleteReportMutation(shiftReportData.shift_report_id);
  }, [
    deleteReportMutation,
    currentRole,
    shiftReportData?.shift_report_id,
    shiftReportData?.signed,
  ]);

  const handleRestoreShiftReport = React.useCallback(() => {
    if (!shiftReportData?.shift_report_id) return;
    restoreReportMutation(shiftReportData.shift_report_id);
  }, [restoreReportMutation, shiftReportData?.shift_report_id]);

  const handleHardDeleteShiftReport = React.useCallback(() => {
    if (!shiftReportData?.shift_report_id || !canHardDelete) return;
    hardDeleteReportMutation(shiftReportData.shift_report_id);
  }, [
    canHardDelete,
    hardDeleteReportMutation,
    shiftReportData?.shift_report_id,
  ]);

  const handleLeaveCreated = React.useCallback(async () => {
    if (!shiftReportData?.shift_report_id) return;
    await queryClient.invalidateQueries({
      queryKey: ["shiftReport", shiftReportData.shift_report_id],
    });
  }, [queryClient, shiftReportData?.shift_report_id]);

  const handleOnSign = React.useCallback(() => {
    if (!shiftReportData?.shift_report_id) return;
    signShiftReportMutation(shiftReportData.shift_report_id);
  }, [shiftReportData?.shift_report_id, signShiftReportMutation]);

  const checkedData = React.useMemo<IShiftReportDetailsListColumn[]>(() => {
    if (!stat || !shiftReportDetailsRows.length) return shiftReportDetailsRows;

    return shiftReportDetailsRows.map((el) => {
      if (stat[el.work]) {
        const statEl = stat[el.work];
        const check = `Завершено: ${statEl.shift_report_details_quantity} из ${statEl.project_work_quantity} Доступно: ${Math.max(
          statEl.project_work_quantity - statEl.shift_report_details_quantity,
          0,
        )}`;

        return {
          ...el,
          check,
          blocked:
            statEl.project_work_quantity -
              statEl.shift_report_details_quantity <
            el.quantity,
        };
      }
      return el;
    });
  }, [shiftReportDetailsRows, stat]);

  const disabled = React.useMemo(
    () => checkedData.some((el) => el?.blocked),
    [checkedData],
  );

  const detailDialogInitialValues = React.useMemo<
    Partial<IShiftReportDetail> | undefined
  >(
    () =>
      currentRecord
        ? {
            project_work:
              typeof currentRecord.project_work === "string"
                ? currentRecord.project_work
                : currentRecord.project_work?.project_work_id,
            quantity: currentRecord.quantity,
          }
        : undefined,
    [currentRecord],
  );

  const isLoading = isShiftReportLoading || isDetailsLoading;

  if (isLoading) {
    return <Spin />;
  }

  if (!shiftReportData) {
    return <div>Отчет не найден</div>;
  }

  return (
    <>
      <Breadcrumb
        className="breadcrumb"
        items={[
          { title: <Link to="/home">Главная</Link> },
          { title: <Link to="/shifts">Смены</Link> },
          {
            title: `Смена № ${shiftReportData.number?.toString().padStart(5, "0")}`,
          },
        ]}
      />

      <Content className="shift-report__content">
        <ShiftReportHeader
          shiftReport={shiftReportData}
          userName={userName}
          canEdit={canEdit}
          canDelete={canDelete}
          canRestore={canRestore}
          canHardDelete={canHardDelete}
          canCancelByLeave={canCancelByLeave}
          onDelete={handleDeleteShiftReport}
          onRestore={handleRestoreShiftReport}
          onHardDelete={handleHardDeleteShiftReport}
          onLeaveCreated={handleLeaveCreated}
        />

        <div
          className={`shift-report__overview${showShiftPlaces && canViewShiftPlaces ? "" : " shift-report__overview--single"}`}
        >
          <ShiftReportInfoCard
            shiftReport={shiftReportData}
            objectName={objectName}
            projectName={projectName}
            projectLeaderName={projectLeaderName}
            userName={userName}
            startDistance={startDistance}
            endDistance={endDistance}
            canShowStartMapButton={canShowStartMapButton}
            canShowEndMapButton={canShowEndMapButton}
            mapStartCoordinates={mapStartCoordinates}
            mapEndCoordinates={mapEndCoordinates}
            canStartShift={canStartShift}
            canCompleteShift={canCompleteShift}
            onStartShift={handleStartShift}
            onCompleteShift={openCompletionModal}
            isStartingShift={isStartingShift}
            isCompletingShift={isCompletingShift}
            canSign={canSign}
            onSign={handleOnSign}
            signDisabled={disabled}
          />

          {showShiftPlaces && canViewShiftPlaces && (
            <section className="shift-report__places-section">
              <Card className="shift-report__places-card">
                <ShiftReportPlaces
                  shiftReportId={shiftReportData.shift_report_id}
                  projectId={shiftReportData.project}
                  canEdit={canEditPlaces}
                  canEditComment={canEditPlaces}
                />
              </Card>
            </section>
          )}
        </div>

        <ShiftReportActions
          canEdit={canEdit}
          onAdd={handleAdd}
          shiftId={routeParams.shiftId || ""}
          totalSum={totalSum}
          mobile={mobile}
        />

        {completionTime && (
          <ShiftCompletionModal
            open={isCompletionModalOpen}
            shiftReport={shiftReportData}
            completedAt={completionTime}
            totalSum={totalSum}
            shiftStandard={shiftStandard}
            loading={isCompletingShift}
            onConfirm={handleCompleteShift}
            onCancel={() => setCompletionModalOpen(false)}
          />
        )}

        <Table
          pagination={false}
          bordered={!mobile}
          dataSource={checkedData}
          columns={columns}
          loading={isDetailsLoading}
          className="shift-report__table"
          summary={() => {
            if (!hasPayrollSummary) return null;

            const summaryColSpan = columns.filter(
              (column) => !column.hidden,
            ).length;

            return (
              <Table.Summary>
                {hasAllowances && (
                  <>
                    <Table.Summary.Row>
                      <Table.Summary.Cell
                        index={0}
                        colSpan={summaryColSpan}
                        className="shift-report__summary-cell"
                      >
                        <div className="shift-report__summary-line">
                          <span>Сумма работ</span>
                          <span>{formatNumber(payrollBaseSum)}</span>
                        </div>
                      </Table.Summary.Cell>
                    </Table.Summary.Row>
                    {allowances.map((allowance) => (
                      <Table.Summary.Row key={allowance.allowance_id}>
                        <Table.Summary.Cell
                          index={0}
                          colSpan={summaryColSpan}
                          className="shift-report__summary-cell"
                        >
                          <div className="shift-report__summary-line">
                            <span className="shift-report__payroll-allowance-name">
                              {allowance.name}
                              <Typography.Text type="secondary">
                                {allowance.type === "percentage"
                                  ? `${allowance.value}%`
                                  : formatNumber(allowance.value)}
                              </Typography.Text>
                              {allowance.source === "automatic" && (
                                <Tag color="blue">По периоду</Tag>
                              )}
                              {allowance.source === "manual" && (
                                <Tag>По спецификации</Tag>
                              )}
                            </span>
                            <span>{`${allowance.amount > 0 ? "+" : ""}${formatNumber(allowance.amount)}`}</span>
                          </div>
                        </Table.Summary.Cell>
                      </Table.Summary.Row>
                    ))}
                  </>
                )}
                <Table.Summary.Row>
                  <Table.Summary.Cell
                    index={0}
                    colSpan={summaryColSpan}
                    className="shift-report__summary-cell shift-report__summary-cell--total"
                  >
                    <div className="shift-report__summary-line shift-report__summary-line--total">
                      <span>Итого</span>
                      <Typography.Text strong>
                        {formatNumber(displayedPayrollSum)}
                      </Typography.Text>
                    </div>
                  </Table.Summary.Cell>
                </Table.Summary.Row>
              </Table.Summary>
            );
          }}
        />

        <Title level={4} className="shift-report__materials-title">
          Материалы
        </Title>
        <ShiftReportMaterialsTable
          shiftReportId={shiftReportData.shift_report_id}
          projectId={shiftReportData.project}
          shiftReportDetails={shiftReportDetails}
          canManage={canEdit}
          showCheck={currentRole !== RoleId.USER && !isSigned}
          materialStats={projectStat?.material_stats}
        />
        {canViewAttachments && (
          <ShiftReportAttachments
            shiftId={shiftReportData.shift_report_id}
            canUpload={canManageAttachments}
            canDelete={canManageAttachments}
          />
        )}
        <ReportCommentsSection
          kind="shift"
          parentId={shiftReportData.shift_report_id}
          canCreate={
            currentRole === RoleId.ADMIN ||
            currentRole === RoleId.MANAGER ||
            isProjectLeader ||
            isShiftExecutor
          }
        />

        <EditableShiftReportDetailDialog
          visible={modalVisible}
          projectId={shiftReportData.project}
          onCancel={() => setModalVisible(false)}
          onSave={handleSave}
          initialValues={detailDialogInitialValues}
          projectWorksQueryKey={projectWorksKeys.listByProject(
            shiftReportData.project,
          )}
          fetchProjectWorksPage={fetchProjectWorksPage}
          getProjectWorkOption={getProjectWorkOption}
          selectedProjectWorkOption={selectedProjectWorkOption}
          loading={loading}
          optionsLoading={optionsLoading}
          optionsError={optionsError}
          saveError={saveError}
          onValuesChange={() => {
            setSaveError(undefined);
            importIdempotencyKeyRef.current = undefined;
          }}
          validateSelection={validateSelection}
        />
      </Content>
    </>
  );
};

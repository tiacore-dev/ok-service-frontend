import { Breadcrumb, DatePicker, Space, Typography } from "antd";
import * as React from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { getCurrentRole, getCurrentUserId } from "../../store/modules/auth";
import { dateFormat, getToday } from "../../utils/dateConverter";
import dayjs, { type Dayjs } from "dayjs";
import { RoleId } from "../../interfaces/roles/IRole";
import { useUsersMap } from "../../queries/users";
import { useObjectsMap } from "../../queries/objects";
import { useProjectsMap } from "../../queries/projects";
import { IState } from "../../store/modules";
import { useShiftReportsQuery } from "../../hooks/QueryActions/shift-reports/shift-reports.query";
import { IShiftReportQueryParams } from "../../interfaces/shiftReports/IShiftReport";
import { ObjectProjectsCard } from "./components/objectProjectsCard";
import { UsersAssignmentsCard } from "./components/usersAssignmentsCard";
import { useAssignmentData } from "./hooks/useAssignmentData";
import "./assignment.less";
import { useLeavesQuery } from "../../queries/leaves";
import { usePositionsMap } from "../../queries/positions";

export const Assignment = () => {
  const [assignmentDate, setAssignmentDate] = React.useState<Dayjs>(() =>
    dayjs(getToday()),
  );
  const date_from = assignmentDate.startOf("day").valueOf();
  const date_to = assignmentDate.endOf("day").valueOf();

  const queryParams: IShiftReportQueryParams = {
    sort_by: "date",
    sort_order: "desc",
    date_from,
    date_to,
  };

  const { data: shiftReportsData, isLoading } =
    useShiftReportsQuery(queryParams);
  const { data: leaveListsData } = useLeavesQuery();
  const filteredLeaveListsData = leaveListsData?.filter(
    (leaveList) =>
      leaveList.start_date <= date_from && leaveList.end_date >= date_from,
  );
  const authData = useSelector((state: IState) => state.auth);
  const isAuth = authData.isAuth;

  const {
    usersMap,
    users,
    isLoading: usersLoading,
    isError: usersError,
  } = useUsersMap({ enabled: isAuth });
  const { positionsMap } = usePositionsMap({ enabled: isAuth });
  const { objectsMap } = useObjectsMap({ enabled: isAuth });
  const { projects: projectsList, projectsMap } = useProjectsMap({
    enabled: isAuth,
  });
  const role = useSelector(getCurrentRole);
  const userId = useSelector(getCurrentUserId);

  const filteredShiftReportsData = React.useMemo(
    () =>
      (shiftReportsData?.shift_reports || [])
        .slice()
        .sort((a, b) => a.date - b.date)
        .filter(
          (el) =>
            el.date >= date_from &&
            el.date <= date_to &&
            (role === RoleId.ADMIN ||
              role === RoleId.MANAGER ||
              (role === RoleId.PROJECT_LEADER &&
                projectsMap[el.project] &&
                projectsMap[el.project].project_leader === userId)),
        ),
    [shiftReportsData, date_from, date_to, role, projectsMap, userId],
  );
  const { objectsShiftData, userShiftData } = useAssignmentData({
    filteredShiftReportsData,
    leaveListsData: filteredLeaveListsData,
    projects: projectsList,
    projectsMap,
    objectsMap,
    users,
    usersMap,
    role,
    userId,
  });

  const userOptions = React.useMemo(() => {
    return userShiftData
      .filter((user) => usersMap[user.userId]?.is_active !== false)
      .map((user) => ({
        value: user.userId,
        label: usersMap[user.userId]?.name ?? user.userId,
      }));
  }, [userShiftData, usersMap]);

  return (
    <>
      <Breadcrumb
        className="breadcrumb"
        items={[
          { title: <Link to="/home">Главная</Link> },
          { title: <Link to="/shifts">Смены</Link> },
          {
            title: `Распределение смен`,
          },
        ]}
      />

      <Space className="assignment-page__date" align="center">
        <Typography.Text>Дата назначения</Typography.Text>
        <DatePicker
          value={assignmentDate}
          format={dateFormat}
          inputReadOnly
          onChange={(date) => date && setAssignmentDate(date)}
        />
      </Space>

      <div className="assignment-page__layout">
        <div className="assignment-page__column">
          <Space direction="vertical" className="assignment-page__fullWidth">
            {objectsShiftData.map((element) => (
              <ObjectProjectsCard
                key={element.object}
                objectId={element.object}
                projects={element.projects}
                objectsMap={objectsMap}
                projectsMap={projectsMap}
                usersMap={usersMap}
                positionsMap={positionsMap}
                loading={isLoading}
                userOptions={userOptions}
                date={date_from}
                usersLoading={usersLoading}
                usersError={usersError}
              />
            ))}
          </Space>
        </div>

        <div className="assignment-page__column">
          <UsersAssignmentsCard
            data={userShiftData}
            objectsMap={objectsMap}
            projectsMap={projectsMap}
            usersMap={usersMap}
            positionsMap={positionsMap}
            loading={isLoading}
          />
        </div>
      </div>
    </>
  );
};

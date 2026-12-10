import React from "react";
import { Card, List, Space } from "antd";
import { StatusIcon } from "./statusIcon";
import {
  ContactsOutlined,
  FrownOutlined,
  SmileOutlined,
  StopOutlined,
} from "@ant-design/icons";
import { IUserShiftAssignment } from "../hooks/useAssignmentData";
import { leaveReasonesMap } from "../../../queries/leaveReasons";
import { LeaveReasonId } from "../../../interfaces/leaveReasones/ILeaveReason";
import "./usersAssignmentsCard.less";

type ObjectsMap = Record<string, { name: string }>;
type ProjectsMap = Record<string, { name: string }>;
type UsersMap = Record<string, { name: string; position?: string }>;
type PositionsMap = Record<string, { name: string }>;

interface Props {
  data: IUserShiftAssignment[];
  objectsMap: ObjectsMap;
  projectsMap: ProjectsMap;
  usersMap: UsersMap;
  positionsMap: PositionsMap;
  loading?: boolean;
}

export const UsersAssignmentsCard: React.FC<Props> = ({
  data,
  objectsMap,
  projectsMap,
  usersMap,
  positionsMap,
  loading,
}) => {
  return (
    <Card size="small">
      <List
        loading={loading}
        itemLayout="vertical"
        rowKey={(item) => item.userId}
        dataSource={data}
        renderItem={(item) => {
          const userName = usersMap[item.userId]?.name ?? item.userId;
          const positionId = usersMap[item.userId]?.position;
          const positionName = positionId
            ? positionsMap[positionId]?.name
            : undefined;
          return (
            <List.Item>
              <Space direction="vertical" className="users-assignments__full">
                <strong>
                  {userName}
                  {positionName ? ` (${positionName})` : ""}
                </strong>
                {item.assignments.length ? (
                  <List
                    size="small"
                    dataSource={item.assignments}
                    renderItem={(assignment) => {
                      const objectName = objectsMap[assignment.objectId]?.name;
                      const projectName =
                        projectsMap[assignment.projectId]?.name;
                      const assignmentKey = `${assignment.objectId}-${assignment.projectId}`;
                      return (
                        <List.Item key={assignmentKey}>
                          <Space
                            direction="horizontal"
                            align="center"
                            className="assignment-page__statusItem"
                          >
                            <StatusIcon status={assignment.status} />
                            {objectName} — {projectName}
                          </Space>
                        </List.Item>
                      );
                    }}
                  />
                ) : item.leaveReason ? (
                  <Space direction="horizontal" align="center">
                    {item.leaveReason === LeaveReasonId.SICK_LEAVE && (
                      <FrownOutlined className="users-assignments__leave-icon" />
                    )}
                    {item.leaveReason === LeaveReasonId.VACATION && (
                      <ContactsOutlined className="users-assignments__leave-icon" />
                    )}
                    {item.leaveReason === LeaveReasonId.DAY_OFF && (
                      <SmileOutlined className="users-assignments__leave-icon" />
                    )}

                    <span className="assignment-page__unassigned">
                      {leaveReasonesMap[item.leaveReason]?.name ??
                        "Отсутствует"}
                    </span>
                  </Space>
                ) : (
                  <Space direction="horizontal" align="center">
                    <StopOutlined className="users-assignments__stop-icon" />
                    <span className="assignment-page__unassigned">
                      Не назначен
                    </span>
                  </Space>
                )}
              </Space>
            </List.Item>
          );
        }}
      />
    </Card>
  );
};

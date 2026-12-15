import React from "react";
import { Card, List, Space } from "antd";
import Meta from "antd/es/card/Meta";
import { IProjectStatsItem } from "../../../interfaces/objects/IObjectStat";
import { StatusIcon } from "./statusIcon";
import "./objectProjectsCard.less";
import { CaretDownOutlined, CaretRightOutlined } from "@ant-design/icons";
import { ProjectBulkAssignment } from "./ProjectBulkAssignment";

type ObjectsMap = Record<string, { name: string }>;
type ProjectsMap = Record<
  string,
  { name: string; project_leader: string; status?: string }
>;
type UsersMap = Record<string, { name: string; position?: string }>;
type PositionsMap = Record<string, { name: string }>;

interface Props {
  objectId: string;
  projects: IProjectStatsItem[];
  objectsMap: ObjectsMap;
  projectsMap: ProjectsMap;
  usersMap: UsersMap;
  positionsMap: PositionsMap;
  loading?: boolean;
  userOptions?: { value: string; label: string }[];
  date: number;
  usersLoading: boolean;
  usersError: boolean;
}

export const ObjectProjectsCard: React.FC<Props> = ({
  objectId,
  projects,
  objectsMap,
  projectsMap,
  usersMap,
  positionsMap,
  loading,
  userOptions = [],
  date,
  usersLoading,
  usersError,
}) => {
  const [isExpanded, setIsExpanded] = React.useState(true);

  const title = (
    <div className="object-projects__title">
      <button
        type="button"
        className="object-projects__toggle"
        aria-label={isExpanded ? "Свернуть объект" : "Развернуть объект"}
        onClick={() =>
          setIsExpanded((prev) => {
            if (prev) {
              return false;
            }
            return !prev;
          })
        }
      >
        {isExpanded ? <CaretDownOutlined /> : <CaretRightOutlined />}
      </button>
      <span>{objectsMap[objectId]?.name}</span>
    </div>
  );

  return (
    <Card
      key={objectId}
      title={title}
      size="small"
      className="object-projects__card"
    >
      {isExpanded && (
        <List
          loading={loading}
          itemLayout="vertical"
          dataSource={projects}
          renderItem={(el) => {
            const projectInfo = projectsMap[el.project];
            const leaderName = projectInfo
              ? usersMap[projectInfo.project_leader]?.name
              : undefined;
            const description = projectInfo
              ? `${projectInfo.name}${leaderName ? ` (${leaderName})` : ""}`
              : "";

            return (
              <List.Item key={el.project}>
                <Meta description={description} />
                <Space direction="vertical">
                  <Space
                    direction="horizontal"
                    align="center"
                    className="assignment-page__assignRow"
                  >
                    <ProjectBulkAssignment
                      projectId={el.project}
                      date={date}
                      userOptions={userOptions}
                      usersLoading={usersLoading}
                      usersError={usersError}
                      disabled={
                        projectsMap[el.project]?.status !== "in_progress"
                      }
                    />
                  </Space>
                  {el.users.map((user) => (
                    <Space
                      key={`${el.project}-${user.user}`}
                      direction="horizontal"
                      align="center"
                      className="assignment-page__statusItem"
                    >
                      <StatusIcon status={user.status} />
                      <p className="object-projects__user">
                        {usersMap[user.user]?.name ?? user.user}
                        {usersMap[user.user]?.position
                          ? ` (${positionsMap[usersMap[user.user].position!]?.name ?? "—"})`
                          : ""}
                      </p>
                    </Space>
                  ))}
                </Space>
              </List.Item>
            );
          }}
        />
      )}
    </Card>
  );
};

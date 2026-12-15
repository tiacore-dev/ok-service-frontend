import * as React from "react";
import type { ColumnsType } from "antd/es/table";
import type { NavigateFunction } from "react-router-dom";
import type { IShiftReportsListColumn } from "../../../interfaces/shiftReports/IShiftReportsList";
import type { IUser } from "../../../interfaces/users/IUser";
import { dateTimestampToLocalString } from "../../../utils/dateConverter";
import type { IProject } from "../../../interfaces/projects/IProject";
import type { IObject } from "../../../interfaces/objects/IObject";
import type { SorterResult } from "antd/es/table/interface";
import { ShiftReportStatusIndicator } from "./status";

const formatComment = (value?: string | null) => {
  if (!value) return "";
  return value.length > 30 ? `${value.slice(0, 30)}...` : value;
};

export const shiftReportsDesktopColumns = (
  navigate: NavigateFunction,
  projectMap: Record<string, IProject>,
  usersMap: Record<string, IUser>,
  objectsMap: Record<string, IObject>,
  sorter?: SorterResult<IShiftReportsListColumn>,
): ColumnsType<IShiftReportsListColumn> =>
  [
    {
      title: "Номер",
      dataIndex: "number",
      key: "number",
      render: (text: string, record: IShiftReportsListColumn) => (
        <div>
          <a
            className="shift-reports__table__number"
            onClick={() => navigate && navigate(`/shifts/${record.key}`)}
          >
            {record.number?.toString().padStart(5, "0")}
          </a>
        </div>
      ),
    },
    {
      title: "Дата",
      dataIndex: "date",
      key: "date",
      sorter: true,
      render: (_text: string, record: IShiftReportsListColumn) => (
        <div>{dateTimestampToLocalString(record.date)}</div>
      ),
    },
    {
      title: "Исполнитель",
      dataIndex: "user",
      key: "user",
      sorter: true,
      render: (_text: string, record: IShiftReportsListColumn) => (
        <div>{usersMap[record.user]?.name}</div>
      ),
    },
    {
      title: "Объект",
      dataIndex: "object",
      key: "object",
      render: (_text: string, record: IShiftReportsListColumn) => (
        <div>{objectsMap[projectMap[record.project]?.object]?.name}</div>
      ),
    },
    {
      title: "Спецификация",
      dataIndex: "project",
      key: "project",
      sorter: true,
      render: (_text: string, record: IShiftReportsListColumn) => (
        <div>{projectMap[record.project]?.name}</div>
      ),
    },
    {
      title: "Комментарий",
      dataIndex: "comment",
      key: "comment",
      render: (_text: string, record: IShiftReportsListColumn) => (
        <div>{record.comment ? formatComment(record.comment) : "-"}</div>
      ),
    },
    {
      title: "Прораб",
      dataIndex: "project_leader",
      key: "project_leader",
      render: (_text: string, record: IShiftReportsListColumn) => (
        <div>{usersMap[projectMap[record.project]?.project_leader]?.name}</div>
      ),
    },
    {
      title: "Начислено",
      dataIndex: "summ",
      key: "summ",
      render: (_text: string, record: IShiftReportsListColumn) => (
        <div>
          {record.shift_report_payroll_sum ?? record.shift_report_details_sum}
        </div>
      ),
    },
    {
      title: "Статус",
      dataIndex: "status",
      key: "status",
      render: (_text: string, record: IShiftReportsListColumn) => (
        <ShiftReportStatusIndicator report={record} />
      ),
    },
  ].map((column) => ({
    ...column,
    sortOrder:
      column.sorter && sorter?.field === column.key ? sorter.order : null,
  }));

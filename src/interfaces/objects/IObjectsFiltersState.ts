export type ObjectsSortField = "name" | "city" | "status" | "manager";

export interface IObjectsFiltersState {
  search: string;
  orderNumber: string;
  statusId?: string;
  cityId?: string;
  managerId?: string;
  projectLeaderIds?: string[];
  sortField: ObjectsSortField;
  sortOrder: "ascend" | "descend";
}

export const defaultObjectsFiltersState: IObjectsFiltersState = {
  search: "",
  orderNumber: "",
  statusId: undefined,
  cityId: undefined,
  managerId: undefined,
  projectLeaderIds: [],
  sortField: "name",
  sortOrder: "ascend",
};

import { apiClient } from "./base";
import type {
  AllowancePayload,
  EmployeeAllowanceCreatePayload,
  EmployeeAllowancePeriodPayload,
  IEmployeeAllowance,
  IAllowance,
} from "../interfaces/allowances/IAllowance";

export const fetchAllowances = async (
  params: {
    is_active?: boolean;
    project_id?: string;
    available_for_project_id?: string;
  } = {},
): Promise<IAllowance[]> => {
  const { data } = await apiClient.get<{ allowances: IAllowance[] }>(
    "/allowances/all",
    { params: { offset: 0, limit: 1000, ...params } },
  );
  return data.allowances;
};

export const createAllowance = async (
  payload: AllowancePayload,
): Promise<void> => {
  await apiClient.post("/allowances/add", payload);
};

export const updateAllowance = async (
  allowanceId: string,
  payload: Partial<AllowancePayload>,
): Promise<void> => {
  await apiClient.patch(`/allowances/${allowanceId}/edit`, payload);
};

export const updateProjectAllowances = async (
  projectId: string,
  allowanceIds: string[],
): Promise<void> => {
  await apiClient.patch(`/allowances/project/${projectId}/edit`, {
    allowance_ids: allowanceIds,
  });
};

export const fetchEmployeeAllowances = async (
  userId: string,
): Promise<IEmployeeAllowance[]> => {
  const { data } = await apiClient.get<{
    employee_allowances: IEmployeeAllowance[];
  }>("/employee_allowances/all", {
    params: { user: userId, offset: 0, limit: 1000 },
  });
  return data.employee_allowances;
};

export const createEmployeeAllowance = async (
  payload: EmployeeAllowanceCreatePayload,
): Promise<IEmployeeAllowance> => {
  const { data } = await apiClient.post<{
    employee_allowance: IEmployeeAllowance;
  }>("/employee_allowances/add", payload);
  return data.employee_allowance;
};

export const updateEmployeeAllowancePeriod = async (
  employeeAllowanceId: string,
  payload: EmployeeAllowancePeriodPayload,
): Promise<IEmployeeAllowance> => {
  const { data } = await apiClient.patch<{
    employee_allowance: IEmployeeAllowance;
  }>(`/employee_allowances/${employeeAllowanceId}/edit`, payload);
  return data.employee_allowance;
};

export const cancelEmployeeAllowance = async (
  employeeAllowanceId: string,
): Promise<IEmployeeAllowance> => {
  const { data } = await apiClient.patch<{
    employee_allowance: IEmployeeAllowance;
  }>(`/employee_allowances/${employeeAllowanceId}/cancel`);
  return data.employee_allowance;
};

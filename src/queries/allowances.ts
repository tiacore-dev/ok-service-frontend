import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  cancelEmployeeAllowance,
  createEmployeeAllowance,
  createAllowance,
  fetchEmployeeAllowances,
  fetchAllowances,
  updateEmployeeAllowancePeriod,
  updateAllowance,
  updateProjectAllowances,
} from "../api/allowances.api";
import type {
  AllowancePayload,
  EmployeeAllowanceCreatePayload,
  EmployeeAllowancePeriodPayload,
} from "../interfaces/allowances/IAllowance";
import { createQueryKeys } from "../queryKeys";
import { notification } from "antd";

export const allowancesKeys = createQueryKeys("allowances");
export const useAllowancesQuery = (
  params: {
    is_active?: boolean;
    project_id?: string;
    available_for_project_id?: string;
  } = {},
  options: { enabled?: boolean } = {},
) =>
  useQuery({
    queryKey: [...allowancesKeys.list(), params],
    queryFn: () => fetchAllowances(params),
    ...options,
  });

export const useCreateAllowanceMutation = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: createAllowance,
    onError: (error: Error) =>
      notification.error({
        message: "Не удалось создать надбавку",
        description: error.message,
      }),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: allowancesKeys.all() }),
  });
};

export const useUpdateAllowanceMutation = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      allowanceId,
      payload,
    }: {
      allowanceId: string;
      payload: Partial<AllowancePayload>;
    }) => updateAllowance(allowanceId, payload),
    onError: (error: Error) =>
      notification.error({
        message: "Не удалось изменить надбавку",
        description: error.message,
      }),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: allowancesKeys.all() }),
  });
};

export const useProjectAllowancesMutation = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      projectId,
      allowanceIds,
    }: {
      projectId: string;
      allowanceIds: string[];
    }) => updateProjectAllowances(projectId, allowanceIds),
    onError: (error: Error) =>
      notification.error({
        message: "Не удалось сохранить надбавки спецификации",
        description: error.message,
      }),
    onSuccess: (_data, variables) => {
      client.invalidateQueries({ queryKey: allowancesKeys.all() });
      client.invalidateQueries({
        queryKey: [
          ...allowancesKeys.list(),
          { project_id: variables.projectId, is_active: true },
        ],
      });
    },
  });
};

export const employeeAllowancesKeys = {
  all: () => [...allowancesKeys.all(), "employee"] as const,
  list: (userId: string) => [...employeeAllowancesKeys.all(), userId] as const,
};

export const useEmployeeAllowancesQuery = (
  userId: string,
  options: { enabled?: boolean } = {},
) =>
  useQuery({
    queryKey: employeeAllowancesKeys.list(userId),
    queryFn: () => fetchEmployeeAllowances(userId),
    enabled: Boolean(userId) && (options.enabled ?? true),
  });

const useEmployeeAllowanceMutation = <TVariables>(
  mutationFn: (variables: TVariables) => Promise<unknown>,
  errorMessage: string,
) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onError: (error: Error) =>
      notification.error({ message: errorMessage, description: error.message }),
    onSuccess: (_data, variables) => {
      const userId =
        typeof variables === "object" &&
        variables !== null &&
        "userId" in variables
          ? String((variables as { userId: string }).userId)
          : undefined;
      if (userId) {
        client.invalidateQueries({
          queryKey: employeeAllowancesKeys.list(userId),
        });
      } else {
        client.invalidateQueries({
          queryKey: employeeAllowancesKeys.all(),
        });
      }
    },
  });
};

export const useCreateEmployeeAllowanceMutation = () =>
  useEmployeeAllowanceMutation(
    (payload: EmployeeAllowanceCreatePayload & { userId: string }) => {
      const { userId: _userId, ...body } = payload;
      return createEmployeeAllowance(body);
    },
    "Не удалось назначить надбавку",
  );

export const useUpdateEmployeeAllowancePeriodMutation = () =>
  useEmployeeAllowanceMutation(
    (variables: {
      userId: string;
      employeeAllowanceId: string;
      payload: EmployeeAllowancePeriodPayload;
    }) =>
      updateEmployeeAllowancePeriod(
        variables.employeeAllowanceId,
        variables.payload,
      ),
    "Не удалось изменить период",
  );

export const useCancelEmployeeAllowanceMutation = () =>
  useEmployeeAllowanceMutation(
    (variables: { userId: string; employeeAllowanceId: string }) =>
      cancelEmployeeAllowance(variables.employeeAllowanceId),
    "Не удалось отменить период",
  );

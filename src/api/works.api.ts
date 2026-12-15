import { apiClient } from "./base";
import type { IWork } from "../interfaces/works/IWork";
import type { IWorksList } from "../interfaces/works/IWorksList";

export interface EditableWorkPayload
  extends Omit<IWork, "work_id" | "category" | "measurement_unit"> {
  category: string;
  measurement_unit: string;
}

export interface WorksListParams {
  offset: number;
  limit: number;
  name?: string;
  category?: string;
  deleted?: boolean;
  sort_by?: string;
  sort_order?: "asc" | "desc";
}

export interface WorksUnpagedParams {
  unpaged: true;
}

export type WorksRequestParams = WorksListParams | WorksUnpagedParams;

export interface WorksListResponse {
  works: IWorksList[];
  total: number;
}

export const fetchWorks = async (
  params: WorksRequestParams,
): Promise<WorksListResponse> => {
  const requestParams = "unpaged" in params ? undefined : params;
  const { data } = await apiClient.get<WorksListResponse>("/works/all", {
    ...(requestParams ? { params: requestParams } : {}),
  });
  return data;
};

export const fetchWork = async (workId: string): Promise<IWork> => {
  const { data } = await apiClient.get<{ work: IWork }>(
    `/works/${workId}/view`,
  );
  return data.work;
};

export const createWork = async (
  payload: EditableWorkPayload,
): Promise<IWork> => {
  const { data } = await apiClient.post<{ work: IWork }>("/works/add", payload);
  return data.work;
};

export const updateWork = async (
  workId: string,
  payload: Partial<EditableWorkPayload>,
): Promise<IWork> => {
  const { data } = await apiClient.patch<{ work: IWork }>(
    `/works/${workId}/edit`,
    payload,
  );
  return data.work;
};

export const deleteWork = async (workId: string): Promise<void> => {
  await apiClient.patch(`/works/${workId}/delete/soft`);
};

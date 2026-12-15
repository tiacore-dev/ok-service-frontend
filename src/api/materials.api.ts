import { apiClient } from "./base";
import type { IMaterial } from "../interfaces/materials/IMaterial";
import type { IMaterialsList } from "../interfaces/materials/IMaterialsList";

export interface EditableMaterialPayload
  extends Omit<
    IMaterial,
    | "material_id"
    | "created_at"
    | "created_by"
    | "measurement_unit"
    | "category_path"
  > {
  measurement_unit: string;
  category_id?: string | null;
}

export interface MaterialsListParams {
  offset: number;
  limit: number;
  name?: string;
  category_id?: string;
  measurement_unit?: string;
  deleted?: boolean;
  sort_by?: string;
  sort_order?: "asc" | "desc";
}

export interface MaterialsUnpagedParams {
  unpaged: true;
}

export type MaterialsRequestParams =
  | MaterialsListParams
  | MaterialsUnpagedParams;

export interface MaterialsListResponse {
  materials: IMaterialsList[];
  total: number;
}

export const fetchMaterials = async (
  params: MaterialsRequestParams,
): Promise<MaterialsListResponse> => {
  const requestParams = "unpaged" in params ? undefined : params;
  const { data } = await apiClient.get<MaterialsListResponse>(
    "/materials/all",
    requestParams ? { params: requestParams } : {},
  );
  return data;
};

export const fetchMaterial = async (materialId: string): Promise<IMaterial> => {
  const { data } = await apiClient.get<{ material: IMaterial }>(
    `/materials/${materialId}/view`,
  );
  return data.material;
};

export const createMaterial = async (
  payload: EditableMaterialPayload,
): Promise<IMaterial> => {
  const { data } = await apiClient.post<{ material: IMaterial }>(
    "/materials/add",
    payload,
  );
  return data.material;
};

export const updateMaterial = async (
  materialId: string,
  payload: Partial<EditableMaterialPayload>,
): Promise<IMaterial> => {
  const { data } = await apiClient.patch<{ material: IMaterial }>(
    `/materials/${materialId}/edit`,
    payload,
  );
  return data.material;
};

export const deleteMaterial = async (materialId: string): Promise<void> => {
  await apiClient.patch(`/materials/${materialId}/delete/soft`);
};

export const hardDeleteMaterial = async (materialId: string): Promise<void> => {
  await apiClient.delete(`/materials/${materialId}/delete/hard`);
};

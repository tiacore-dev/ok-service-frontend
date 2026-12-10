import { apiClient } from "./base";
import type { IMaterialCategory } from "../interfaces/materialCategories/IMaterialCategory";

export interface EditableMaterialCategoryPayload {
  name: string;
  parent_id: string | null;
}

export interface MaterialCategoryMutationResponse {
  msg: string;
  material_category_id: string;
}

export const fetchMaterialCategories = async (): Promise<
  IMaterialCategory[]
> => {
  const categories: IMaterialCategory[] = [];
  const limit = 1000;

  for (let offset = 0; ; offset += limit) {
    const { data } = await apiClient.get<{
      material_categories: IMaterialCategory[];
    }>("/material_categories/all", {
      params: {
        offset,
        limit,
        sort_by: "material_category_id",
        sort_order: "asc",
      },
    });
    categories.push(...data.material_categories);
    if (data.material_categories.length < limit) return categories;
  }
};

export const createMaterialCategory = async (
  payload: EditableMaterialCategoryPayload,
): Promise<MaterialCategoryMutationResponse> => {
  const { data } = await apiClient.post<MaterialCategoryMutationResponse>(
    "/material_categories/add",
    payload,
  );
  return data;
};

export const updateMaterialCategory = async (
  categoryId: string,
  payload: Partial<EditableMaterialCategoryPayload>,
): Promise<MaterialCategoryMutationResponse> => {
  const { data } = await apiClient.patch<MaterialCategoryMutationResponse>(
    `/material_categories/${categoryId}/edit`,
    payload,
  );
  return data;
};

export const deleteMaterialCategory = async (
  categoryId: string,
): Promise<void> => {
  await apiClient.delete(`/material_categories/${categoryId}/delete/hard`);
};

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import {
  createMaterialCategory,
  deleteMaterialCategory,
  fetchMaterialCategories,
  updateMaterialCategory,
  type EditableMaterialCategoryPayload,
  type MaterialCategoryMutationResponse,
} from "../api/material-categories.api";
import type { IMaterialCategory } from "../interfaces/materialCategories/IMaterialCategory";
import { createQueryKeys } from "../queryKeys";
import { materialsKeys } from "./materials";

export const materialCategoriesKeys = createQueryKeys("materialCategories");

export const useMaterialCategoriesQuery = () =>
  useQuery({
    queryKey: materialCategoriesKeys.list(),
    queryFn: fetchMaterialCategories,
  });

export const useCreateMaterialCategoryMutation = (): UseMutationResult<
  MaterialCategoryMutationResponse,
  Error,
  EditableMaterialCategoryPayload
> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createMaterialCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: materialCategoriesKeys.list(),
      });
    },
  });
};

export interface UpdateMaterialCategoryVariables {
  categoryId: string;
  payload: Partial<EditableMaterialCategoryPayload>;
}

export const useUpdateMaterialCategoryMutation = (): UseMutationResult<
  MaterialCategoryMutationResponse,
  Error,
  UpdateMaterialCategoryVariables
> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ categoryId, payload }) =>
      updateMaterialCategory(categoryId, payload),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: materialCategoriesKeys.list(),
        }),
        queryClient.invalidateQueries({ queryKey: materialsKeys.all() }),
      ]),
  });
};

export const useDeleteMaterialCategoryMutation = (): UseMutationResult<
  void,
  Error,
  string
> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteMaterialCategory,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: materialCategoriesKeys.list(),
        }),
        queryClient.invalidateQueries({ queryKey: materialsKeys.all() }),
      ]),
  });
};

export type { IMaterialCategory };

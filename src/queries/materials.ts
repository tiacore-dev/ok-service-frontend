import { useCallback, useMemo } from "react";
import {
  useMutation,
  useQuery,
  useQueries,
  useQueryClient,
  type UseMutationResult,
  type UseQueryOptions,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  createMaterial,
  deleteMaterial,
  fetchMaterial,
  fetchMaterials,
  hardDeleteMaterial,
  updateMaterial,
  type EditableMaterialPayload,
  type MaterialsListParams,
  type MaterialsRequestParams,
  type MaterialsListResponse,
} from "../api/materials.api";
import type { IMaterial } from "../interfaces/materials/IMaterial";
import type { IMaterialsList } from "../interfaces/materials/IMaterialsList";
import { createQueryKeys } from "../queryKeys";

export const materialsKeys = createQueryKeys("materials");

export interface MaterialsQueryRequest {
  params: MaterialsRequestParams;
  enabled?: boolean;
}

export const useMaterialsQuery = (requests: MaterialsQueryRequest[] = []) => {
  const queryClient = useQueryClient();
  const queries = useQueries({
    queries: requests.map(({ params, enabled = true }) => ({
      queryKey:
        "unpaged" in params
          ? materialsKeys.list({ unpaged: true })
          : materialsKeys.list({ page: params }),
      queryFn: () => fetchMaterials(params),
      enabled,
    })),
  });
  const materials = useMemo(
    () => queries.flatMap((query) => query.data?.materials ?? []),
    [queries],
  );
  const materialsMap = useMemo(
    () =>
      materials.reduce<Record<string, IMaterialsList>>((result, material) => {
        if (material.material_id) result[material.material_id] = material;
        return result;
      }, {}),
    [materials],
  );
  const fetchPage = useCallback(
    async ({
      search,
      offset,
      limit,
    }: {
      search: string;
      offset: number;
      limit: number;
    }) => {
      const params: MaterialsListParams = {
        name: search,
        offset,
        limit,
        deleted: false,
        sort_by: "name",
        sort_order: "asc",
      };
      const response = await queryClient.fetchQuery<MaterialsListResponse>({
        queryKey: materialsKeys.list({ page: params }),
        queryFn: () => fetchMaterials(params),
      });
      return { items: response.materials, total: response.total };
    },
    [queryClient],
  );
  const firstError = queries.find((query) => query.isError)?.error ?? null;
  const refetch = useCallback(
    () => Promise.all(queries.map((query) => query.refetch())),
    [queries],
  );

  return {
    queries,
    materials,
    materialsMap,
    fetchPage,
    refetch,
    isPending: queries.some((query) => query.isPending),
    isFetching: queries.some((query) => query.isFetching),
    isError: queries.some((query) => query.isError),
    error: firstError,
  };
};

export const useMaterialQuery = <TData = IMaterial>(
  materialId: string | undefined,
  options?: Omit<
    UseQueryOptions<IMaterial, Error, TData>,
    "queryKey" | "queryFn"
  >,
): UseQueryResult<TData, Error> => {
  const enabled = Boolean(materialId) && (options?.enabled ?? true);

  return useQuery({
    queryKey: materialsKeys.detail(materialId ?? "unknown"),
    queryFn: () => fetchMaterial(materialId!),
    ...(options ?? {}),
    enabled,
  });
};

export const useCreateMaterialMutation = (): UseMutationResult<
  IMaterial,
  Error,
  EditableMaterialPayload
> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createMaterial,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: materialsKeys.list() });
    },
  });
};

export interface UpdateMaterialVariables {
  materialId: string;
  payload: Partial<EditableMaterialPayload>;
}

export const useUpdateMaterialMutation = (): UseMutationResult<
  IMaterial,
  Error,
  UpdateMaterialVariables
> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ materialId, payload }) =>
      updateMaterial(materialId, payload),
    onSuccess: (_, variables) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: materialsKeys.list() }),
        queryClient.invalidateQueries({
          queryKey: materialsKeys.detail(variables.materialId),
        }),
      ]),
  });
};

export const useDeleteMaterialMutation = (): UseMutationResult<
  void,
  Error,
  string
> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (materialId) => deleteMaterial(materialId),
    onSuccess: (_, materialId) => {
      queryClient.invalidateQueries({ queryKey: materialsKeys.list() });
      queryClient.removeQueries({ queryKey: materialsKeys.detail(materialId) });
    },
  });
};

export const useHardDeleteMaterialMutation = (): UseMutationResult<
  void,
  Error,
  string
> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (materialId) => hardDeleteMaterial(materialId),
    onSuccess: (_, materialId) => {
      queryClient.invalidateQueries({ queryKey: materialsKeys.list() });
      queryClient.removeQueries({ queryKey: materialsKeys.detail(materialId) });
    },
  });
};

export type { EditableMaterialPayload };

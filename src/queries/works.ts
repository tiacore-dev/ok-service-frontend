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
  createWork,
  deleteWork,
  fetchWork,
  fetchWorks,
  updateWork,
  type EditableWorkPayload,
  type WorksListParams,
  type WorksRequestParams,
  type WorksListResponse,
} from "../api/works.api";
import type { IWork } from "../interfaces/works/IWork";
import type { IWorksList } from "../interfaces/works/IWorksList";
import { createQueryKeys } from "../queryKeys";

export const worksKeys = createQueryKeys("works");

export interface WorksQueryRequest {
  params: WorksRequestParams;
  enabled?: boolean;
}

export const useWorksQuery = (requests: WorksQueryRequest[] = []) => {
  const queryClient = useQueryClient();
  const queries = useQueries({
    queries: requests.map(({ params, enabled = true }) => ({
      queryKey:
        "unpaged" in params
          ? worksKeys.list({ unpaged: true })
          : worksKeys.list({ page: params }),
      queryFn: () => fetchWorks(params),
      enabled,
      placeholderData: (previousData: WorksListResponse | undefined) =>
        previousData,
    })),
  });
  const works = useMemo(
    () => queries.flatMap((query) => query.data?.works ?? []),
    [queries],
  );
  const worksMap = useMemo(
    () =>
      works.reduce<Record<string, IWorksList>>((result, work) => {
        if (work.work_id) result[work.work_id] = work;
        return result;
      }, {}),
    [works],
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
      const params: WorksListParams = {
        name: search,
        offset,
        limit,
        deleted: false,
        sort_by: "name",
        sort_order: "asc",
      };
      const response = await queryClient.fetchQuery<WorksListResponse>({
        queryKey: worksKeys.list({ page: params }),
        queryFn: () => fetchWorks(params),
      });
      return { items: response.works, total: response.total };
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
    works,
    worksMap,
    fetchPage,
    refetch,
    isPending: queries.some((query) => query.isPending),
    isFetching: queries.some((query) => query.isFetching),
    isError: queries.some((query) => query.isError),
    error: firstError,
  };
};

type WorkQueryOptions<TData> = Omit<
  UseQueryOptions<IWork, Error, TData>,
  "queryKey" | "queryFn"
>;

export const useWorkQuery = <TData = IWork>(
  workId: string | undefined,
  options?: WorkQueryOptions<TData>,
): UseQueryResult<TData, Error> => {
  const enabled = Boolean(workId) && (options?.enabled ?? true);

  return useQuery({
    queryKey: worksKeys.detail(workId ?? "unknown"),
    queryFn: () => fetchWork(workId!),
    ...(options ?? {}),
    enabled,
  });
};

export const useWorksByIdsQuery = (workIds: string[]) => {
  const uniqueWorkIds = useMemo(
    () => Array.from(new Set(workIds.filter(Boolean))),
    [workIds],
  );
  const queries = useQueries({
    queries: uniqueWorkIds.map((workId) => ({
      queryKey: worksKeys.detail(workId),
      queryFn: () => fetchWork(workId),
    })),
  });
  const works = useMemo(
    () => queries.flatMap((query) => (query.data ? [query.data] : [])),
    [queries],
  );
  const worksMap = useMemo(
    () =>
      works.reduce<Record<string, IWork>>((result, work) => {
        if (work.work_id) result[work.work_id] = work;
        return result;
      }, {}),
    [works],
  );

  return {
    works,
    worksMap,
    isPending: queries.some((query) => query.isPending),
    isError: queries.some((query) => query.isError),
  };
};

export const useCreateWorkMutation = (): UseMutationResult<
  IWork,
  Error,
  EditableWorkPayload
> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createWork,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: worksKeys.list() });
    },
  });
};

export interface UpdateWorkVariables {
  workId: string;
  payload: Partial<EditableWorkPayload>;
}

export const useUpdateWorkMutation = (): UseMutationResult<
  IWork,
  Error,
  UpdateWorkVariables
> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ workId, payload }) => updateWork(workId, payload),
    onSuccess: (_, variables) => {
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: worksKeys.list() }),
        queryClient.invalidateQueries({
          queryKey: worksKeys.detail(variables.workId),
        }),
      ]);
    },
  });
};

export const useDeleteWorkMutation = (): UseMutationResult<
  void,
  Error,
  string
> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (workId) => deleteWork(workId),
    onSuccess: (_, workId) => {
      queryClient.invalidateQueries({ queryKey: worksKeys.list() });
      queryClient.removeQueries({ queryKey: worksKeys.detail(workId) });
    },
  });
};

export type { EditableWorkPayload };

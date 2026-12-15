import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryOptions,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  createProjectMaterial,
  deleteProjectMaterial,
  fetchAllProjectMaterials,
  updateProjectMaterial,
  type EditableProjectMaterialPayload,
} from "../api/project-materials.api";
import type { IProjectMaterial } from "../interfaces/projectMaterials/IProjectMaterial";
import type { IProjectMaterialsList } from "../interfaces/projectMaterials/IProjectMaterialsList";
import { createQueryKeys } from "../queryKeys";
import { objectStatsKeys } from "./objectStats";

const baseProjectMaterialsKeys = createQueryKeys("projectMaterials");

export const projectMaterialsKeys = {
  ...baseProjectMaterialsKeys,
  listByProject: (projectId?: string) =>
    baseProjectMaterialsKeys.list({ project: projectId ?? "all" }),
  listByProjectWork: (projectId?: string, projectWorkId?: string) =>
    baseProjectMaterialsKeys.list({
      project: projectId ?? "all",
      projectWork: projectWorkId ?? "none",
    }),
};

type ProjectMaterialsQueryOptions<TData> = Omit<
  UseQueryOptions<IProjectMaterialsList[], Error, TData>,
  "queryKey" | "queryFn"
>;

export const useProjectMaterialsQuery = <TData = IProjectMaterialsList[]>(
  projectId?: string,
  options?: ProjectMaterialsQueryOptions<TData>,
): UseQueryResult<TData, Error> =>
  useQuery({
    queryKey: projectMaterialsKeys.listByProject(projectId),
    queryFn: () =>
      fetchAllProjectMaterials(projectId ? { project: projectId } : {}),
    ...options,
  });

export const useProjectWorkMaterialsQuery = (
  projectId: string | undefined,
  projectWorkId: string | undefined,
  options?: ProjectMaterialsQueryOptions<IProjectMaterialsList[]>,
): UseQueryResult<IProjectMaterialsList[], Error> => {
  const enabled =
    Boolean(projectId && projectWorkId) && (options?.enabled ?? true);

  return useQuery({
    queryKey: projectMaterialsKeys.listByProjectWork(projectId, projectWorkId),
    queryFn: () =>
      fetchAllProjectMaterials({
        project: projectId!,
        project_work: projectWorkId!,
      }),
    ...(options ?? {}),
    enabled,
  });
};

export const useCreateProjectMaterialMutation = (): UseMutationResult<
  IProjectMaterial,
  Error,
  EditableProjectMaterialPayload
> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createProjectMaterial,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: projectMaterialsKeys.listByProject(variables.project),
      });
      queryClient.invalidateQueries({
        queryKey: projectMaterialsKeys.list(),
      });
      queryClient.invalidateQueries({ queryKey: objectStatsKeys.collection() });
    },
  });
};

export interface UpdateProjectMaterialVariables {
  projectMaterialId: string;
  payload: EditableProjectMaterialPayload;
}

export const useUpdateProjectMaterialMutation = (): UseMutationResult<
  IProjectMaterial,
  Error,
  UpdateProjectMaterialVariables
> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectMaterialId, payload }) =>
      updateProjectMaterial(projectMaterialId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: projectMaterialsKeys.listByProject(variables.payload.project),
      });
      queryClient.invalidateQueries({
        queryKey: projectMaterialsKeys.list(),
      });
      queryClient.invalidateQueries({ queryKey: objectStatsKeys.collection() });
    },
  });
};

export interface DeleteProjectMaterialVariables {
  projectMaterialId: string;
  projectId: string;
}

export const useDeleteProjectMaterialMutation = (): UseMutationResult<
  void,
  Error,
  DeleteProjectMaterialVariables
> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectMaterialId }) =>
      deleteProjectMaterial(projectMaterialId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: projectMaterialsKeys.listByProject(variables.projectId),
      });
      queryClient.invalidateQueries({
        queryKey: projectMaterialsKeys.list(),
      });
      queryClient.invalidateQueries({ queryKey: objectStatsKeys.collection() });
    },
  });
};

export type { EditableProjectMaterialPayload };

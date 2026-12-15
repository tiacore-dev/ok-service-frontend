import { useMutation, useQueryClient } from "@tanstack/react-query";
import { notification } from "antd";
import {
  importShiftReportWorks,
  type ImportShiftReportPayload,
} from "../../../api/shift-reports.api";
import { objectStatsKeys } from "../../../queries/objectStats";
import { projectsKeys } from "../../../queries/projects";
import { getShiftDetailSaveError } from "../../../utils/shiftWorkAvailability";

interface ImportShiftReportVariables {
  payload: ImportShiftReportPayload;
  projectId: string;
  idempotencyKey: string;
}

export const useImportShiftReportMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ payload, idempotencyKey }: ImportShiftReportVariables) =>
      importShiftReportWorks(payload, idempotencyKey),
    onSuccess: (_, { payload, projectId }) => {
      queryClient.invalidateQueries({
        queryKey: ["shiftReportDetails", payload.shift_report],
      });
      queryClient.invalidateQueries({
        queryKey: ["shiftReport", payload.shift_report],
      });
      queryClient.invalidateQueries({
        queryKey: ["shiftReportMaterials", payload.shift_report],
      });
      queryClient.invalidateQueries({ queryKey: ["shiftReports"] });
      queryClient.invalidateQueries({
        queryKey: projectsKeys.stat(projectId),
      });
      queryClient.invalidateQueries({ queryKey: objectStatsKeys.collection() });
      notification.success({
        message: "Успешно",
        description: "Работа и расход материалов добавлены в смену",
        placement: "bottomRight",
        duration: 2,
      });
    },
    onError: (error: Error) => {
      notification.error({
        message: "Ошибка",
        description: getShiftDetailSaveError(error),
        placement: "bottomRight",
        duration: 2,
      });
    },
  });
};

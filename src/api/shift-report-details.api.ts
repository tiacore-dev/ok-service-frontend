import { apiClient } from "./base";
import type { EditableShiftReportDetailPayload } from "../interfaces/shiftReportDetails/IShiftReportDetail";
import type { IShiftReportDetailsList } from "../interfaces/shiftReportDetails/IShiftReportDetailsList";

interface IShiftReportDetailsResponse {
  shift_report_details: IShiftReportDetailsList[];
}

export const fetchShiftReportDetails = async (
  params: Record<string, string>,
) => {
  const { data } = await apiClient.get<IShiftReportDetailsResponse>(
    "/shift_report_details/all",
    { params: { ...params, sort_by: "created_at" } },
  );

  return data;
};

export const createShiftReportDetailApi = async (
  data: EditableShiftReportDetailPayload,
) => {
  const response = await apiClient.post("/shift_report_details/add", data);
  return response.data;
};

export const editShiftReportDetailApi = async (
  id: string,
  data: EditableShiftReportDetailPayload,
) => {
  const response = await apiClient.patch(
    `/shift_report_details/${id}/edit`,
    data,
  );
  return response.data;
};

export const deleteShiftReportDetailApi = async (id: string) => {
  const response = await apiClient.delete(
    `/shift_report_details/${id}/delete/hard`,
  );
  return response.data;
};

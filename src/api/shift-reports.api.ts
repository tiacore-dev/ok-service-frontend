import {
  IShiftReport,
  IShiftReportQueryParams,
  IShiftReportWritePayload,
  ShiftReportApiResponse,
} from "../interfaces/shiftReports/IShiftReport";
import { apiClient } from "./base";

interface CreateShiftReportResponse {
  shift_report_id: string;
}

export interface CreateShiftReportsBulkPayload {
  user_ids: string[];
  date: number;
  project: string;
  places: string[];
  signed: boolean;
  short_shift: boolean;
  allowances: string[];
}

export interface CreateShiftReportsBulkResponse {
  msg: string;
  shift_report_ids: string[];
}

export interface ImportShiftReportPayload {
  shift_report: string;
  items: Array<{
    project_work: string;
    quantity: number;
    materials: Array<{
      project_material: string;
      quantity: number;
    }>;
  }>;
}

export interface ImportShiftReportResponse {
  msg: string;
  shift_report_id: string;
  items: Array<{
    shift_report_detail_id: string;
    shift_report_material_ids: string[];
  }>;
}

export interface ShiftReportCoordinates {
  ltd: number;
  lng: number;
  distance?: number;
}

export const fetchShiftReports = async (
  queryParams: IShiftReportQueryParams,
) => {
  const params = Object.entries(queryParams)
    .filter(([, value]) => value !== undefined && value !== null)
    .reduce<Record<string, string | number>>((acc, [key, value]) => {
      if (Array.isArray(value)) {
        if (value.length > 0) {
          acc[key] = value.join(",");
        }
      } else {
        acc[key] = value as string | number;
      }
      return acc;
    }, {});

  const { data } = await apiClient.get("/shift_reports/all", { params });
  return data;
};

export const fetchShiftReport = async (
  report_id: string,
): Promise<IShiftReport> => {
  const { data } = await apiClient.get<ShiftReportApiResponse>(
    `/shift_reports/${report_id}/view`,
  );

  return data.shift_report;
};

export const softDeleteShiftReport = async (
  report_id: string,
): Promise<void> => {
  await apiClient.patch(`/shift_reports/${report_id}/delete/soft`);
};

export const restoreShiftReport = async (report_id: string): Promise<void> => {
  await apiClient.patch(`/shift_reports/${report_id}/edit`, {
    deleted: false,
  });
};

export const hardDeleteShiftReport = async (
  report_id: string,
): Promise<void> => {
  await apiClient.delete(`/shift_reports/${report_id}/delete/hard`);
};

export const createShiftReport = async (
  createbleShiftReportData: IShiftReportWritePayload,
): Promise<CreateShiftReportResponse> => {
  const { data } = await apiClient.post<CreateShiftReportResponse>(
    "/shift_reports/add",
    createbleShiftReportData,
  );

  return data;
};

export const createShiftReportsBulk = async (
  payload: CreateShiftReportsBulkPayload,
  idempotencyKey: string,
): Promise<CreateShiftReportsBulkResponse> => {
  const { data } = await apiClient.post<CreateShiftReportsBulkResponse>(
    "/shift_reports/add-bulk",
    payload,
    { headers: { "Idempotency-Key": idempotencyKey } },
  );

  return data;
};

export const importShiftReportWorks = async (
  payload: ImportShiftReportPayload,
  idempotencyKey: string,
): Promise<ImportShiftReportResponse> => {
  const { data } = await apiClient.post<ImportShiftReportResponse>(
    "/shift_reports/import",
    payload,
    { headers: { "Idempotency-Key": idempotencyKey } },
  );

  return data;
};

export const editShiftReport = async (
  shift_report_id: string,
  editableShiftReportData: IShiftReportWritePayload,
): Promise<{ shift_report_id: string }> => {
  const { data } = await apiClient.patch<{ shift_report_id: string }>(
    `/shift_reports/${shift_report_id}/edit`,
    editableShiftReportData,
  );

  return data;
};

export const startShiftReport = async (
  shift_report_id: string,
  coordinates: ShiftReportCoordinates,
): Promise<void> => {
  await apiClient.patch(`/shift_reports/${shift_report_id}/start`, coordinates);
};

export const finishShiftReport = async (
  shift_report_id: string,
  coordinates: ShiftReportCoordinates,
): Promise<void> => {
  await apiClient.patch(
    `/shift_reports/${shift_report_id}/finish`,
    coordinates,
  );
};

export const signShiftReport = async (
  shift_report_id: string,
): Promise<void> => {
  await apiClient.patch(`/shift_reports/${shift_report_id}/sign`);
};

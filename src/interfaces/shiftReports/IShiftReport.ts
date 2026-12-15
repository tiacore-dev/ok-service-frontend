import type { IShiftReportAllowance } from "../allowances/IAllowance";

export interface IShiftReportUser {
  id: string;
  login: string;
  name: string;
}

export interface IShiftReport {
  shift_report_id?: string;
  number: number;
  user: string;
  date?: number;
  date_start?: number;
  date_end?: number;
  project: string;
  comment?: string;
  signed: boolean;
  night_shift: boolean;
  extreme_conditions: boolean;
  short_shift: boolean;
  deleted?: boolean;
  leave_id?: string;
  shift_report_details_sum?: number;
  allowances?: IShiftReportAllowance[];
  shift_report_allowances_percentage_sum?: number;
  shift_report_allowances_fixed_sum?: number;
  shift_report_allowances_sum?: number;
  shift_report_payroll_sum?: number;
  lng_start?: number;
  ltd_start?: number;
  lng_end?: number;
  ltd_end?: number;
  distance_start?: number;
  distance_end?: number;
  signed_by?: IShiftReportUser;
  signed_at?: number;
  updated_by?: IShiftReportUser;
  updated_at?: number;
}

export interface IShiftReportQueryParams {
  offset?: number;
  limit?: number;
  sort_by?: string;
  sort_order?: "asc" | "desc";
  user?: string | string[];
  date_from?: number;
  date_to?: number;
  date_start_from?: number;
  date_start_to?: number;
  date_end_from?: number;
  date_end_to?: number;
  project?: string | string[];
  place_id?: string | string[];
  lng_start?: number;
  ltd_start?: number;
  lng_end?: number;
  ltd_end?: number;
  distance_start?: number;
  distance_end?: number;
  night_shift?: string;
  extreme_conditions?: string;
  signed?: string;
  short_shift?: string;
  deleted?: string;
}

export interface IShiftReportsResponse {
  shift_reports: IShiftReport[];
  total: number;
}

export interface ShiftReportApiResponse {
  msg: string;
  shift_report: IShiftReport;
}

export type IShiftReportWritePayload = Omit<
  IShiftReport,
  | "shift_report_id"
  | "number"
  | "allowances"
  | "night_shift"
  | "extreme_conditions"
> & {
  allowances?: string[];
  night_shift?: boolean;
  extreme_conditions?: boolean;
};

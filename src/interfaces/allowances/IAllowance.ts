export type AllowanceType = "percentage" | "fixed";

export interface IAllowance {
  allowance_id: string;
  name: string;
  type: AllowanceType;
  value: number;
  is_active: boolean;
  is_default: boolean;
  created_at?: number;
  created_by?: string;
}

export interface IShiftReportAllowance {
  allowance_id: string;
  name: string;
  type: AllowanceType;
  value: number;
  amount: number;
  source?: string;
}

export interface AllowancePayload {
  name: string;
  type: AllowanceType;
  value: number;
  is_active?: boolean;
  is_default?: boolean;
}

export interface IEmployeeAllowance {
  employee_allowance_id: string;
  user: string;
  user_name: string;
  allowance_id: string;
  start_date: number;
  end_date: number;
  cancelled: boolean;
  cancelled_at: number | null;
  cancelled_by: string | null;
  created_at: number;
  created_by: string;
  updated_at: number | null;
  updated_by: string | null;
  allowance: IAllowance;
}

export interface EmployeeAllowanceCreatePayload {
  user: string;
  allowance_id: string;
  start_date: number;
  end_date: number;
}

export interface EmployeeAllowancePeriodPayload {
  start_date: number;
  end_date: number;
}

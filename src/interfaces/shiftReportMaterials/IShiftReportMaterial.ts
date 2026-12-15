import type { IProjectMaterialReference } from "../catalog/ICatalogReference";

export interface IShiftReportMaterial {
  shift_report_material_id?: string;
  shift_report: string;
  project_material: string;
  project_material_info?: IProjectMaterialReference | null;
  quantity: number;
  shift_report_detail?: string | null;
  created_at?: number;
  created_by?: string;
}

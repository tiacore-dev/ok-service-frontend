import type {
  ICatalogReference,
  IProjectWorkReference,
} from "../catalog/ICatalogReference";

export interface IProjectMaterial {
  project_material_id?: string;
  project_material_name?: string;
  project: string;
  material: string;
  material_name?: string | null;
  measurement_unit?: string | null;
  quantity: number;
  price?: number;
  summ?: number;
  project_work?: string | null;
  material_info?: ICatalogReference | null;
  project_work_info?: IProjectWorkReference | null;
  created_at?: number;
  created_by?: string;
}

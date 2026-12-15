import type { ICatalogReference } from "../catalog/ICatalogReference";

export interface IWorkMaterialRelation {
  work_material_relation_id?: string;
  work: string;
  material: string;
  work_info?: ICatalogReference | null;
  material_info?: ICatalogReference | null;
  quantity: number;
  created_at?: number;
  created_by?: string;
}

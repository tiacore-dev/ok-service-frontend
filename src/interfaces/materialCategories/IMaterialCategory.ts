export interface IMaterialCategory {
  material_category_id: string;
  name: string;
  parent_id: string | null;
  created_by?: string;
  created_at?: number;
  deleted?: boolean;
}

export interface IMaterialCategoryPathItem {
  id: string;
  name: string;
}

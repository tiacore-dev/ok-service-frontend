export interface ICatalogReferenceValue {
  id: string;
  name: string;
}

export interface ICatalogReference {
  id: string;
  name: string;
  measurement_unit: ICatalogReferenceValue | null;
  category_path: ICatalogReferenceValue[];
}

export interface IProjectWorkReference {
  project_work_id: string;
  project_work_name: string;
  work: string;
  work_info: ICatalogReference | null;
}

export interface IProjectMaterialReference {
  project_material_id: string;
  project_material_name: string | null;
  material: string;
  planned_quantity: number;
  project_work: string | null;
  material_info: ICatalogReference | null;
}

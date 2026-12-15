import { IMeasurementUnit } from "../measurementUnits/IMeasurementUnit";
import type { IMaterialCategoryPathItem } from "../materialCategories/IMaterialCategory";

export interface IMaterial {
  material_id?: string;
  name: string;
  measurement_unit: IMeasurementUnit;
  created_at?: number;
  created_by?: string;
  deleted?: boolean;
  category_id?: string | null;
  category_path?: IMaterialCategoryPathItem[];
}

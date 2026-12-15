import { createSlice } from "@reduxjs/toolkit";
import { TablePaginationConfig } from "antd";
import { FilterValue, SorterResult } from "antd/es/table/interface";
import { IMaterialsListColumn } from "../../../interfaces/materials/IMaterialsList";
import {
  defaultMaterialsFiltersState,
  type MaterialsFiltersState,
} from "../../../interfaces/materials/IMaterialsFiltersState";

export interface IMaterialsSettingsState {
  viewMode: "list" | "tree";
  pagination: TablePaginationConfig;
  filters: Record<string, FilterValue | null>;
  sorter: SorterResult<IMaterialsListColumn>;
  materialsFilters: MaterialsFiltersState;
}

const initialState: IMaterialsSettingsState = {
  viewMode: "list",
  pagination: {},
  filters: {},
  sorter: {},
  materialsFilters: { ...defaultMaterialsFiltersState },
};

const materialsSettingsSlice = createSlice({
  name: "materialsSettings",
  initialState,
  reducers: {
    saveMaterialsViewMode: (state, action: { payload: "list" | "tree" }) => {
      state.viewMode = action.payload;
    },
    saveMaterialsTableState: (
      state: IMaterialsSettingsState,
      action: { payload: IMaterialsSettingsState },
    ) => {
      state.pagination = action.payload.pagination;
      state.filters = action.payload.filters;
      state.sorter = action.payload.sorter;
    },
    saveMaterialsFiltersState: (
      state: IMaterialsSettingsState,
      action: { payload: MaterialsFiltersState },
    ) => {
      state.materialsFilters = action.payload;
    },
    clearMaterialsTableState: (state: IMaterialsSettingsState) => {
      state.viewMode = initialState.viewMode;
      state.pagination = initialState.pagination;
      state.filters = initialState.filters;
      state.sorter = initialState.sorter;
      state.materialsFilters = { ...defaultMaterialsFiltersState };
    },
  },
});

export const {
  saveMaterialsViewMode,
  saveMaterialsTableState,
  saveMaterialsFiltersState,
  clearMaterialsTableState,
} = materialsSettingsSlice.actions;

export const materialsSettings = materialsSettingsSlice.reducer;

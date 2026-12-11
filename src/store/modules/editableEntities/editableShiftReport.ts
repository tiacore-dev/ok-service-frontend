import { createSlice } from "@reduxjs/toolkit";
import { IShiftReport } from "../../../interfaces/shiftReports/IShiftReport";

export interface IEditableShiftReportState
  extends Omit<IShiftReport, "shift_report_id" | "number" | "allowances"> {
  sent: boolean;
  allowance_ids: string[];
}

const initialState: IEditableShiftReportState = {
  sent: false,
  user: "",
  // date_start: null,
  // date_end: null,
  project: "",
  comment: "",
  signed: false,
  night_shift: false,
  extreme_conditions: false,
  short_shift: false,
  lng_start: undefined,
  ltd_start: undefined,
  lng_end: undefined,
  ltd_end: undefined,
  distance_start: undefined,
  distance_end: undefined,
  allowance_ids: [],
};

const setShiftReportData = (
  state: IEditableShiftReportState,
  shiftReportData: IEditableShiftReportState | IShiftReport,
) => {
  state.user = shiftReportData.user;
  state.date = shiftReportData.date;
  state.date_end = shiftReportData.date_end;
  state.date_start = shiftReportData.date_start;
  state.project = shiftReportData.project;
  state.comment = shiftReportData.comment ?? "";
  state.signed = shiftReportData.signed;
  state.night_shift = shiftReportData.night_shift;
  state.extreme_conditions = shiftReportData.extreme_conditions;
  state.short_shift = shiftReportData.short_shift;
  state.lng_start = shiftReportData.lng_start;
  state.ltd_start = shiftReportData.ltd_start;
  state.lng_end = shiftReportData.lng_end;
  state.ltd_end = shiftReportData.ltd_end;
  state.distance_start = shiftReportData.distance_start;
  state.distance_end = shiftReportData.distance_end;
  state.allowance_ids =
    ("allowances" in shiftReportData
      ? shiftReportData.allowances
          .map((allowance) => allowance.allowance_id)
      : undefined) ?? [];
  state.sent = false;
};

const editableShiftReportSlice = createSlice({
  name: "shiftReport",
  initialState,
  reducers: {
    setShiftReportData: (
      state: IEditableShiftReportState,
      action: { payload: IShiftReport },
    ) => {
      setShiftReportData(state, action.payload);
    },

    setUser: (
      state: IEditableShiftReportState,
      action: { payload: string },
    ) => {
      state.user = action.payload;
    },

    setDate: (
      state: IEditableShiftReportState,
      action: { payload: number },
    ) => {
      state.date = action.payload;
    },
    setDateTo: (
      state: IEditableShiftReportState,
      action: { payload: number },
    ) => {
      state.date_end = action.payload;
    },
    setDateFrom: (
      state: IEditableShiftReportState,
      action: { payload: number },
    ) => {
      state.date_start = action.payload;
    },

    setProject: (
      state: IEditableShiftReportState,
      action: { payload: string },
    ) => {
      if (state.project === action.payload) {
        return;
      }
      state.project = action.payload;
      state.allowance_ids = [];
    },
    setAllowanceIds: (
      state: IEditableShiftReportState,
      action: { payload: string[] },
    ) => {
      state.allowance_ids = action.payload;
    },
    setComment: (
      state: IEditableShiftReportState,
      action: { payload: string },
    ) => {
      state.comment = action.payload;
    },

    toggleSigned: (state: IEditableShiftReportState) => {
      state.signed = !state.signed;
    },

    toggleShortShift: (state: IEditableShiftReportState) => {
      state.short_shift = !state.short_shift;
    },
    sendShiftReport: (state: IEditableShiftReportState) => {
      state.sent = true;
    },

    saveError: (state: IEditableShiftReportState) => {
      state.sent = false;
    },

    clearCreateShiftReportState: (state: IEditableShiftReportState) => {
      setShiftReportData(state, initialState);
    },
  },
});

export const { clearCreateShiftReportState, ...editShiftReportAction } =
  editableShiftReportSlice.actions;

export const editableShiftReport = editableShiftReportSlice.reducer;

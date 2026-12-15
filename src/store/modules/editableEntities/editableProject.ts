import { createSlice } from "@reduxjs/toolkit";
import { IProject } from "../../../interfaces/projects/IProject";

export interface IEditableProjectState extends IProject {
  sent: boolean;
}

const initialState: IEditableProjectState = {
  sent: false,
  project_id: undefined,
  name: "",
  object: "",
  project_leader: "",
  payroll_plan: undefined,
};

const setProjectData = (
  state: IEditableProjectState,
  projectData: Partial<IProject>,
) => {
  state.project_id = projectData.project_id;
  state.name = projectData.name;
  state.object = projectData.object;
  state.project_leader = projectData.project_leader;
  state.payroll_plan = projectData.payroll_plan;
  state.status = projectData.status;
  state.sent = false;
};

const editableProjectSlice = createSlice({
  name: "project",
  initialState,
  reducers: {
    setProjectData: (
      state: IEditableProjectState,
      action: { payload: IProject },
    ) => {
      setProjectData(state, action.payload);
    },

    setName: (state: IEditableProjectState, action: { payload: string }) => {
      state.name = action.payload;
    },

    setObject: (state: IEditableProjectState, action: { payload: string }) => {
      state.object = action.payload;
    },

    setProjectLeader: (
      state: IEditableProjectState,
      action: { payload: string },
    ) => {
      state.project_leader = action.payload;
    },

    setStatus: (
      state: IEditableProjectState,
      action: { payload: string | undefined },
    ) => {
      state.status = action.payload;
    },

    setPayrollPlan: (
      state: IEditableProjectState,
      action: { payload: number | null | undefined },
    ) => {
      state.payroll_plan = action.payload;
    },

    sendProject: (state: IEditableProjectState) => {
      state.sent = true;
    },

    saveError: (state: IEditableProjectState) => {
      state.sent = false;
    },

    clearCreateProjectState: (state: IEditableProjectState) => {
      setProjectData(state, initialState);
    },
  },
});

export const { clearCreateProjectState, ...editProjectAction } =
  editableProjectSlice.actions;

export const editableProject = editableProjectSlice.reducer;

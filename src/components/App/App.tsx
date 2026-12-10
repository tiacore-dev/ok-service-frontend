import * as React from "react";
import { Layout, notification } from "antd";
import { AppHeader } from "../AppHeader/AppHeader";
import { AppFooter } from "../AppFooter/AppFooter";
import { useLocation, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { IState } from "../../store/modules";
import "./App.less";
import { Route, Routes } from "react-router-dom";
import { Main } from "../../pages/main/main";
import { isMobile } from "../../utils/isMobile";
import { Users } from "../../pages/users/users.page";
import { Cities } from "../../pages/cities/cities.page";
import { Login } from "../../pages/auth/component/login";
import { Account } from "../../pages/auth/component/account";
import { Objects } from "../../pages/objects/objects.page";
import { NotificationContext } from "../../contexts/NotificationContext";
import { User } from "../../pages/user/user";
import { Object } from "../../pages/object/object";
import { Project } from "../../pages/project/project";
import { Works } from "../../pages/works/works.page";
import { Work } from "../../pages/work/work";
import { Materials } from "../../pages/materials/materials.page";
import { MaterialCategories } from "../../pages/material-categories/material-categories.page";
import { Material } from "../../pages/material/material";
import { WorkCategories } from "../../pages/work-categories/work-categories.page";
import { MeasurementUnits } from "../../pages/measurement-units/measurement-units.page";
import { ShiftReports } from "../../pages/shiftReports/shiftReports.page";
import { ShiftReport } from "../../pages/shiftReport/shiftReport";
import { Assignment } from "../../pages/assignment/assignment";
import { useQueryClient } from "@tanstack/react-query";
import { usersKeys } from "../../queries/users";
import { objectsKeys } from "../../queries/objects";
import { projectsKeys } from "../../queries/projects";
import { projectWorksKeys } from "../../queries/projectWorks";
import { worksKeys } from "../../queries/works";
import { workPricesKeys } from "../../queries/workPrices";
import { workCategoriesKeys } from "../../queries/workCategories";
import { measurementUnitsKeys } from "../../queries/measurementUnits";
import { materialsKeys } from "../../queries/materials";
import { workMaterialRelationsKeys } from "../../queries/workMaterialRelations";
import { objectStatusesKeys } from "../../queries/objectStatuses";
import { rolesKeys } from "../../queries/roles";
import { fetchObjectStatuses } from "../../api/object-statuses.api";
import { fetchRoles } from "../../api/roles.api";
import { citiesKeys } from "../../queries/cities";
import { positionsKeys } from "../../queries/positions";
import { Positions } from "../../pages/positions/positions.page";
import { Leaves } from "../../pages/leaves/leaves.page";
import { Leave } from "../../pages/leave/leave";
import { Manual } from "../../pages/manual/manual";
import { ApiKeys } from "../../pages/api-keys/api-keys.page";
import { WorkPlans } from "../../pages/work-plans/work-plans.page";
import { Acceptance } from "../../pages/acceptance/acceptance.page";
import { Acceptances } from "../../pages/acceptances/acceptances.page";
import { ObjectsProgress } from "../../pages/objects-progress/objects-progress.page";
import { SystemSettings } from "../../pages/system-settings/system-settings.page";
import { ShiftStandards } from "../../pages/shift-standards/shift-standards.page";
import { Allowances } from "../../pages/allowances/allowances.page";
import { Templates } from "../../pages/templates/templates.page";
import { TemplateParameters } from "../../pages/templates/template-parameters.page";
import {
  AdminMailingDetailRoute,
  NotificationsHome,
} from "../../pages/notifications/notification-routes";
import { Notifications } from "../../pages/notifications/notifications.page";
import { workPlansKeys } from "../../queries/workPlans";
import { objectStatsKeys } from "../../queries/objectStats";
import { projectLeaderStatsKeys } from "../../queries/projectLeaderStats";
import { acceptanceAttachmentsKeys } from "../../queries/acceptanceAttachments";
import { systemSettingsKeys } from "../../queries/systemSettings";
import { shiftStandardsKeys } from "../../queries/shiftStandards";
import { templatesKeys } from "../../queries/templates";
import {
  apiKeyPermissionRelationsKeys,
  apiKeyPermissionTypesKeys,
  apiKeysKeys,
} from "../../queries/apiKeys";

export const useloadSourse = (): {
  load: (access_token?: string) => Promise<void>;
  clearStates: () => void;
} => {
  const queryClient = useQueryClient();
  const notificationApi = React.useContext(NotificationContext);

  const clearStates = React.useCallback(() => {
    queryClient.invalidateQueries({
      queryKey: ["shiftReports"],
    });
    queryClient.invalidateQueries({
      queryKey: ["shiftReportDetails"],
    });
    queryClient.invalidateQueries({
      queryKey: ["shiftReport"],
    });
    queryClient.removeQueries({ queryKey: usersKeys.all() });
    queryClient.removeQueries({ queryKey: citiesKeys.all() });
    queryClient.removeQueries({ queryKey: positionsKeys.all() });
    queryClient.removeQueries({ queryKey: objectsKeys.all() });
    queryClient.removeQueries({ queryKey: projectsKeys.all() });
    queryClient.removeQueries({ queryKey: projectWorksKeys.all() });
    queryClient.removeQueries({ queryKey: worksKeys.all() });
    queryClient.removeQueries({ queryKey: materialsKeys.all() });
    queryClient.removeQueries({ queryKey: workMaterialRelationsKeys.all() });
    queryClient.removeQueries({ queryKey: workPricesKeys.all() });
    queryClient.removeQueries({ queryKey: workCategoriesKeys.all() });
    queryClient.removeQueries({ queryKey: measurementUnitsKeys.all() });
    queryClient.removeQueries({ queryKey: objectStatusesKeys.all() });
    queryClient.removeQueries({ queryKey: rolesKeys.all() });
    queryClient.removeQueries({ queryKey: workPlansKeys.all() });
    queryClient.removeQueries({ queryKey: objectStatsKeys.collection() });
    queryClient.removeQueries({ queryKey: projectLeaderStatsKeys.all() });
    queryClient.removeQueries({ queryKey: acceptanceAttachmentsKeys.all() });
    queryClient.removeQueries({ queryKey: systemSettingsKeys.all() });
    queryClient.removeQueries({ queryKey: shiftStandardsKeys.all() });
    queryClient.removeQueries({ queryKey: templatesKeys.all() });
    queryClient.removeQueries({ queryKey: apiKeysKeys.all() });
    queryClient.removeQueries({ queryKey: apiKeyPermissionTypesKeys.all() });
    queryClient.removeQueries({
      queryKey: apiKeyPermissionRelationsKeys.all(),
    });
  }, [queryClient]);

  const load = React.useCallback(
    async (_accessToken?: string) => {
      try {
        await queryClient.prefetchQuery({
          queryKey: objectStatusesKeys.list(),
          queryFn: fetchObjectStatuses,
        });
      } catch (err) {
        notificationApi.error({
          message: "Ошибка",
          description: "Ошибка при загрузке справочника статусов объектов",
        });
        console.error("fetchObjectStatuses", err);
      }

      try {
        await queryClient.prefetchQuery({
          queryKey: rolesKeys.list(),
          queryFn: fetchRoles,
        });
      } catch (err) {
        notificationApi.error({
          message: "Ошибка",
          description: "Ошибка при загрузке справочника ролей",
        });
        console.error("fetchRoles", err);
      }
    },
    [notificationApi, queryClient],
  );

  return { load, clearStates };
};

export const App = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const authData = useSelector((state: IState) => state.auth);
  const isAuth = authData.isAuth;
  React.useEffect(() => {
    if (location.pathname !== "/login") {
      if (!isAuth) {
        navigate("/login");
      } else if (location.pathname === "/") {
        navigate("/home");
      }
    }
  }, [isAuth, location]);

  React.useEffect(() => {
    if (!isAuth) {
      queryClient.clear();
    }
  }, [isAuth, queryClient]);

  const mobile = isMobile();

  React.useEffect(() => {
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js");
    }
  }, []);

  const [, contextHolder] = notification.useNotification();

  const fullScreenMode = useSelector(
    (state: IState) => state.settings.generalSettings.fullScreenMode,
  );

  const layoutClassName = [
    "app-layout",
    mobile ? "app-layout--mobile" : null,
    fullScreenMode ? "app-layout--fullscreen" : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <Layout>
        {isAuth && !fullScreenMode && <AppHeader isMobile={mobile} />}

        <Layout className={layoutClassName}>
          <Routes>
            <Route path="/">
              <Route index={true} element={<></>} />
              <Route path="home" element={<Main />} />
              <Route path="account" element={<Account />} />
              <Route path="notifications" element={<NotificationsHome />} />
              <Route
                path="notifications/personal"
                element={<Notifications />}
              />
              <Route
                path="notifications/mailings/:mailingId"
                element={<AdminMailingDetailRoute />}
              />
              <Route path="manual" element={<Manual />} />
              <Route path="login" element={<Login />} />
              <Route path="objects">
                <Route index={true} element={<Objects />} />
                <Route path=":objectId" element={<Object />} />
              </Route>
              <Route path="projects">
                <Route path=":projectId" element={<Project />} />
              </Route>
              <Route path="cities">
                <Route index={true} element={<Cities />} />
              </Route>
              <Route path="positions">
                <Route index={true} element={<Positions />} />
              </Route>
              <Route path="users">
                <Route index={true} element={<Users />} />
                <Route path=":userId" element={<User />} />
              </Route>
              <Route path="leaves">
                <Route index={true} element={<Leaves />} />
                <Route path=":leaveId" element={<Leave />} />
              </Route>
              <Route path="works">
                <Route index={true} element={<Works />} />
                <Route path="categories" element={<WorkCategories />} />
                <Route
                  path="measurement-units"
                  element={<MeasurementUnits />}
                />
                <Route path=":workId" element={<Work />} />
              </Route>
              <Route path="materials">
                <Route index={true} element={<Materials />} />
                <Route path="categories" element={<MaterialCategories />} />
                <Route path=":materialId" element={<Material />} />
              </Route>
              <Route path="api-keys" element={<ApiKeys />} />
              <Route path="system-settings" element={<SystemSettings />} />
              <Route path="shift-standards" element={<ShiftStandards />} />
              <Route path="allowances" element={<Allowances />} />
              <Route path="templates" element={<Templates />} />
              <Route
                path="templates/parameters"
                element={<TemplateParameters />}
              />
              <Route path="work-plans" element={<WorkPlans />} />
              <Route path="objects-progress" element={<ObjectsProgress />} />
              <Route
                path="acceptances/:acceptanceId"
                element={<Acceptance />}
              />
              <Route path="acceptances" element={<Acceptances />} />
              <Route path="shifts">
                <Route index={true} element={<ShiftReports />} />
                <Route path="assignment" element={<Assignment />} />
                <Route path=":shiftId" element={<ShiftReport />} />
              </Route>
            </Route>
          </Routes>
        </Layout>

        {isAuth && !fullScreenMode && <AppFooter />}
        {contextHolder}
      </Layout>
    </>
  );
};

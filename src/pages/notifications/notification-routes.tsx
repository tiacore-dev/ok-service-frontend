import React from "react";
import { Navigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { getCurrentRole } from "../../store/modules/auth";
import { RoleId } from "../../interfaces/roles/IRole";
import { AdminMailingDetailPage } from "./admin-mailing-detail.page";
import { AdminMailingsPage } from "./admin-mailings.page";
import { Notifications } from "./notifications.page";

export const NotificationsHome = () => {
  const role = useSelector(getCurrentRole);
  return role === RoleId.ADMIN ? <AdminMailingsPage /> : <Notifications />;
};

export const AdminMailingDetailRoute = () => {
  const role = useSelector(getCurrentRole);
  return role === RoleId.ADMIN ? (
    <AdminMailingDetailPage />
  ) : (
    <Navigate to="/notifications" replace />
  );
};

import { Breadcrumb, Layout, Table } from "antd";
import type { TableProps } from "antd";
import * as React from "react";
import { objectsDesktopColumns } from "./components/desktop.columns";
import { useDispatch, useSelector } from "react-redux";
import { IState } from "../../store/modules";
import { Filters } from "./components/filters";
import "./objects.page.less";
import { useNavigate } from "react-router-dom";
import { isMobile } from "../../utils/isMobile";
import { objectsMobileColumns } from "./components/mobile.columns";
import { IObjectsListColumn } from "../../interfaces/objects/IObjectsList";
import { Link } from "react-router-dom";
import { useUsersMap } from "../../queries/users";
import { RoleId } from "../../interfaces/roles/IRole";
import {
  saveObjectsFiltersState,
  saveObjectsTableState,
} from "../../store/modules/settings/objects";
import { useObjectsQuery } from "../../queries/objects";
import { useObjectStatuses } from "../../queries/objectStatuses";
import { useCitiesMap } from "../../queries/cities";
import type { IObjectsFiltersState } from "../../interfaces/objects/IObjectsFiltersState";
import { Actions } from "./components/actions";

export const Objects = () => {
  const { Content } = Layout;
  const navigate = useNavigate();
  const { usersMap } = useUsersMap();
  const filtersState = useSelector(
    (state: IState) => state.settings.objectsSettings.objectsFilters,
  );
  const { data: objectsList, isFetching } = useObjectsQuery(undefined, {
    projectLeaderIds: filtersState.projectLeaderIds ?? [],
  });

  const tableState = useSelector(
    (state: IState) => state.settings.objectsSettings,
  );
  const dispatch = useDispatch();

  const objectsData: IObjectsListColumn[] = React.useMemo(
    () =>
      (objectsList ?? []).map((doc, index) => ({
        ...doc,
        key: doc.object_id ?? `object-${index}`,
      })),
    [objectsList],
  );
  const { statusMap, statusOptions } = useObjectStatuses();
  const { citiesMap, cityOptions } = useCitiesMap();
  const handleTableChange: TableProps<IObjectsListColumn>["onChange"] = (
    pagination,
    filters,
    sorter,
  ) => {
    dispatch(
      saveObjectsTableState({
        pagination,
        filters,
        sorter: Array.isArray(sorter) ? sorter[0] : sorter,
      }),
    );
  };

  const paginationConfig = React.useMemo<
    TableProps<IObjectsListColumn>["pagination"]
  >(() => {
    return {
      ...tableState.pagination,
      showSizeChanger: true,
      pageSizeOptions: ["20", "50", "100"],
    };
  }, [tableState.pagination]);

  const columns = React.useMemo(
    () =>
      isMobile()
        ? objectsMobileColumns(navigate, statusMap, citiesMap)
        : objectsDesktopColumns(navigate, statusMap, usersMap, citiesMap),
    [navigate, statusMap, usersMap, citiesMap],
  );

  const handleFiltersChange = React.useCallback(
    (nextFilters: IObjectsFiltersState) => {
      dispatch(saveObjectsFiltersState(nextFilters));
    },
    [dispatch],
  );

  const statusSelectOptions = React.useMemo(
    () =>
      statusOptions.map((option) => ({
        label: option.label,
        value: option.value,
      })),
    [statusOptions],
  );

  const citySelectOptions = React.useMemo(
    () =>
      cityOptions.map((option) => ({
        label: option.label,
        value: option.value,
      })),
    [cityOptions],
  );

  const userSelectOptions = React.useMemo(() => {
    return Object.values(usersMap).map((user) => ({
      label: user.name,
      value: user.user_id ?? user.name,
    }));
  }, [usersMap]);

  const projectLeaderSelectOptions = React.useMemo(
    () =>
      Object.values(usersMap)
        .filter((user): user is typeof user & { user_id: string } =>
          Boolean(user.user_id) && user.role === RoleId.PROJECT_LEADER,
        )
        .map((user) => ({ label: user.name, value: user.user_id })),
    [usersMap],
  );

  const filteredObjectsData: IObjectsListColumn[] = React.useMemo(() => {
    const searchValue = filtersState.search.trim().toLowerCase();
    const orderNumber = (filtersState.orderNumber ?? "").trim().toLowerCase();

    const filtered = objectsData.filter((object) => {
      const name = (object.name ?? "").toLowerCase();
      const address = (object.address ?? "").toLowerCase();
      const description = (object.description ?? "").toLowerCase();
      const managerName = (usersMap[object.manager]?.name ?? "").toLowerCase();
      const objectOrderNumber = (object.order_number ?? "").toLowerCase();

      const matchesSearch = searchValue
        ? name.includes(searchValue) ||
          address.includes(searchValue) ||
          description.includes(searchValue) ||
          managerName.includes(searchValue)
        : true;
      const matchesStatus = filtersState.statusId
        ? object.status === filtersState.statusId
        : true;
      const matchesCity = filtersState.cityId
        ? object.city === filtersState.cityId
        : true;
      const matchesManager = filtersState.managerId
        ? object.manager === filtersState.managerId
        : true;
      const matchesOrderNumber = orderNumber
        ? objectOrderNumber.includes(orderNumber)
        : true;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesCity &&
        matchesManager &&
        matchesOrderNumber
      );
    });

    const direction = filtersState.sortOrder === "ascend" ? 1 : -1;
    const compareText = (a: string, b: string) =>
      a.localeCompare(b, undefined, { sensitivity: "base" }) * direction;

    return filtered.sort((a, b) => {
      switch (filtersState.sortField) {
        case "city":
          return compareText(
            a.city ? citiesMap[a.city]?.name ?? "" : "",
            b.city ? citiesMap[b.city]?.name ?? "" : "",
          );
        case "status":
          return compareText(
            statusMap[a.status]?.name ?? "",
            statusMap[b.status]?.name ?? "",
          );
        case "manager":
          return compareText(
            usersMap[a.manager]?.name ?? "",
            usersMap[b.manager]?.name ?? "",
          );
        case "name":
        default:
          return compareText(a.name ?? "", b.name ?? "");
      }
    });
  }, [objectsData, filtersState, usersMap, citiesMap, statusMap]);
  return (
    <>
      <Breadcrumb
        className="breadcrumb"
        items={[
          { title: <Link to="/home">Главная</Link> },
          { title: "Объекты" },
        ]}
      />
      <Content className="objects">
        <Actions />
        <Filters
          filtersState={filtersState}
          onFiltersChange={handleFiltersChange}
          statusOptions={statusSelectOptions}
          cityOptions={citySelectOptions}
          managerOptions={userSelectOptions}
          projectLeaderOptions={projectLeaderSelectOptions}
        />
        <Table
          dataSource={filteredObjectsData}
          columns={columns}
          loading={isFetching}
          pagination={paginationConfig}
          onChange={handleTableChange}
        />
      </Content>
    </>
  );
};

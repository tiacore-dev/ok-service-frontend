"use client";

import { Alert, Breadcrumb, Layout, Table, Typography } from "antd";
import type { ColumnsType, TableProps } from "antd/es/table";
import { DeleteOutlined } from "@ant-design/icons";
import * as React from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { MaterialsFilters } from "./components/filters";
import "./materials.page.less";
import type { MaterialsFiltersState } from "../../interfaces/materials/IMaterialsFiltersState";
import type { IMaterialsListColumn } from "../../interfaces/materials/IMaterialsList";
import type { IState } from "../../store/modules";
import { getCurrentRole } from "../../store/modules/auth";
import { saveMaterialsFiltersState } from "../../store/modules/settings/materials";
import { RoleId } from "../../interfaces/roles/IRole";
import { getApiErrorMessage } from "../../utils/getApiErrorMessage";
import { isMobile } from "../../utils/isMobile";
import { dateTimestampToLocalString } from "../../utils/dateConverter";
import { useMaterialCategoriesQuery } from "../../queries/materialCategories";
import { useMaterialsMap } from "../../queries/materials";
import {
  buildMaterialsTree,
  expandableMaterialTreeKeys,
  type MaterialsTreeRow,
} from "../../utils/materialCategoryTree";
import { MaterialsActions } from "./components/actions";

export const Materials = () => {
  const { Content } = Layout;
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const currentRole = useSelector(getCurrentRole);
  const filtersState = useSelector(
    (state: IState) => state.settings.materialsSettings.materialsFilters,
  );
  const {
    materials,
    isPending: isMaterialsPending,
    isFetching: isMaterialsFetching,
    isError: isMaterialsError,
    error: materialsError,
  } = useMaterialsMap();
  const {
    data: categories = [],
    isPending: areCategoriesPending,
    isFetching: areCategoriesFetching,
    isError: areCategoriesError,
    error: categoriesError,
  } = useMaterialCategoriesQuery();

  const materialsData: IMaterialsListColumn[] = React.useMemo(
    () =>
      materials.map((material, index) => ({
        ...material,
        key: material.material_id ?? `material-${index}`,
      })),
    [materials],
  );

  const searchValue = filtersState.search.trim();
  const filteredMaterialsData: IMaterialsListColumn[] = React.useMemo(() => {
    const normalizedSearch = searchValue.toLocaleLowerCase("ru");
    const filtered = materialsData.filter((material) => {
      const matchesSearch = normalizedSearch
        ? material.name.toLocaleLowerCase("ru").includes(normalizedSearch)
        : true;
      const matchesDeleted =
        filtersState.deletedFilter === "all"
          ? true
          : filtersState.deletedFilter === "active"
            ? !material.deleted
            : Boolean(material.deleted);

      return matchesSearch && matchesDeleted;
    });

    const sorted = [...filtered].sort((a, b) => {
      const direction = filtersState.sortOrder === "ascend" ? 1 : -1;
      const compareText = (first: string, second: string) =>
        first.localeCompare(second, undefined, { sensitivity: "base" }) *
        direction;

      if (filtersState.sortField === "measurement_unit") {
        return compareText(
          a.measurement_unit?.name ?? "",
          b.measurement_unit?.name ?? "",
        );
      }

      if (filtersState.sortField === "created_at") {
        return ((a.created_at ?? 0) - (b.created_at ?? 0)) * direction;
      }

      return compareText(a.name ?? "", b.name ?? "");
    });

    return sorted;
  }, [
    filtersState.deletedFilter,
    filtersState.sortField,
    filtersState.sortOrder,
    materialsData,
    searchValue,
  ]);

  const treeData = React.useMemo(
    () =>
      buildMaterialsTree(
        categories,
        filteredMaterialsData,
        Boolean(searchValue),
      ),
    [categories, filteredMaterialsData, searchValue],
  );
  const expandedRowKeys = React.useMemo(
    () => (searchValue ? expandableMaterialTreeKeys(treeData) : undefined),
    [searchValue, treeData],
  );
  const handleFiltersChange = React.useCallback(
    (nextFilters: MaterialsFiltersState) => {
      dispatch(saveMaterialsFiltersState(nextFilters));
    },
    [dispatch],
  );

  const columns = React.useMemo<ColumnsType<MaterialsTreeRow>>(() => {
    const renderName = (row: MaterialsTreeRow) => {
      if (row.kind === "category") {
        return (
          <Typography.Text strong>
            {row.category.deleted && (
              <DeleteOutlined className="materials__deleted-icon" />
            )}
            {row.name}
          </Typography.Text>
        );
      }
      if (row.kind === "uncategorized") {
        return <Typography.Text strong>{row.name}</Typography.Text>;
      }

      const material = row.material;
      return (
        <div className="materials__tree-material">
          <div>
            {material.deleted && (
              <DeleteOutlined className="materials__deleted-icon" />
            )}
            {currentRole === RoleId.USER ? (
              material.name
            ) : (
              <a
                className="materials__table__number"
                onClick={() => navigate(`/materials/${material.key}`)}
              >
                {material.name}
              </a>
            )}
          </div>
          {searchValue && row.categoryPath && (
            <Typography.Text
              type="secondary"
              className="materials__tree-material-path"
            >
              {row.categoryPath}
            </Typography.Text>
          )}
        </div>
      );
    };

    if (isMobile()) {
      return [
        {
          title: "Материал",
          dataIndex: "name",
          key: "mobileData",
          render: (_value, row) => {
            if (row.kind !== "material") {
              return (
                <div className="materials__tree-category-mobile">
                  {renderName(row)}
                </div>
              );
            }
            return (
              <div className="materials__tree-material-mobile">
                {renderName(row)}
                <span>
                  Единица измерения: {row.material.measurement_unit.name}
                </span>
                <span>
                  Дата создания:{" "}
                  {row.material.created_at
                    ? dateTimestampToLocalString(row.material.created_at)
                    : "—"}
                </span>
              </div>
            );
          },
        },
      ];
    }

    return [
      {
        title: "Наименование",
        dataIndex: "name",
        key: "name",
        width: "40%",
        render: (_value, row) => renderName(row),
      },
      {
        title: "Единица измерения",
        key: "measurement_unit",
        width: "20%",
        render: (_value, row) =>
          row.kind === "material" ? row.material.measurement_unit.name : null,
      },
      {
        title: "Дата создания",
        key: "created_at",
        width: "20%",
        render: (_value, row) =>
          row.kind === "material" && row.material.created_at
            ? dateTimestampToLocalString(row.material.created_at)
            : null,
      },
    ];
  }, [currentRole, navigate, searchValue]);

  const isLoading =
    isMaterialsPending ||
    isMaterialsFetching ||
    areCategoriesPending ||
    areCategoriesFetching;
  const tableProps: TableProps<MaterialsTreeRow> = searchValue
    ? { expandable: { expandedRowKeys } }
    : { expandable: { defaultExpandAllRows: false } };

  return (
    <>
      <Breadcrumb
        className="breadcrumb"
        items={[
          { title: <Link to="/home">Главная</Link> },
          { title: "Материалы" },
        ]}
      />
      <Content className="materials">
        <MaterialsActions />
        <MaterialsFilters
          filtersState={filtersState}
          onFiltersChange={handleFiltersChange}
        />
        {isMaterialsError && (
          <Alert
            type="error"
            showIcon
            message={getApiErrorMessage(
              materialsError,
              "Не удалось загрузить материалы",
            )}
          />
        )}
        {areCategoriesError && (
          <Alert
            type="error"
            showIcon
            message={getApiErrorMessage(
              categoriesError,
              "Не удалось загрузить категории материалов",
            )}
          />
        )}
        <Table<MaterialsTreeRow>
          rowKey="key"
          pagination={false}
          dataSource={treeData}
          columns={columns}
          loading={isLoading}
          bordered={!isMobile()}
          indentSize={20}
          {...tableProps}
        />
      </Content>
    </>
  );
};

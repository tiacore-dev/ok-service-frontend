"use client";

import {
  Alert,
  Breadcrumb,
  Button,
  Layout,
  Segmented,
  Spin,
  Table,
  Tooltip,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  ApartmentOutlined,
  DeleteOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
import * as React from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { MaterialsFilters } from "./components/filters";
import "./materials.page.less";
import type { MaterialsFiltersState } from "../../interfaces/materials/IMaterialsFiltersState";
import type { IMaterialsListColumn } from "../../interfaces/materials/IMaterialsList";
import type { IState } from "../../store/modules";
import { getCurrentRole } from "../../store/modules/auth";
import {
  saveMaterialsFiltersState,
  saveMaterialsViewMode,
} from "../../store/modules/settings/materials";
import { RoleId } from "../../interfaces/roles/IRole";
import { getApiErrorMessage } from "../../utils/getApiErrorMessage";
import { isMobile } from "../../utils/isMobile";
import { dateTimestampToLocalString } from "../../utils/dateConverter";
import { useMaterialCategoriesQuery } from "../../queries/materialCategories";
import { useMaterialsQuery } from "../../queries/materials";
import type { MaterialsListParams } from "../../api/materials.api";
import {
  getMaterialCategoryPath,
  type MaterialsTreeRow,
} from "../../utils/materialCategoryTree";
import { MaterialsActions } from "./components/actions";
import { MaterialsTreeTable } from "./components/MaterialsTreeTable";

const LIST_PAGE_SIZE = 100;

export const Materials = () => {
  const { Content } = Layout;
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const currentRole = useSelector(getCurrentRole);
  const filtersState = useSelector(
    (state: IState) => state.settings.materialsSettings.materialsFilters,
  );
  const viewMode = useSelector(
    (state: IState) => state.settings.materialsSettings.viewMode ?? "list",
  );
  const [debouncedSearch, setDebouncedSearch] = React.useState(
    filtersState.search.trim(),
  );
  const [loadedPagesState, setLoadedPagesState] = React.useState<{
    key: string;
    count: number;
  }>({ key: "", count: 1 });
  const loadMoreRef = React.useRef<HTMLDivElement | null>(null);
  const loadMoreLocked = React.useRef(false);

  React.useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedSearch(filtersState.search.trim()),
      350,
    );
    return () => window.clearTimeout(timer);
  }, [filtersState.search]);

  const categoriesQuery = useMaterialCategoriesQuery();
  const categories = categoriesQuery.data ?? [];
  const serverListEnabled = viewMode === "list";
  const params = React.useMemo<MaterialsListParams>(
    () => ({
      offset: 0,
      limit: LIST_PAGE_SIZE,
      ...(debouncedSearch ? { name: debouncedSearch } : {}),
      ...(filtersState.deletedFilter !== "all"
        ? { deleted: filtersState.deletedFilter === "deleted" }
        : {}),
      sort_by: filtersState.sortField,
      sort_order: filtersState.sortOrder === "ascend" ? "asc" : "desc",
    }),
    [
      debouncedSearch,
      filtersState.deletedFilter,
      filtersState.sortField,
      filtersState.sortOrder,
    ],
  );
  const isSearchDebouncing = debouncedSearch !== filtersState.search.trim();
  const listQueryKey = JSON.stringify(params);
  const loadedPageCount =
    loadedPagesState.key === listQueryKey ? loadedPagesState.count : 1;
  const pageQueries = useMaterialsQuery(
    serverListEnabled && !isSearchDebouncing
      ? Array.from({ length: loadedPageCount }, (_, pageIndex) => ({
          params: { ...params, offset: pageIndex * LIST_PAGE_SIZE },
        }))
      : [],
  ).queries;
  const firstPageQuery = pageQueries[0];
  const serverMaterials = React.useMemo<IMaterialsListColumn[]>(
    () =>
      pageQueries.flatMap((query, pageIndex) =>
        (query.data?.materials ?? []).map((material, rowIndex) => ({
          ...material,
          key: material.material_id ?? `material-page-${pageIndex}-${rowIndex}`,
        })),
      ),
    [pageQueries],
  );

  const serverTotal = firstPageQuery?.data?.total ?? 0;
  const serverErrorQuery = pageQueries.find((query) => query.isError);
  const materialsError = serverErrorQuery?.error;
  const isMaterialsError = pageQueries.some((query) => query.isError);
  const isLoading = serverListEnabled
    ? isSearchDebouncing ||
      (Boolean(firstPageQuery?.isPending || firstPageQuery?.isFetching) &&
        serverMaterials.length === 0)
    : false;
  const listMaterials = serverMaterials;
  const listTotal = serverTotal;
  const hasMoreRows = listMaterials.length < listTotal;
  const isLoadingMore = serverListEnabled
    ? pageQueries.slice(1).some((query) => query.isPending || query.isFetching)
    : false;

  React.useEffect(() => {
    if (!isLoadingMore) loadMoreLocked.current = false;
  }, [isLoadingMore, loadedPageCount, listMaterials.length]);

  React.useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (
      !sentinel ||
      !hasMoreRows ||
      isLoading ||
      isLoadingMore ||
      isMaterialsError ||
      typeof IntersectionObserver === "undefined"
    )
      return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || loadMoreLocked.current) return;
        loadMoreLocked.current = true;
        if (serverListEnabled) {
          setLoadedPagesState({
            key: listQueryKey,
            count: loadedPageCount + 1,
          });
        }
      },
      { rootMargin: "300px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [
    hasMoreRows,
    isLoading,
    isLoadingMore,
    isMaterialsError,
    listQueryKey,
    loadedPageCount,
    serverListEnabled,
  ]);

  const searchValue = filtersState.search.trim();
  const mobile = isMobile();
  const renderMaterialName = (material: IMaterialsListColumn) => (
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
      {viewMode === "tree" && searchValue && material.category_path?.length ? (
        <Typography.Text
          type="secondary"
          className="materials__tree-material-path"
        >
          {getMaterialCategoryPath(material, categories)}
        </Typography.Text>
      ) : null}
    </div>
  );

  const columns = React.useMemo<ColumnsType<MaterialsTreeRow>>(() => {
    if (mobile) {
      return [
        {
          title: viewMode === "tree" ? "Материал" : "Материалы",
          dataIndex: "name",
          key: "material",
          width: "100%",
          render: (_value, row) => {
            if (row.kind === "category" || row.kind === "uncategorized") {
              return <Typography.Text strong>{row.name}</Typography.Text>;
            }
            if (row.kind !== "material") return row.name;
            return (
              <div className="materials__tree-material-mobile">
                {renderMaterialName(row.material)}
                {viewMode === "list" && (
                  <span>
                    Категория:{" "}
                    {getMaterialCategoryPath(row.material, categories) ||
                      "Без категории"}
                  </span>
                )}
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

    const materialCell = (row: MaterialsTreeRow) =>
      row.kind === "material" ? renderMaterialName(row.material) : null;

    return [
      {
        title: "Наименование",
        dataIndex: "name",
        key: "name",
        width: viewMode === "tree" ? "40%" : "30%",
        render: (_value, row) => materialCell(row),
      },
      ...(viewMode === "list"
        ? [
            {
              title: "Категория",
              key: "category",
              width: "25%",
              render: (_value: unknown, row: MaterialsTreeRow) =>
                row.kind === "material"
                  ? getMaterialCategoryPath(row.material, categories) ||
                    "Без категории"
                  : null,
            },
          ]
        : []),
      {
        title: "Единица измерения",
        key: "measurement_unit",
        width: viewMode === "tree" ? "20%" : "20%",
        render: (_value, row) =>
          row.kind === "material" ? row.material.measurement_unit.name : null,
      },
      {
        title: "Дата создания",
        key: "created_at",
        width: viewMode === "tree" ? "20%" : "25%",
        render: (_value, row) =>
          row.kind === "material" && row.material.created_at
            ? dateTimestampToLocalString(row.material.created_at)
            : null,
      },
    ];
  }, [categories, currentRole, mobile, navigate, searchValue, viewMode]);

  const listRows = React.useMemo<MaterialsTreeRow[]>(
    () =>
      listMaterials.map((material) => ({
        kind: "material",
        key: `material-${material.key}`,
        name: material.name,
        material,
        categoryPath: getMaterialCategoryPath(material, categories),
      })),
    [categories, listMaterials],
  );

  const handleFiltersChange = React.useCallback(
    (nextFilters: MaterialsFiltersState) => {
      dispatch(saveMaterialsFiltersState(nextFilters));
    },
    [dispatch],
  );

  const retryMaterials = () => {
    pageQueries.forEach((query) => void query.refetch());
  };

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
        <div className="materials__toolbar">
          <MaterialsFilters
            filtersState={filtersState}
            onFiltersChange={handleFiltersChange}
          />
          <Segmented
            className="materials__view-mode"
            aria-label="Режим просмотра материалов"
            value={viewMode}
            options={[
              {
                label: (
                  <Tooltip title="Список">
                    <UnorderedListOutlined aria-label="Список" />
                  </Tooltip>
                ),
                value: "list",
              },
              {
                label: (
                  <Tooltip title="Дерево">
                    <ApartmentOutlined aria-label="Дерево" />
                  </Tooltip>
                ),
                value: "tree",
              },
            ]}
            onChange={(value) =>
              dispatch(saveMaterialsViewMode(value as "list" | "tree"))
            }
          />
        </div>
        {isMaterialsError && viewMode === "list" && (
          <Alert
            type="error"
            showIcon
            message={getApiErrorMessage(
              materialsError,
              "Не удалось загрузить материалы",
            )}
            action={<Button onClick={retryMaterials}>Повторить</Button>}
          />
        )}
        {viewMode === "tree" ? (
          <MaterialsTreeTable
            categories={categories}
            filters={filtersState}
            columns={columns}
            categoriesLoading={
              categoriesQuery.isPending || categoriesQuery.isFetching
            }
            categoriesError={
              categoriesQuery.isError ? categoriesQuery.error : null
            }
            canEdit={
              currentRole === RoleId.ADMIN &&
              !mobile &&
              window.matchMedia("(pointer: fine)").matches &&
              !categoriesQuery.isError
            }
          />
        ) : (
          <>
            <Table<MaterialsTreeRow>
              rowKey="key"
              pagination={false}
              dataSource={listRows}
              columns={columns}
              loading={isLoading}
              bordered={!mobile}
            />
            {hasMoreRows && !isMaterialsError && (
              <div
                ref={loadMoreRef}
                className="materials__load-more-sentinel"
                aria-live="polite"
              >
                {isLoadingMore && <Spin size="small" />}
              </div>
            )}
          </>
        )}
      </Content>
    </>
  );
};

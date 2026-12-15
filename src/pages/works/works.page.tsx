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
} from "antd";
import { ApartmentOutlined, UnorderedListOutlined } from "@ant-design/icons";
import * as React from "react";
import { worksDesktopColumns } from "./components/desktop.columns";
import { useDispatch, useSelector } from "react-redux";
import { WorksFilters } from "./components/filters";
import "./works.page.less";
import { useNavigate, Link } from "react-router-dom";
import { isMobile } from "../../utils/isMobile";
import { worksMobileColumns } from "./components/mobile.columns";
import type { IWorksListColumn } from "../../interfaces/works/IWorksList";
import type { WorksFiltersState } from "../../interfaces/works/IWorksFiltersState";
import type { IState } from "../../store/modules";
import { getCurrentRole } from "../../store/modules/auth";
import {
  saveWorksFiltersState,
  saveWorksViewMode,
} from "../../store/modules/settings/works";
import { useWorksQuery } from "../../queries/works";
import { useWorkCategoriesQuery } from "../../queries/workCategories";
import { WorksActions } from "./components/actions";
import { ImportWorks } from "./components/import";
import { WorksTreeTable } from "./components/WorksTreeTable";
import { workCategoryOptions } from "../../utils/workCategoryTree";
import { RoleId } from "../../interfaces/roles/IRole";

const DEFAULT_PAGE_SIZE = 100;

export const Works = () => {
  const { Content } = Layout;
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [importMode, setImportMode] = React.useState(false);
  const [loadedPagesState, setLoadedPagesState] = React.useState<{
    key: string;
    count: number;
  }>({ key: "", count: 1 });
  const loadMoreRef = React.useRef<HTMLDivElement | null>(null);
  const loadMoreLocked = React.useRef(false);
  const filtersState = useSelector(
    (state: IState) => state.settings.worksSettings.worksFilters,
  );
  const viewMode = useSelector(
    (state: IState) => state.settings.worksSettings.viewMode ?? "list",
  );
  const currentRole = useSelector(getCurrentRole);
  const [debouncedSearch, setDebouncedSearch] = React.useState(
    filtersState.search.trim(),
  );

  React.useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedSearch(filtersState.search.trim()),
      350,
    );
    return () => window.clearTimeout(timer);
  }, [filtersState.search]);

  const categoriesQuery = useWorkCategoriesQuery();
  const workCategoriesData = categoriesQuery.data;
  const workCategoriesOptions = React.useMemo(
    () => workCategoryOptions(workCategoriesData ?? []),
    [workCategoriesData],
  );
  const canUseServerList = viewMode === "list" && !importMode;
  const shouldLoadFullCatalog = importMode;

  const pageParams = React.useMemo(
    () => ({
      limit: DEFAULT_PAGE_SIZE,
      ...(debouncedSearch ? { name: debouncedSearch } : {}),
      ...(filtersState.categoryId ? { category: filtersState.categoryId } : {}),
      ...(filtersState.deletedFilter !== "all"
        ? { deleted: filtersState.deletedFilter === "deleted" }
        : {}),
      sort_by: filtersState.sortField,
      sort_order:
        filtersState.sortOrder === "ascend"
          ? ("asc" as const)
          : ("desc" as const),
    }),
    [
      debouncedSearch,
      filtersState.categoryId,
      filtersState.deletedFilter,
      filtersState.sortField,
      filtersState.sortOrder,
    ],
  );
  const isSearchDebouncing = debouncedSearch !== filtersState.search.trim();
  const listQueryKey = JSON.stringify([pageParams, filtersState.sortField]);
  const loadedPageCount =
    loadedPagesState.key === listQueryKey ? loadedPagesState.count : 1;
  const worksRequests =
    canUseServerList && !isSearchDebouncing
      ? Array.from({ length: loadedPageCount }, (_, pageIndex) => ({
          params: { ...pageParams, offset: pageIndex * DEFAULT_PAGE_SIZE },
        }))
      : shouldLoadFullCatalog
        ? [{ params: { unpaged: true as const } }]
        : [];
  const worksQuery = useWorksQuery(worksRequests);
  const worksPageQueries = canUseServerList ? worksQuery.queries : [];
  const fullWorksQuery = shouldLoadFullCatalog
    ? worksQuery.queries[0]
    : undefined;
  const worksPageQuery = worksPageQueries[0];
  const worksData = fullWorksQuery?.data?.works ?? [];
  const categoriesError = categoriesQuery.isError;
  const pageWorksData: IWorksListColumn[] = React.useMemo(
    () =>
      worksPageQueries.flatMap((query, pageIndex) =>
        (query.data?.works ?? []).map((work, rowIndex) => ({
          ...work,
          key: work.work_id ?? `work-page-${pageIndex}-${rowIndex}`,
        })),
      ),
    [worksPageQueries],
  );

  const columns = React.useMemo(
    () =>
      isMobile()
        ? worksMobileColumns(navigate, currentRole)
        : worksDesktopColumns(navigate, currentRole),
    [navigate, currentRole],
  );
  const isFullCatalogLoading =
    shouldLoadFullCatalog &&
    (fullWorksQuery?.isPending || fullWorksQuery?.isFetching);
  const isWorksError = canUseServerList
    ? worksPageQueries.some((query) => query.isError)
    : shouldLoadFullCatalog && Boolean(fullWorksQuery?.isError);
  const isCategoryFilterError =
    Boolean(filtersState.categoryId) && categoriesQuery.isError;
  const isLoading = canUseServerList
    ? isSearchDebouncing ||
      (Boolean(worksPageQuery?.isPending || worksPageQuery?.isFetching) &&
        pageWorksData.length === 0)
    : isFullCatalogLoading;
  const listData = pageWorksData;
  const listTotal = worksPageQuery?.data?.total ?? 0;
  const visibleListCount = pageWorksData.length;
  const hasMoreListRows = visibleListCount < listTotal;
  const isLoadingMoreListRows = canUseServerList
    ? worksPageQueries
        .slice(1)
        .some((query) => query.isPending || query.isFetching)
    : false;

  React.useEffect(() => {
    if (!isLoadingMoreListRows) loadMoreLocked.current = false;
  }, [isLoadingMoreListRows, loadedPageCount, listData.length]);

  React.useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (
      !sentinel ||
      !hasMoreListRows ||
      isLoading ||
      isLoadingMoreListRows ||
      isWorksError ||
      typeof IntersectionObserver === "undefined"
    )
      return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || loadMoreLocked.current) return;
        loadMoreLocked.current = true;
        if (canUseServerList) {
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
    canUseServerList,
    hasMoreListRows,
    isLoading,
    isLoadingMoreListRows,
    isWorksError,
    listQueryKey,
    loadedPageCount,
  ]);

  const handleFiltersChange = React.useCallback(
    (nextFilters: WorksFiltersState) => {
      dispatch(saveWorksFiltersState(nextFilters));
    },
    [dispatch],
  );
  const refetchWorks = () => {
    if (canUseServerList)
      worksPageQueries.forEach((query) => void query.refetch());
    else if (shouldLoadFullCatalog) void fullWorksQuery?.refetch();
    void categoriesQuery.refetch();
  };

  return (
    <>
      <Breadcrumb
        className="breadcrumb"
        items={[
          { title: <Link to="/home">Главная</Link> },
          { title: "Работы" },
        ]}
      />
      <Content className="works__content">
        <WorksActions onImportClick={() => setImportMode(true)} />

        {importMode ? (
          isFullCatalogLoading ? (
            <Spin />
          ) : fullWorksQuery?.isError ? (
            <Alert
              type="error"
              showIcon
              message="Не удалось загрузить работы для импорта"
              action={
                <Button onClick={() => void fullWorksQuery?.refetch()}>
                  Повторить
                </Button>
              }
            />
          ) : (
            <ImportWorks
              works={worksData}
              onClose={() => setImportMode(false)}
            />
          )
        ) : (
          <>
            <div className="works__toolbar">
              <WorksFilters
                filtersState={filtersState}
                onFiltersChange={handleFiltersChange}
                workCategoriesOptions={workCategoriesOptions}
                treeMode={viewMode === "tree"}
              />
              <Segmented
                className="works__view-mode"
                aria-label="Режим просмотра работ"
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
                onChange={(value) => {
                  dispatch(saveWorksViewMode(value as "list" | "tree"));
                }}
              />
            </div>
            {(isWorksError || isCategoryFilterError) && (
              <Alert
                type="error"
                showIcon
                message="Не удалось загрузить справочник работ"
                action={<Button onClick={refetchWorks}>Повторить</Button>}
              />
            )}
            {viewMode === "tree" ? (
              <WorksTreeTable
                categories={workCategoriesData ?? []}
                filters={filtersState}
                columns={columns}
                categoriesLoading={
                  categoriesQuery.isPending || categoriesQuery.isFetching
                }
                categoriesError={categoriesQuery.isError}
                canEdit={
                  currentRole === RoleId.ADMIN &&
                  !isMobile() &&
                  window.matchMedia("(pointer: fine)").matches &&
                  !categoriesError &&
                  !isWorksError
                }
              />
            ) : (
              <>
                <Table
                  pagination={false}
                  dataSource={listData}
                  columns={columns}
                  loading={isLoading}
                  rowKey="key"
                />
                {hasMoreListRows && (
                  <div
                    ref={loadMoreRef}
                    className="works__load-more-sentinel"
                    aria-live="polite"
                  >
                    {isLoadingMoreListRows && <Spin size="small" />}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </Content>
    </>
  );
};

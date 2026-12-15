import * as React from "react";
import { Alert, Button, Pagination, Spin, Table, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  DeleteOutlined,
  FolderOutlined,
  LoadingOutlined,
} from "@ant-design/icons";
import type { IMaterialCategory } from "../../../interfaces/materialCategories/IMaterialCategory";
import type { MaterialsFiltersState } from "../../../interfaces/materials/IMaterialsFiltersState";
import type { IMaterialsListColumn } from "../../../interfaces/materials/IMaterialsList";
import type { MaterialsListParams } from "../../../api/materials.api";
import {
  useMaterialsQuery,
  useUpdateMaterialMutation,
} from "../../../queries/materials";
import { useUpdateMaterialCategoryMutation } from "../../../queries/materialCategories";
import {
  canMoveMaterial,
  canMoveMaterialCategory,
  buildMaterialsTree,
  expandableMaterialTreeKeys,
  type MaterialsTreeRow,
} from "../../../utils/materialCategoryTree";
import { getApiErrorMessage } from "../../../utils/getApiErrorMessage";
import { NotificationContext } from "../../../contexts/NotificationContext";
import "../../works/components/WorksTreeTable.less";

interface MaterialsTreeTableProps {
  categories: IMaterialCategory[];
  filters: MaterialsFiltersState;
  columns: ColumnsType<MaterialsTreeRow>;
  categoriesLoading: boolean;
  categoriesError: unknown;
  canEdit: boolean;
}

const PAGE_SIZE = 500;

export const MaterialsTreeTable = ({
  categories,
  filters,
  columns,
  categoriesLoading,
  categoriesError,
  canEdit,
}: MaterialsTreeTableProps) => {
  const notificationApi = React.useContext(NotificationContext);
  const updateMaterial = useUpdateMaterialMutation();
  const updateCategory = useUpdateMaterialCategoryMutation();
  const [dragged, setDragged] = React.useState<MaterialsTreeRow | null>(null);
  const dragRef = React.useRef<MaterialsTreeRow | null>(null);
  const [dropTarget, setDropTarget] = React.useState<string | null>(null);
  const [movingKey, setMovingKey] = React.useState<string | null>(null);
  const moveInProgress = React.useRef(false);
  const search = filters.search.trim();
  const [debouncedSearch, setDebouncedSearch] = React.useState(search);
  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 350);
    return () => window.clearTimeout(timer);
  }, [search]);
  const searchIsDebouncing = search !== debouncedSearch;
  const [searchPage, setSearchPage] = React.useState(1);
  React.useEffect(() => setSearchPage(1), [search, filters.deletedFilter]);
  const searchParams = React.useMemo<MaterialsListParams>(
    () => ({
      offset: (searchPage - 1) * PAGE_SIZE,
      limit: PAGE_SIZE,
      name: debouncedSearch,
      ...(filters.deletedFilter !== "all"
        ? { deleted: filters.deletedFilter === "deleted" }
        : {}),
      sort_by: "name",
      sort_order: "asc",
    }),
    [debouncedSearch, searchPage, filters.deletedFilter],
  );
  const searchQuery = useMaterialsQuery([
    {
      params: searchParams,
      enabled: Boolean(debouncedSearch) && !searchIsDebouncing,
    },
  ]).queries[0];
  const searchMaterials = React.useMemo<IMaterialsListColumn[]>(
    () =>
      (searchQuery.data?.materials ?? []).map((material, index) => ({
        ...material,
        key: material.material_id ?? `material-search-${index}`,
      })),
    [searchQuery.data?.materials],
  );

  const filterKey = JSON.stringify([filters.deletedFilter]);
  const [expansion, setExpansion] = React.useState<{
    filterKey: string;
    keys: React.Key[];
  }>({ filterKey: "", keys: [] });
  const expandedKeys = expansion.filterKey === filterKey ? expansion.keys : [];
  const expandedCategoryIds = React.useMemo(
    () =>
      search
        ? []
        : expandedKeys
            .filter((key): key is string => typeof key === "string")
            .filter((key) => key.startsWith("category-"))
            .map((key) => key.slice("category-".length)),
    [expandedKeys, search],
  );
  const uncategorizedExpanded =
    !search && expandedKeys.includes("uncategorized");

  const [categoryPageState, setCategoryPageState] = React.useState<{
    filterKey: string;
    pages: Record<string, number>;
  }>({ filterKey: "", pages: {} });
  const categoryPages =
    categoryPageState.filterKey === filterKey ? categoryPageState.pages : {};
  const categoryPageParams = React.useMemo(
    () =>
      expandedCategoryIds.flatMap((categoryId) =>
        Array.from(
          { length: categoryPages[categoryId] ?? 1 },
          (_, pageIndex): MaterialsListParams => ({
            offset: pageIndex * PAGE_SIZE,
            limit: PAGE_SIZE,
            category_id: categoryId,
            ...(filters.deletedFilter !== "all"
              ? { deleted: filters.deletedFilter === "deleted" }
              : {}),
            sort_by: "name",
            sort_order: "asc",
          }),
        ),
      ),
    [expandedCategoryIds, categoryPages, filters.deletedFilter],
  );
  const categoryPageQueries = useMaterialsQuery(
    categoryPageParams.map((params) => ({ params })),
  ).queries;

  const [uncategorizedPageState, setUncategorizedPageState] = React.useState<{
    filterKey: string;
    pages: number;
  }>({
    filterKey: "",
    pages: 0,
  });
  const uncategorizedPageCount =
    uncategorizedPageState.filterKey === filterKey
      ? uncategorizedPageState.pages
      : 0;
  const uncategorizedPageParams = React.useMemo(
    () =>
      Array.from(
        { length: uncategorizedPageCount },
        (_, pageIndex): MaterialsListParams => ({
          offset: pageIndex * PAGE_SIZE,
          limit: PAGE_SIZE,
          category_id: "null",
          ...(filters.deletedFilter !== "all"
            ? { deleted: filters.deletedFilter === "deleted" }
            : {}),
          sort_by: "name",
          sort_order: "asc",
        }),
      ),
    [uncategorizedPageCount, filters.deletedFilter],
  );
  const uncategorizedPageQueries = useMaterialsQuery(
    uncategorizedPageParams.map((params) => ({ params })),
  ).queries;

  const categoryResults = React.useMemo(() => {
    const results = new Map<
      string,
      {
        materials: IMaterialsListColumn[];
        total: number;
        isLoading: boolean;
        isError: boolean;
      }
    >();
    let queryIndex = 0;
    expandedCategoryIds.forEach((categoryId) => {
      const pageCount = categoryPages[categoryId] ?? 1;
      const result = {
        materials: [] as IMaterialsListColumn[],
        total: 0,
        isLoading: false,
        isError: false,
      };
      for (let page = 0; page < pageCount; page += 1) {
        const query = categoryPageQueries[queryIndex++];
        result.materials.push(
          ...(query?.data?.materials ?? []).map((material, index) => ({
            ...material,
            key:
              material.material_id ?? `material-${categoryId}-${page}-${index}`,
          })),
        );
        result.total = query?.data?.total ?? result.total;
        result.isLoading ||= Boolean(query?.isPending || query?.isFetching);
        result.isError ||= Boolean(query?.isError);
      }
      results.set(categoryId, result);
    });
    return results;
  }, [categoryPageQueries, expandedCategoryIds, categoryPages]);

  const uncategorizedResult = React.useMemo(() => {
    const materials: IMaterialsListColumn[] = [];
    let total = 0;
    let isLoading = false;
    let isError = false;
    uncategorizedPageQueries.forEach((query, pageIndex) => {
      const pageMaterials = query.data?.materials ?? [];
      total = query.data?.total ?? total;
      isLoading ||= query.isPending || query.isFetching;
      isError ||= query.isError;
      materials.push(
        ...pageMaterials.map((material, index) => ({
          ...material,
          key:
            material.material_id ??
            `material-uncategorized-${pageIndex}-${index}`,
        })),
      );
    });
    return { materials, total, isLoading, isError };
  }, [uncategorizedPageQueries]);

  const tree = React.useMemo(() => {
    if (search) return buildMaterialsTree(categories, searchMaterials, true);

    const loadedMaterials = [
      ...Array.from(categoryResults.values()).flatMap(
        (result) => result.materials,
      ),
      ...uncategorizedResult.materials,
    ];
    const roots = buildMaterialsTree(categories, loadedMaterials, false);
    const addStatusRows = (rows: MaterialsTreeRow[]): MaterialsTreeRow[] =>
      rows.map((row) => {
        if (row.kind === "category") {
          const children = addStatusRows(row.children ?? []);
          const result = categoryResults.get(row.category.material_category_id);
          if (
            !expandedCategoryIds.includes(row.category.material_category_id) ||
            !result
          ) {
            return { ...row, children };
          }
          let statusRow: MaterialsTreeRow | undefined;
          if (result.isError) {
            statusRow = {
              kind: "tree-status",
              key: `material-tree-error-${row.category.material_category_id}`,
              name: "Повторить загрузку",
              scope: "category",
              categoryId: row.category.material_category_id,
              status: "error",
            };
          } else if (result.isLoading) {
            statusRow = {
              kind: "tree-status",
              key: `material-tree-loading-${row.category.material_category_id}`,
              name: "Загрузка материалов…",
              scope: "category",
              categoryId: row.category.material_category_id,
              status: "loading",
            };
          } else if (!result.total && !children.length) {
            statusRow = {
              kind: "tree-status",
              key: `material-tree-empty-${row.category.material_category_id}`,
              name: "В категории пока нет материалов",
              scope: "category",
              categoryId: row.category.material_category_id,
              status: "empty",
            };
          } else if (result.materials.length < result.total) {
            statusRow = {
              kind: "tree-status",
              key: `material-tree-more-${row.category.material_category_id}`,
              name: "Загрузить ещё",
              scope: "category",
              categoryId: row.category.material_category_id,
              status: "more",
            };
          }
          return {
            ...row,
            children: statusRow ? [...children, statusRow] : children,
          };
        }

        if (row.kind === "uncategorized") {
          const loadedChildren = (row.children ?? []).filter(
            (child) => child.key !== "material-tree-uncategorized-placeholder",
          );
          if (!uncategorizedExpanded && !loadedChildren.length) {
            return {
              ...row,
              // Keep an expander visible so opening this group can trigger its first page request.
              children: [
                {
                  kind: "tree-status",
                  key: "material-tree-uncategorized-placeholder",
                  name: "",
                  scope: "uncategorized",
                  status: "loading",
                },
              ],
            };
          }

          if (!uncategorizedExpanded)
            return { ...row, children: loadedChildren };

          let statusRow: MaterialsTreeRow | undefined;
          if (uncategorizedResult.isError) {
            statusRow = {
              kind: "tree-status",
              key: "material-tree-uncategorized-error",
              name: "Повторить загрузку",
              scope: "uncategorized",
              status: "error",
            };
          } else if (uncategorizedResult.isLoading) {
            statusRow = {
              kind: "tree-status",
              key: "material-tree-uncategorized-loading",
              name: "Загрузка материалов…",
              scope: "uncategorized",
              status: "loading",
            };
          } else if (
            !uncategorizedResult.materials.length &&
            uncategorizedPageCount * PAGE_SIZE >= uncategorizedResult.total
          ) {
            statusRow = {
              kind: "tree-status",
              key: "material-tree-uncategorized-empty",
              name: "Материалов без категории нет",
              scope: "uncategorized",
              status: "empty",
            };
          } else if (
            uncategorizedPageCount * PAGE_SIZE <
            uncategorizedResult.total
          ) {
            statusRow = {
              kind: "tree-status",
              key: "material-tree-uncategorized-more",
              name: "Загрузить ещё",
              scope: "uncategorized",
              status: "more",
            };
          }
          const children = loadedChildren;
          return {
            ...row,
            children: statusRow ? [...children, statusRow] : children,
          };
        }

        return row;
      });
    return addStatusRows(roots);
  }, [
    search,
    categories,
    searchMaterials,
    categoryResults,
    expandedCategoryIds,
    uncategorizedResult,
    uncategorizedExpanded,
    uncategorizedPageCount,
  ]);

  const expandedTreeKeys = search
    ? expandableMaterialTreeKeys(tree)
    : expandedKeys;

  const handleExpandedRowsChange = (keys: React.Key[]) => {
    const nextKeys = [...keys];
    const categoryIds = nextKeys
      .filter((key): key is string => typeof key === "string")
      .filter((key) => key.startsWith("category-"))
      .map((key) => key.slice("category-".length));
    setCategoryPageState((previous) => ({
      filterKey,
      pages: {
        ...(previous.filterKey === filterKey ? previous.pages : {}),
        ...Object.fromEntries(
          categoryIds
            .filter(
              (id) =>
                previous.filterKey !== filterKey ||
                previous.pages[id] === undefined,
            )
            .map((id) => [id, 1]),
        ),
      },
    }));
    if (nextKeys.includes("uncategorized")) {
      setUncategorizedPageState((previous) =>
        previous.filterKey === filterKey && previous.pages > 0
          ? previous
          : { filterKey, pages: 1 },
      );
    }
    setExpansion({ filterKey, keys: nextKeys });
  };

  const loadMore = (
    row: Extract<MaterialsTreeRow, { kind: "tree-status" }>,
  ) => {
    if (row.scope === "uncategorized") {
      setUncategorizedPageState((previous) => ({
        filterKey,
        pages: (previous.filterKey === filterKey ? previous.pages : 0) + 1,
      }));
      return;
    }
    if (!row.categoryId) return;
    setCategoryPageState((previous) => ({
      filterKey,
      pages: {
        ...(previous.filterKey === filterKey ? previous.pages : {}),
        [row.categoryId!]:
          (previous.filterKey === filterKey
            ? previous.pages[row.categoryId!] ?? 1
            : 1) + 1,
      },
    }));
  };

  const retry = (row: Extract<MaterialsTreeRow, { kind: "tree-status" }>) => {
    if (row.scope === "uncategorized") {
      uncategorizedPageQueries.forEach((query) => void query.refetch());
      return;
    }
    const categoryIndex = expandedCategoryIds.indexOf(row.categoryId ?? "");
    const start = expandedCategoryIds
      .slice(0, categoryIndex)
      .reduce((total, id) => total + (categoryPages[id] ?? 1), 0);
    const count = categoryPages[row.categoryId ?? ""] ?? 1;
    categoryPageQueries
      .slice(start, start + count)
      .forEach((query) => void query.refetch());
  };

  const treeDataError = search
    ? searchQuery.isError
    : categoryPageQueries.some((query) => query.isError) ||
      uncategorizedPageQueries.some((query) => query.isError);
  const dragEnabled =
    canEdit &&
    !categoriesLoading &&
    !categoriesError &&
    !treeDataError &&
    !movingKey;

  const finishDrag = () => {
    dragRef.current = null;
    setDragged(null);
    setDropTarget(null);
  };

  const acceptsDrop = (parentId: string | null, isUncategorized = false) => {
    const source = dragRef.current;
    if (!dragEnabled || !source || moveInProgress.current) return false;
    if (
      source.kind === "tree-status" ||
      (isUncategorized && source.kind === "category")
    ) {
      return false;
    }
    if (source.kind === "category") {
      return canMoveMaterialCategory(
        categories,
        source.category.material_category_id,
        parentId,
      );
    }
    if (source.kind !== "material") return false;
    if (parentId === null && !isUncategorized) return false;
    return canMoveMaterial(
      categories,
      source.material,
      isUncategorized ? null : parentId,
    );
  };

  const handleDragOver = (
    event: React.DragEvent,
    parentId: string | null,
    isUncategorized = false,
  ) => {
    event.stopPropagation();
    if (acceptsDrop(parentId, isUncategorized)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      setDropTarget(isUncategorized ? "uncategorized" : parentId ?? "root");
    } else {
      event.dataTransfer.dropEffect = "none";
      setDropTarget(null);
    }
  };

  const handleDrop = async (
    event: React.DragEvent,
    parentId: string | null,
    isUncategorized = false,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const allowed = acceptsDrop(parentId, isUncategorized);
    const source = dragRef.current;
    finishDrag();
    if (!allowed || !source) return;

    moveInProgress.current = true;
    setMovingKey(source.key);
    try {
      if (source.kind === "category") {
        await updateCategory.mutateAsync({
          categoryId: source.category.material_category_id,
          payload: { parent_id: parentId },
        });
      } else if (source.kind === "material") {
        await updateMaterial.mutateAsync({
          materialId: source.material.material_id!,
          payload: { category_id: isUncategorized ? null : parentId },
        });
      }

      if (isUncategorized) {
        setExpansion({
          filterKey,
          keys: Array.from(new Set([...expandedKeys, "uncategorized"])),
        });
      } else if (parentId) {
        setExpansion({
          filterKey,
          keys: Array.from(new Set([...expandedKeys, `category-${parentId}`])),
        });
      }
      notificationApi?.success({
        message: "Перемещено",
        placement: "bottomRight",
        duration: 2,
      });
    } catch (error) {
      notificationApi?.error({
        message: "Не удалось переместить",
        description: getApiErrorMessage(error, "Попробуйте ещё раз"),
        placement: "bottomRight",
      });
    } finally {
      moveInProgress.current = false;
      setMovingKey(null);
    }
  };

  const displayColumns: ColumnsType<MaterialsTreeRow> = columns.map(
    (column, index) => ({
      ...column,
      render: (value, row, rowIndex) => {
        if (row.kind === "tree-status") {
          if (index !== 0) return null;
          if (row.status === "loading") return <Spin size="small" />;
          if (row.status === "error")
            return (
              <Button type="link" size="small" onClick={() => retry(row)}>
                Повторить загрузку
              </Button>
            );
          if (row.status === "more")
            return (
              <Button type="link" size="small" onClick={() => loadMore(row)}>
                {row.name}
              </Button>
            );
          return <Typography.Text type="secondary">{row.name}</Typography.Text>;
        }
        if (index === 0 && row.kind === "category") {
          return (
            <span className="works-tree__category">
              {movingKey === row.key ? (
                <LoadingOutlined spin aria-label="Сохранение" />
              ) : (
                <FolderOutlined />
              )}
              {row.category.deleted && <DeleteOutlined />} {row.name}
            </span>
          );
        }
        if (index === 0 && row.kind === "uncategorized") {
          return <span className="works-tree__category">{row.name}</span>;
        }
        if (index === 0 && row.kind === "material" && movingKey === row.key) {
          return (
            <span className="works-tree__saving-cell">
              <>
                <LoadingOutlined spin aria-label="Сохранение" />
                {column.render ? column.render(value, row, rowIndex) : row.name}
              </>
            </span>
          );
        }
        if (column.render) return column.render(value, row, rowIndex);
        return row.kind === "material" ? row.name : null;
      },
    }),
  );

  const queryError = searchQuery.isError ? searchQuery.error : null;

  return (
    <div className="works-tree">
      {categoriesError && (
        <Alert
          type="error"
          showIcon
          message={getApiErrorMessage(
            categoriesError,
            "Не удалось загрузить категории материалов",
          )}
        />
      )}
      {queryError && (
        <Alert
          type="error"
          showIcon
          message={getApiErrorMessage(
            queryError,
            "Не удалось загрузить материалы",
          )}
          action={
            <Button onClick={() => void searchQuery.refetch()}>
              Повторить
            </Button>
          }
        />
      )}
      <Table<MaterialsTreeRow>
        rowKey="key"
        pagination={false}
        dataSource={tree}
        columns={displayColumns}
        loading={
          categoriesLoading ||
          (Boolean(search) &&
            (searchIsDebouncing ||
              searchQuery.isPending ||
              searchQuery.isFetching))
        }
        bordered={false}
        indentSize={20}
        rowClassName={(row) => {
          const isDropTarget =
            (row.kind === "category" &&
              dropTarget === row.category.material_category_id) ||
            (row.kind === "uncategorized" && dropTarget === "uncategorized");
          return [
            row.kind === "category" ? "works-tree__category-row" : "",
            dragged?.key === row.key ? "works-tree__dragging" : "",
            isDropTarget ? "works-tree__drop-target" : "",
          ].join(" ");
        }}
        expandable={{
          expandedRowKeys: expandedTreeKeys,
          onExpandedRowsChange: handleExpandedRowsChange,
          rowExpandable: (row) =>
            row.kind === "category" || row.kind === "uncategorized",
        }}
        onHeaderRow={() => ({
          className: dropTarget === "root" ? "works-tree__drop-target" : "",
          onDragOver: (event) => handleDragOver(event, null),
          onDragLeave: () => setDropTarget(null),
          onDrop: (event) => {
            void handleDrop(event, null);
          },
        })}
        onRow={(row) => ({
          draggable:
            dragEnabled &&
            ((row.kind === "category" && !row.category.deleted) ||
              (row.kind === "material" && Boolean(row.material.material_id))),
          onDragStart: (event) => {
            if (!dragEnabled) {
              event.preventDefault();
              return;
            }
            dragRef.current = row;
            setDragged(row);
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", row.key);
          },
          onDragEnd: finishDrag,
          onDragOver: (event) => {
            if (row.kind === "category") {
              handleDragOver(event, row.category.material_category_id);
            } else if (row.kind === "uncategorized") {
              handleDragOver(event, null, true);
            } else {
              event.dataTransfer.dropEffect = "none";
              setDropTarget(null);
            }
          },
          onDragLeave: (event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node)) {
              setDropTarget(null);
            }
          },
          onDrop: (event) => {
            if (row.kind === "category") {
              void handleDrop(event, row.category.material_category_id);
            } else if (row.kind === "uncategorized") {
              void handleDrop(event, null, true);
            } else {
              event.preventDefault();
              finishDrag();
            }
          },
        })}
      />
      {search && searchQuery.data && searchQuery.data.total > PAGE_SIZE && (
        <Pagination
          className="works-tree__pagination"
          current={searchPage}
          pageSize={PAGE_SIZE}
          total={searchQuery.data.total}
          showSizeChanger={false}
          showTotal={(total, range) => `${range[0]}–${range[1]} из ${total}`}
          onChange={setSearchPage}
        />
      )}
    </div>
  );
};

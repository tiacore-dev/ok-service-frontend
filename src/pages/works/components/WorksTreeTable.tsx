import * as React from "react";
import { Alert, Button, Pagination, Spin, Table } from "antd";
import type { ColumnsType, ColumnType } from "antd/es/table";
import {
  DeleteOutlined,
  FolderOutlined,
  LoadingOutlined,
} from "@ant-design/icons";
import type { IWorkCategoriesList } from "../../../interfaces/workCategories/IWorkCategoriesList";
import type { IWorksListColumn } from "../../../interfaces/works/IWorksList";
import type { WorksFiltersState } from "../../../interfaces/works/IWorksFiltersState";
import {
  buildWorksTree,
  canMoveCategory,
  canMoveWork,
  buildWorkCategoryTree,
  compareNames,
  expandableWorkTreeKeys,
  getDescendantCategoryIds,
  type WorksTreeRow,
} from "../../../utils/workCategoryTree";
import {
  useMoveWorkMutation,
  useMoveWorkCategoryMutation,
} from "../../../queries/workTreeMoves";
import { useWorksQuery } from "../../../queries/works";
import type { WorksListParams } from "../../../api/works.api";
import { NotificationContext } from "../../../contexts/NotificationContext";
import { getApiErrorMessage } from "../../../utils/getApiErrorMessage";
import "./WorksTreeTable.less";

interface WorksTreeTableProps {
  categories: IWorkCategoriesList[];
  filters: WorksFiltersState;
  columns: ColumnsType<IWorksListColumn>;
  categoriesLoading: boolean;
  categoriesError: boolean;
  canEdit: boolean;
}

const PAGE_SIZE = 500;

export const WorksTreeTable = ({
  categories,
  filters,
  columns,
  categoriesLoading,
  categoriesError,
  canEdit,
}: WorksTreeTableProps) => {
  const notificationApi = React.useContext(NotificationContext);
  const updateWork = useMoveWorkMutation();
  const updateCategory = useMoveWorkCategoryMutation();
  const [dragged, setDragged] = React.useState<WorksTreeRow | null>(null);
  const dragRef = React.useRef<WorksTreeRow | null>(null);
  const [dropTarget, setDropTarget] = React.useState<string | null>(null);
  const [movingKey, setMovingKey] = React.useState<string | null>(null);
  const moveInProgress = React.useRef(false);
  const filterKey = JSON.stringify([filters.categoryId, filters.deletedFilter]);
  const search = filters.search.trim();
  const [debouncedSearch, setDebouncedSearch] = React.useState(search);
  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 350);
    return () => window.clearTimeout(timer);
  }, [search]);
  const searchIsDebouncing = search !== debouncedSearch;
  const [searchPage, setSearchPage] = React.useState(1);
  React.useEffect(() => setSearchPage(1), [search, filters.deletedFilter]);
  const searchParams = React.useMemo<WorksListParams>(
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
  const searchQuery = useWorksQuery([
    {
      params: searchParams,
      enabled: Boolean(debouncedSearch) && !searchIsDebouncing,
    },
  ]).queries[0];
  const searchWorks = React.useMemo<IWorksListColumn[]>(
    () =>
      (searchQuery.data?.works ?? []).map((work, index) => ({
        ...work,
        key: work.work_id ?? `work-search-${index}`,
      })),
    [searchQuery.data?.works],
  );
  const [expansion, setExpansion] = React.useState<{
    filterKey: string;
    keys: React.Key[];
  }>({ filterKey: "", keys: [] });
  const expandedKeys =
    expansion.filterKey === filterKey
      ? expansion.keys
      : !search && filters.categoryId
        ? [`category-${filters.categoryId}`]
        : [];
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
          (_, pageIndex): WorksListParams => ({
            offset: pageIndex * PAGE_SIZE,
            limit: PAGE_SIZE,
            category: categoryId,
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
  const categoryPageQueries = useWorksQuery(
    categoryPageParams.map((params) => ({ params })),
  ).queries;
  const [uncategorizedPageState, setUncategorizedPageState] = React.useState<{
    filterKey: string;
    pages: number;
  }>({ filterKey: "", pages: 0 });
  const uncategorizedPageCount =
    uncategorizedPageState.filterKey === filterKey
      ? uncategorizedPageState.pages
      : 0;
  const uncategorizedPageParams = React.useMemo(
    () =>
      Array.from(
        { length: uncategorizedPageCount },
        (_, pageIndex): WorksListParams => ({
          offset: pageIndex * PAGE_SIZE,
          limit: PAGE_SIZE,
          category: "null",
          ...(filters.deletedFilter !== "all"
            ? { deleted: filters.deletedFilter === "deleted" }
            : {}),
          sort_by: "name",
          sort_order: "asc",
        }),
      ),
    [uncategorizedPageCount, filters.deletedFilter],
  );
  const uncategorizedPageQueries = useWorksQuery(
    uncategorizedPageParams.map((params) => ({ params })),
  ).queries;
  const uncategorizedResult = React.useMemo(() => {
    const works: IWorksListColumn[] = [];
    let total = 0;
    let isLoading = false;
    let isError = false;
    uncategorizedPageQueries.forEach((query, pageIndex) => {
      total = query.data?.total ?? total;
      isLoading ||= query.isPending || query.isFetching;
      isError ||= query.isError;
      works.push(
        ...(query.data?.works ?? []).map((work, index) => ({
          ...work,
          key: work.work_id ?? `work-uncategorized-${pageIndex}-${index}`,
        })),
      );
    });
    return { works, total, isLoading, isError };
  }, [uncategorizedPageQueries]);
  const categoryPageResults = React.useMemo(() => {
    const result = new Map<
      string,
      {
        works: IWorksListColumn[];
        total: number;
        isLoading: boolean;
        isError: boolean;
      }
    >();
    let queryIndex = 0;
    expandedCategoryIds.forEach((categoryId) => {
      const pageCount = categoryPages[categoryId] ?? 1;
      const categoryResult = {
        works: [] as IWorksListColumn[],
        total: 0,
        isLoading: false,
        isError: false,
      };
      for (let page = 0; page < pageCount; page += 1) {
        const query = categoryPageQueries[queryIndex++];
        categoryResult.works.push(
          ...(query?.data?.works ?? []).map((work, index) => ({
            ...work,
            key: work.work_id ?? `work-${categoryId}-${page}-${index}`,
          })),
        );
        categoryResult.total = query?.data?.total ?? categoryResult.total;
        categoryResult.isLoading ||= Boolean(
          query?.isPending || query?.isFetching,
        );
        categoryResult.isError ||= Boolean(query?.isError);
      }
      result.set(categoryId, categoryResult);
    });
    return result;
  }, [categoryPageQueries, expandedCategoryIds, categoryPages]);

  const tree = React.useMemo(() => {
    if (search) {
      return buildWorksTree(categories, searchWorks, {
        ...filters,
        categoryId: undefined,
      });
    }
    const categoryScope = filters.categoryId
      ? getDescendantCategoryIds(categories, filters.categoryId)
      : null;
    const convert = (
      nodes: ReturnType<typeof buildWorkCategoryTree>,
    ): WorksTreeRow[] =>
      nodes.flatMap((category) => {
        const nested = convert(category.children ?? []);
        if (categoryScope && !categoryScope.has(category.key)) return nested;
        const pageResult = categoryPageResults.get(category.key);
        const workRows: WorksTreeRow[] = (pageResult?.works ?? [])
          .sort(compareNames)
          .map((work) => ({
            kind: "work",
            key: `work-${work.key}`,
            name: work.name,
            work,
          }));
        const categoryIsExpanded = expandedCategoryIds.includes(category.key);
        const statusRows: WorksTreeRow[] = [];
        if (categoryIsExpanded && pageResult) {
          if (pageResult.isError) {
            statusRows.push({
              kind: "tree-status",
              key: `tree-error-${category.key}`,
              categoryId: category.key,
              scope: "category",
              name: "Не удалось загрузить работы",
              status: "error",
            });
          } else if (pageResult.isLoading) {
            statusRows.push({
              kind: "tree-status",
              key: `tree-loading-${category.key}`,
              categoryId: category.key,
              scope: "category",
              name: "Загрузка работ…",
              status: "loading",
            });
          } else if (!pageResult.total && !nested.length) {
            statusRows.push({
              kind: "tree-status",
              key: `tree-empty-${category.key}`,
              categoryId: category.key,
              scope: "category",
              name: "В категории пока нет работ",
              status: "empty",
            });
          } else if (pageResult.works.length < pageResult.total) {
            statusRows.push({
              kind: "tree-status",
              key: `tree-more-${category.key}`,
              categoryId: category.key,
              scope: "category",
              name: "Загрузить ещё",
              status: "more",
            });
          }
        }
        return [
          {
            kind: "category" as const,
            key: `category-${category.key}`,
            name: category.name,
            category,
            children: [...nested, ...workRows, ...statusRows],
          },
        ];
      });
    const categoryRows = convert(buildWorkCategoryTree(categories));
    if (filters.categoryId) return categoryRows;

    let uncategorizedStatus: WorksTreeRow | undefined;
    if (uncategorizedResult.isError) {
      uncategorizedStatus = {
        kind: "tree-status",
        key: "tree-uncategorized-error",
        scope: "uncategorized",
        name: "Не удалось загрузить работы",
        status: "error",
      };
    } else if (uncategorizedResult.isLoading) {
      uncategorizedStatus = {
        kind: "tree-status",
        key: "tree-uncategorized-loading",
        scope: "uncategorized",
        name: "Загрузка работ…",
        status: "loading",
      };
    } else if (!uncategorizedResult.total) {
      uncategorizedStatus = {
        kind: "tree-status",
        key: "tree-uncategorized-empty",
        scope: "uncategorized",
        name: "Работ без категории нет",
        status: "empty",
      };
    } else if (uncategorizedResult.works.length < uncategorizedResult.total) {
      uncategorizedStatus = {
        kind: "tree-status",
        key: "tree-uncategorized-more",
        scope: "uncategorized",
        name: "Загрузить ещё",
        status: "more",
      };
    }
    const uncategorizedChildren: WorksTreeRow[] = uncategorizedResult.works.map(
      (work) => ({
        kind: "work",
        key: `work-${work.key}`,
        name: work.name,
        work,
      }),
    );
    if (uncategorizedExpanded && uncategorizedStatus) {
      uncategorizedChildren.push(uncategorizedStatus);
    } else if (!uncategorizedChildren.length) {
      // Ant Design only renders a tree expander when a row has a child node.
      // This hidden-until-expanded placeholder lets the first click start the lazy query.
      uncategorizedChildren.push({
        kind: "tree-status",
        key: "tree-uncategorized-placeholder",
        scope: "uncategorized",
        name: "",
        status: "loading",
      });
    }
    return [
      ...categoryRows,
      {
        kind: "uncategorized" as const,
        key: "uncategorized",
        name: "Без категории",
        children: uncategorizedChildren,
      },
    ];
  }, [
    search,
    searchWorks,
    categories,
    filters,
    categoryPageResults,
    expandedCategoryIds,
    uncategorizedResult,
    uncategorizedExpanded,
  ]);
  const searchTreeExpandedKeys = search
    ? expandableWorkTreeKeys(tree)
    : expandedKeys;
  const enabled = canEdit && !categoriesLoading && !movingKey;

  const handleExpandedRowsChange = (keys: React.Key[]) => {
    const nextKeys = [...keys];
    const nextCategoryIds = nextKeys
      .filter((key): key is string => typeof key === "string")
      .filter((key) => key.startsWith("category-"))
      .map((key) => key.slice("category-".length));
    if (categoryPageState.filterKey !== filterKey) {
      setCategoryPageState({
        filterKey,
        pages: Object.fromEntries(nextCategoryIds.map((id) => [id, 1])),
      });
    } else {
      setCategoryPageState((previous) => ({
        filterKey,
        pages: {
          ...previous.pages,
          ...Object.fromEntries(
            nextCategoryIds
              .filter((id) => previous.pages[id] === undefined)
              .map((id) => [id, 1]),
          ),
        },
      }));
    }
    if (nextKeys.includes("uncategorized")) {
      setUncategorizedPageState((previous) =>
        previous.filterKey === filterKey && previous.pages > 0
          ? previous
          : { filterKey, pages: 1 },
      );
    }
    setExpansion({ filterKey, keys: nextKeys });
  };

  const loadMoreCategory = (categoryId: string) => {
    setCategoryPageState((previous) => ({
      filterKey,
      pages: {
        ...(previous.filterKey === filterKey ? previous.pages : {}),
        [categoryId]:
          (previous.filterKey === filterKey
            ? previous.pages[categoryId] ?? 1
            : 1) + 1,
      },
    }));
  };

  const loadMoreUncategorized = () => {
    setUncategorizedPageState((previous) => ({
      filterKey,
      pages: (previous.filterKey === filterKey ? previous.pages : 0) + 1,
    }));
  };

  const retryTreeRow = (
    row: Extract<WorksTreeRow, { kind: "tree-status" }>,
  ) => {
    if (row.scope === "uncategorized") {
      uncategorizedPageQueries.forEach((query) => void query.refetch());
      return;
    }
    if (!row.categoryId) return;
    const categoryId = row.categoryId;
    const pageCount = categoryPages[categoryId] ?? 1;
    categoryPageQueries
      .slice(
        expandedCategoryIds
          .slice(0, expandedCategoryIds.indexOf(categoryId))
          .reduce((total, id) => total + (categoryPages[id] ?? 1), 0),
        expandedCategoryIds
          .slice(0, expandedCategoryIds.indexOf(categoryId))
          .reduce((total, id) => total + (categoryPages[id] ?? 1), 0) +
          pageCount,
      )
      .forEach((query) => void query.refetch());
  };

  const finishDrag = () => {
    dragRef.current = null;
    setDragged(null);
    setDropTarget(null);
  };

  const acceptsDrop = (parentId: string | null) => {
    const source = dragRef.current;
    if (!enabled || !source || moveInProgress.current) return false;
    if (source.kind === "tree-status") return false;
    if (source.kind === "category") {
      return canMoveCategory(
        categories,
        source.category.work_category_id,
        parentId,
      );
    }
    if (source.kind !== "work") return false;
    return canMoveWork(categories, source.work, parentId);
  };

  const handleDragOver = (event: React.DragEvent, parentId: string | null) => {
    event.stopPropagation();
    if (acceptsDrop(parentId)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      setDropTarget(parentId ?? "root");
    } else {
      event.dataTransfer.dropEffect = "none";
      setDropTarget(null);
    }
  };

  const handleDrop = async (
    event: React.DragEvent,
    parentId: string | null,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const allowed = acceptsDrop(parentId);
    const source = dragRef.current;
    finishDrag();
    if (!allowed || !source) return;
    moveInProgress.current = true;
    setMovingKey(source.key);
    try {
      if (source.kind === "category") {
        await updateCategory.mutateAsync({
          categoryId: source.category.work_category_id,
          parentId,
        });
      } else if (source.kind === "work" && parentId) {
        await updateWork.mutateAsync({
          workId: source.work.work_id,
          category: categories.find(
            (category) => category.work_category_id === parentId,
          )!,
        });
      }
      // Reveal the destination after a successful move, preserving other expanded branches.
      if (parentId) {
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

  const treeColumns: ColumnsType<WorksTreeRow> = columns.map((base, index) => {
    const column = base as ColumnType<IWorksListColumn>;
    return {
      key: column.key,
      width: column.width,
      align: column.align,
      title:
        index === 0
          ? "Наименование"
          : typeof column.title === "function"
            ? undefined
            : column.title,
      render: (_: unknown, row: WorksTreeRow, rowIndex: number) => {
        if (row.kind === "tree-status") {
          if (index !== 0) return null;
          if (row.status === "loading") return <Spin size="small" />;
          if (row.status === "error")
            return (
              <Button
                type="link"
                size="small"
                onClick={() => retryTreeRow(row)}
              >
                Повторить загрузку
              </Button>
            );
          if (row.status === "more")
            return (
              <Button
                type="link"
                size="small"
                onClick={() =>
                  row.scope === "uncategorized"
                    ? loadMoreUncategorized()
                    : row.categoryId && loadMoreCategory(row.categoryId)
                }
              >
                {row.name}
              </Button>
            );
          return <span>{row.name}</span>;
        }
        if (row.kind === "category") {
          return index === 0 ? (
            <span className="works-tree__category">
              {movingKey === row.key ? (
                <LoadingOutlined spin aria-label="Сохранение" />
              ) : (
                <FolderOutlined />
              )}
              {row.category.deleted && <DeleteOutlined />} {row.name}
            </span>
          ) : null;
        }
        if (row.kind === "uncategorized") {
          return index === 0 ? (
            <span className="works-tree__category">
              <FolderOutlined /> {row.name}
            </span>
          ) : null;
        }
        const content = column.render
          ? (column.render(undefined, row.work, rowIndex) as React.ReactNode)
          : row.name;
        return index === 0 && movingKey === row.key ? (
          <span className="works-tree__saving-cell">
            <LoadingOutlined spin aria-label="Сохранение" />
            {content}
          </span>
        ) : (
          content
        );
      },
    };
  });

  return (
    <div className="works-tree">
      {categoriesError && (
        <Alert
          type="error"
          showIcon
          message="Не удалось загрузить категории работ"
        />
      )}
      {search && filters.categoryId && (
        <Alert
          type="info"
          showIcon
          message="Поиск в дереве показывает совпадения по всему каталогу и не ограничивается выбранной веткой."
        />
      )}
      {search && searchQuery.isError && (
        <Alert
          type="error"
          showIcon
          message="Не удалось найти работы"
          action={
            <Button onClick={() => void searchQuery.refetch()}>
              Повторить
            </Button>
          }
        />
      )}
      {!categories.length && !categoriesLoading && (
        <Alert
          type="info"
          showIcon
          message="Создайте категории работ, чтобы организовать дерево"
        />
      )}
      <Table<WorksTreeRow>
        pagination={false}
        columns={treeColumns}
        dataSource={tree}
        loading={
          categoriesLoading ||
          (Boolean(search) &&
            (searchIsDebouncing ||
              searchQuery.isPending ||
              searchQuery.isFetching))
        }
        expandable={{
          expandedRowKeys: search ? searchTreeExpandedKeys : expandedKeys,
          onExpandedRowsChange: handleExpandedRowsChange,
          rowExpandable: (row) =>
            row.kind === "category" || row.kind === "uncategorized",
          indentSize: 20,
        }}
        rowClassName={(row) =>
          [
            row.kind === "category" ? "works-tree__category-row" : "",
            dragged?.key === row.key ? "works-tree__dragging" : "",
            row.kind === "category" &&
            dropTarget === row.category.work_category_id
              ? "works-tree__drop-target"
              : "",
          ].join(" ")
        }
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
            enabled &&
            (row.kind === "work"
              ? Boolean(row.work.work_id)
              : row.kind === "category" && !row.category.deleted),
          onDragStart: (event) => {
            if (!enabled) {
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
            if (row.kind === "tree-status" || row.kind === "uncategorized")
              return;
            if (row.kind === "category")
              handleDragOver(event, row.category.work_category_id);
            else {
              event.dataTransfer.dropEffect = "none";
              setDropTarget(null);
            }
          },
          onDragLeave: (event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node))
              setDropTarget(null);
          },
          onDrop: (event) => {
            if (row.kind === "tree-status" || row.kind === "uncategorized")
              return;
            if (row.kind === "category")
              void handleDrop(event, row.category.work_category_id);
            else {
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

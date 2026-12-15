import * as React from "react";
import { Button, Spin, TreeSelect } from "antd";
import type { TreeSelectProps } from "antd";
import {
  buildWorkCategoryTree,
  buildWorksTree,
  compareNames,
} from "../../utils/workCategoryTree";
import type { WorksTreeRow } from "../../utils/workCategoryTree";
import type { IWorkCategoriesList } from "../../interfaces/workCategories/IWorkCategoriesList";
import type { IWorksListColumn } from "../../interfaces/works/IWorksList";
import type { ICatalogReference } from "../../interfaces/catalog/ICatalogReference";
import { useWorkCategoriesQuery } from "../../queries/workCategories";
import { useWorksQuery } from "../../queries/works";
import type { WorksListParams } from "../../api/works.api";
import "./WorkTreeSelect.less";

const PAGE_SIZE = 500;

interface LazyWorkTreeNode {
  key: string;
  value: string;
  title: React.ReactNode;
  selectable: boolean;
  isLeaf?: boolean;
  children?: LazyWorkTreeNode[];
}

interface LazyWorkTreeSelectProps
  extends Pick<
    TreeSelectProps<string>,
    | "id"
    | "onBlur"
    | "onFocus"
    | "disabled"
    | "className"
    | "style"
    | "placeholder"
    | "allowClear"
    | "status"
  > {
  value?: string;
  onChange?: (value?: string) => void;
  selectedWork?: ICatalogReference | null;
  active?: boolean;
}

const buildCategoryNodes = (
  categories: IWorkCategoriesList[],
  workResults: Map<
    string,
    {
      works: IWorksListColumn[];
      total: number;
      loading: boolean;
      error: boolean;
    }
  >,
  selectedWork?: ICatalogReference | null,
  loadMore?: (categoryId: string) => void,
  retry?: (categoryId: string) => void,
): LazyWorkTreeNode[] => {
  const selectedCategoryId = selectedWork?.category_path.at(-1)?.id;
  const convert = (
    categoryNodes: ReturnType<typeof buildWorkCategoryTree>,
  ): LazyWorkTreeNode[] =>
    categoryNodes.map((category) => {
      const categoryId = category.work_category_id!;
      const result = workResults.get(categoryId);
      const nestedCategories = convert(category.children ?? []);
      const works = [...(result?.works ?? [])]
        .sort(compareNames)
        .map<LazyWorkTreeNode>((work) => ({
          key: `work-${work.work_id}`,
          value: work.work_id!,
          title: work.name,
          selectable: true,
          isLeaf: true,
        }));

      if (
        selectedWork &&
        selectedWork.id &&
        selectedWork.name &&
        selectedCategoryId === categoryId &&
        !works.some((work) => work.value === selectedWork.id)
      ) {
        works.push({
          key: `work-${selectedWork.id}`,
          value: selectedWork.id,
          title: selectedWork.name,
          selectable: true,
          isLeaf: true,
        });
      }

      const statusNode: LazyWorkTreeNode[] = result?.error
        ? [
            {
              key: `retry-${categoryId}`,
              value: `retry-${categoryId}`,
              title: (
                <Button
                  type="link"
                  size="small"
                  className="work-tree-select__lazy-action"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={(event) => {
                    event.stopPropagation();
                    retry?.(categoryId);
                  }}
                >
                  Повторить загрузку
                </Button>
              ),
              selectable: false,
              isLeaf: true,
            },
          ]
        : result?.loading
          ? [
              {
                key: `loading-${categoryId}`,
                value: `loading-${categoryId}`,
                title: "Загрузка работ…",
                selectable: false,
                isLeaf: true,
              },
            ]
          : result && result.works.length === 0 && !nestedCategories.length
            ? [
                {
                  key: `empty-${categoryId}`,
                  value: `empty-${categoryId}`,
                  title: "В категории пока нет работ",
                  selectable: false,
                  isLeaf: true,
                },
              ]
            : result && result.works.length < result.total
              ? [
                  {
                    key: `more-${categoryId}`,
                    value: `more-${categoryId}`,
                    title: (
                      <Button
                        type="link"
                        size="small"
                        className="work-tree-select__lazy-action"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={(event) => {
                          event.stopPropagation();
                          loadMore?.(categoryId);
                        }}
                      >
                        Загрузить ещё работы
                      </Button>
                    ),
                    selectable: false,
                    isLeaf: true,
                  },
                ]
              : [];

      return {
        key: `category-${categoryId}`,
        value: `category-${categoryId}`,
        title: category.name,
        selectable: false,
        isLeaf: false,
        children: [...nestedCategories, ...works, ...statusNode],
      };
    });

  const tree = convert(
    buildWorkCategoryTree(categories.filter((item) => !item.deleted)),
  );
  const hasSelectedWork = (nodes: LazyWorkTreeNode[]): boolean =>
    nodes.some(
      (node) =>
        node.value === selectedWork?.id || hasSelectedWork(node.children ?? []),
    );
  if (selectedWork?.id && selectedWork.name && !hasSelectedWork(tree)) {
    tree.push({
      key: `work-${selectedWork.id}`,
      value: selectedWork.id,
      title: selectedWork.name,
      selectable: true,
      isLeaf: true,
    });
  }
  return tree;
};

const buildSearchNodes = (
  rows: IWorksListColumn[],
  categories: IWorkCategoriesList[],
): LazyWorkTreeNode[] => {
  const convert = (items: WorksTreeRow[]): LazyWorkTreeNode[] =>
    items.map((item) =>
      item.kind === "work"
        ? {
            key: `work-${item.work.work_id}`,
            value: item.work.work_id!,
            title: item.name,
            selectable: true,
            isLeaf: true,
          }
        : {
            key: item.key,
            value: item.key,
            title: item.name,
            selectable: false,
            isLeaf: false,
            children: convert(item.children ?? []),
          },
    );

  return convert(
    buildWorksTree(categories, rows, {
      search: "",
      deletedFilter: "active",
      sortField: "name",
      sortOrder: "ascend",
    }),
  );
};

const findWorkNode = (
  nodes: LazyWorkTreeNode[],
  value: string,
): LazyWorkTreeNode | undefined => {
  for (const node of nodes) {
    if (node.value === value && node.selectable) return node;
    const child = findWorkNode(node.children ?? [], value);
    if (child) return child;
  }
  return undefined;
};

export const LazyWorkTreeSelect = React.forwardRef<
  React.ElementRef<typeof TreeSelect>,
  LazyWorkTreeSelectProps
>(
  (
    {
      value,
      onChange,
      selectedWork,
      allowClear = false,
      active = true,
      placeholder = "Выберите работу",
      ...props
    },
    ref,
  ) => {
    const [isOpen, setIsOpen] = React.useState(false);
    const [cachedSelectedWork, setCachedSelectedWork] =
      React.useState<ICatalogReference | null>(selectedWork ?? null);
    const [expandedKeys, setExpandedKeys] = React.useState<React.Key[]>([]);
    const [categoryPages, setCategoryPages] = React.useState<
      Record<string, number>
    >({});
    const [search, setSearch] = React.useState("");
    const [debouncedSearch, setDebouncedSearch] = React.useState("");
    const [searchPages, setSearchPages] = React.useState(1);
    const categoriesQuery = useWorkCategoriesQuery({
      enabled: active && isOpen,
    });

    React.useEffect(() => {
      if (selectedWork?.id === value) {
        setCachedSelectedWork(selectedWork);
      } else if (!value) {
        setCachedSelectedWork(null);
      }
    }, [selectedWork, value]);

    React.useEffect(() => {
      const timer = window.setTimeout(
        () => setDebouncedSearch(search.trim()),
        350,
      );
      return () => window.clearTimeout(timer);
    }, [search]);

    React.useEffect(() => {
      setSearchPages(1);
    }, [debouncedSearch]);

    const isSearching = active && isOpen && debouncedSearch.length > 0;
    const isSearchDebouncing = search.trim() !== debouncedSearch;
    const searchParams = React.useMemo<WorksListParams[]>(
      () =>
        isSearching
          ? Array.from({ length: searchPages }, (_, pageIndex) => ({
              offset: pageIndex * PAGE_SIZE,
              limit: PAGE_SIZE,
              name: debouncedSearch,
              deleted: false,
              sort_by: "name",
              sort_order: "asc" as const,
            }))
          : [],
      [isSearching, searchPages, debouncedSearch],
    );
    const searchPageQueries = useWorksQuery(
      searchParams.map((params) => ({ params })),
    ).queries;

    const expandedCategoryIds = React.useMemo(
      () =>
        active && isOpen && !isSearching
          ? expandedKeys
              .filter((key): key is string => typeof key === "string")
              .filter((key) => key.startsWith("category-"))
              .map((key) => key.slice("category-".length))
          : [],
      [active, isOpen, isSearching, expandedKeys],
    );
    const categoryPageParams = React.useMemo(
      () =>
        expandedCategoryIds.flatMap((categoryId) =>
          Array.from(
            { length: categoryPages[categoryId] ?? 1 },
            (_, pageIndex): WorksListParams => ({
              offset: pageIndex * PAGE_SIZE,
              limit: PAGE_SIZE,
              category: categoryId,
              deleted: false,
              sort_by: "name",
              sort_order: "asc",
            }),
          ),
        ),
      [expandedCategoryIds, categoryPages],
    );
    const categoryPageQueries = useWorksQuery(
      categoryPageParams.map((params) => ({ params })),
    ).queries;

    const categoryResults = React.useMemo(() => {
      const results = new Map<
        string,
        {
          works: IWorksListColumn[];
          total: number;
          loading: boolean;
          error: boolean;
        }
      >();
      let queryIndex = 0;
      expandedCategoryIds.forEach((categoryId) => {
        const pageCount = categoryPages[categoryId] ?? 1;
        const categoryResult = {
          works: [] as IWorksListColumn[],
          total: 0,
          loading: false,
          error: false,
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
          categoryResult.loading ||= Boolean(
            query?.isPending || query?.isFetching,
          );
          categoryResult.error ||= Boolean(query?.isError);
        }
        results.set(categoryId, categoryResult);
      });
      return results;
    }, [categoryPageQueries, expandedCategoryIds, categoryPages]);

    const searchRows = React.useMemo(() => {
      const unique = new Map<string, IWorksListColumn>();
      searchPageQueries.forEach((query) =>
        query.data?.works.forEach((work, index) => {
          if (work.work_id) {
            unique.set(work.work_id, {
              ...work,
              key: work.work_id ?? `search-${index}`,
            });
          }
        }),
      );
      return Array.from(unique.values());
    }, [searchPageQueries]);
    const searchTotal = searchPageQueries.at(-1)?.data?.total ?? 0;
    const searchLoading =
      isSearchDebouncing ||
      searchPageQueries.some((query) => query.isPending || query.isFetching);
    const searchError = searchPageQueries.some((query) => query.isError);
    const categories = categoriesQuery.data ?? [];
    const selectedWorkForTree =
      selectedWork?.id === value
        ? selectedWork
        : cachedSelectedWork?.id === value
          ? cachedSelectedWork
          : null;

    const loadNextCategoryPage = React.useCallback((categoryId: string) => {
      setCategoryPages((current) => ({
        ...current,
        [categoryId]: (current[categoryId] ?? 1) + 1,
      }));
    }, []);
    const retryCategory = React.useCallback(
      (categoryId: string) => {
        const pageCount = categoryPages[categoryId] ?? 1;
        const queryIndex = expandedCategoryIds
          .slice(0, expandedCategoryIds.indexOf(categoryId))
          .reduce((count, id) => count + (categoryPages[id] ?? 1), 0);
        categoryPageQueries
          .slice(queryIndex, queryIndex + pageCount)
          .forEach((query) => void query.refetch());
      },
      [categoryPages, expandedCategoryIds, categoryPageQueries],
    );

    const treeData = React.useMemo(() => {
      if (isSearching) return buildSearchNodes(searchRows, categories);
      if (search.trim()) return [];
      return buildCategoryNodes(
        categories,
        categoryResults,
        selectedWorkForTree,
        loadNextCategoryPage,
        retryCategory,
      );
    }, [
      isSearching,
      searchRows,
      categories,
      search,
      categoryResults,
      selectedWorkForTree,
      loadNextCategoryPage,
      retryCategory,
    ]);

    const treeExpandedKeys = React.useMemo(() => {
      if (!isSearching) return expandedKeys;
      const collect = (nodes: LazyWorkTreeNode[]): React.Key[] =>
        nodes.flatMap((node) =>
          node.children?.length ? [node.key, ...collect(node.children)] : [],
        );
      return collect(treeData);
    }, [isSearching, expandedKeys, treeData]);

    const handleTreeExpand = (keys: React.Key[]) => {
      setExpandedKeys(keys);
      if (isSearching) return;
      const categoryIds = keys
        .filter((key): key is string => typeof key === "string")
        .filter((key) => key.startsWith("category-"))
        .map((key) => key.slice("category-".length));
      setCategoryPages((current) => ({
        ...current,
        ...Object.fromEntries(
          categoryIds
            .filter((categoryId) => current[categoryId] === undefined)
            .map((categoryId) => [categoryId, 1]),
        ),
      }));
    };

    const handleSearchScroll: NonNullable<
      TreeSelectProps<string>["onPopupScroll"]
    > = (event) => {
      if (!isSearching || searchLoading || searchError) return;
      const target = event.target as HTMLElement;
      if (target.scrollHeight - target.scrollTop - target.clientHeight < 48) {
        if (searchRows.length < searchTotal) {
          setSearchPages((count) => count + 1);
        }
      }
    };
    const retrySearch = () => {
      searchPageQueries.forEach((query) => void query.refetch());
    };
    const handleChange = (nextValue?: string) => {
      if (!nextValue) {
        setCachedSelectedWork(null);
        onChange?.(undefined);
        return;
      }

      const selectedNode = findWorkNode(treeData, nextValue);
      if (typeof selectedNode?.title === "string") {
        setCachedSelectedWork({
          id: nextValue,
          name: selectedNode.title,
          measurement_unit: null,
          category_path: [],
        });
      }
      onChange?.(nextValue);
    };
    const categoryRetryButton = categoriesQuery.isError ? (
      <div className="work-tree-select__state" role="alert">
        Не удалось загрузить категории.
        <Button
          type="link"
          size="small"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => void categoriesQuery.refetch()}
        >
          Повторить
        </Button>
      </div>
    ) : null;

    return (
      <TreeSelect<string>
        {...props}
        ref={ref}
        value={value}
        placeholder={placeholder}
        allowClear={allowClear}
        showSearch
        treeExpandAction="click"
        treeNodeFilterProp="title"
        filterTreeNode={false}
        treeNodeLabelProp="title"
        treeData={treeData}
        treeExpandedKeys={treeExpandedKeys}
        loading={categoriesQuery.isFetching || searchLoading}
        aria-busy={categoriesQuery.isFetching || searchLoading}
        popupClassName="work-tree-select__popup"
        notFoundContent={
          searchError ? (
            "Не удалось загрузить работы"
          ) : searchLoading || categoriesQuery.isFetching ? (
            <Spin size="small" />
          ) : (
            "Работы не найдены"
          )
        }
        dropdownRender={(menu) => (
          <>
            {categoryRetryButton}
            {menu}
            {isSearching && searchRows.length < searchTotal && (
              <div className="work-tree-select__lazy-footer">
                {searchError ? (
                  <Button type="link" size="small" onClick={retrySearch}>
                    Повторить загрузку
                  </Button>
                ) : searchLoading ? (
                  <Spin size="small" />
                ) : (
                  <Button
                    type="link"
                    size="small"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => setSearchPages((count) => count + 1)}
                  >
                    Загрузить ещё результаты
                  </Button>
                )}
              </div>
            )}
          </>
        )}
        onDropdownVisibleChange={(open) => {
          setIsOpen(open);
          if (!open) {
            setSearch("");
            setDebouncedSearch("");
          }
        }}
        onSearch={setSearch}
        onPopupScroll={handleSearchScroll}
        onTreeExpand={handleTreeExpand}
        onChange={(nextValue) => handleChange(nextValue ?? undefined)}
      />
    );
  },
);

LazyWorkTreeSelect.displayName = "LazyWorkTreeSelect";

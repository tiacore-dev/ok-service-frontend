import React, { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Button, Select, Spin } from "antd";
import type { SelectProps } from "antd";
import { useInfiniteQuery } from "@tanstack/react-query";
import "./AsyncSelect.less";

export interface AsyncSelectOption {
  value: string;
  label: ReactNode;
  title?: string;
  disabled?: boolean;
}

export interface AsyncSelectPage<TItem> {
  items: TItem[];
  total?: number;
}

export interface AsyncSelectPageParams {
  search: string;
  offset: number;
  limit: number;
}

export interface AsyncSelectProps<TItem>
  extends Omit<
    SelectProps<string | string[], AsyncSelectOption>,
    | "options"
    | "value"
    | "defaultValue"
    | "onChange"
    | "showSearch"
    | "filterOption"
    | "onSearch"
    | "onPopupScroll"
    | "searchValue"
    | "dropdownRender"
    | "onOpenChange"
  > {
  value?: string | string[];
  onChange?: (value?: string | string[]) => void;
  queryKey: readonly unknown[];
  fetchPage: (params: AsyncSelectPageParams) => Promise<AsyncSelectPage<TItem>>;
  getOption: (item: TItem) => AsyncSelectOption;
  selectedOptions?: AsyncSelectOption | AsyncSelectOption[];
  debounceMs?: number;
  pageSize?: number;
  active?: boolean;
  noResultsText?: string;
}

const toOptions = (
  options?: AsyncSelectOption | AsyncSelectOption[],
): AsyncSelectOption[] => {
  if (!options) return [];
  return Array.isArray(options) ? options : [options];
};

export const AsyncSelect = <TItem,>({
  value,
  onChange,
  queryKey,
  fetchPage,
  getOption,
  selectedOptions,
  debounceMs = 400,
  pageSize = 50,
  active = true,
  noResultsText = "Ничего не найдено",
  placeholder = "Выберите значение",
  allowClear = false,
  ...selectProps
}: AsyncSelectProps<TItem>) => {
  const [inputValue, setInputValue] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [selectedOptionCache, setSelectedOptionCache] = useState<
    AsyncSelectOption[]
  >([]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedSearch(inputValue.trim()),
      debounceMs,
    );
    return () => window.clearTimeout(timer);
  }, [inputValue, debounceMs]);

  const normalizedInput = inputValue.trim();
  const isDebouncing = normalizedInput !== debouncedSearch;
  const searchEnabled = active && isOpen && !isDebouncing;

  const query = useInfiniteQuery({
    queryKey: ["async-select", ...queryKey, debouncedSearch, pageSize],
    enabled: searchEnabled,
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      fetchPage({
        search: debouncedSearch,
        offset: pageParam,
        limit: pageSize,
      }),
    getNextPageParam: (lastPage, pages) => {
      const loadedCount = pages.reduce(
        (count, page) => count + page.items.length,
        0,
      );
      if (lastPage.total != null) {
        return loadedCount < lastPage.total ? loadedCount : undefined;
      }
      return lastPage.items.length === pageSize ? loadedCount : undefined;
    },
  });

  const selectedValues = useMemo(
    () => (Array.isArray(value) ? value : value ? [value] : []),
    [value],
  );
  const visibleResults = isDebouncing ? [] : query.data?.pages ?? [];
  const options = useMemo(() => {
    const optionsByValue = new Map<string, AsyncSelectOption>();
    visibleResults.forEach((page) =>
      page.items.forEach((item) => {
        const option = getOption(item);
        optionsByValue.set(option.value, option);
      }),
    );

    toOptions(selectedOptions)
      .filter((option) => selectedValues.includes(option.value))
      .forEach((option) => optionsByValue.set(option.value, option));
    selectedOptionCache
      .filter((option) => selectedValues.includes(option.value))
      .forEach((option) => optionsByValue.set(option.value, option));

    return Array.from(optionsByValue.values());
  }, [
    visibleResults,
    getOption,
    selectedOptions,
    selectedOptionCache,
    selectedValues,
  ]);

  const handleChange: NonNullable<
    SelectProps<string | string[], AsyncSelectOption>["onChange"]
  > = (nextValue, selected) => {
    const nextValues = Array.isArray(nextValue)
      ? nextValue
      : nextValue
        ? [nextValue]
        : [];
    const selectedItems = Array.isArray(selected) ? selected : [selected];
    const nextSelectedOptions = selectedItems
      .filter((option): option is AsyncSelectOption => Boolean(option))
      .map((option) => ({
        value: String(option.value),
        label: option.label,
        title: option.title,
        disabled: option.disabled,
      }));

    setSelectedOptionCache((current) => [
      ...current.filter((option) => nextValues.includes(option.value)),
      ...nextSelectedOptions.filter(
        (option) => !current.some((cached) => cached.value === option.value),
      ),
    ]);
    setInputValue("");
    onChange?.(Array.isArray(nextValue) ? nextValue : nextValue || undefined);
  };

  const handlePopupScroll: NonNullable<
    SelectProps<string | string[], AsyncSelectOption>["onPopupScroll"]
  > = (event) => {
    const target = event.target as HTMLElement;
    const isNearBottom =
      target.scrollHeight - target.scrollTop - target.clientHeight < 48;
    if (isNearBottom && query.hasNextPage && !query.isFetchingNextPage) {
      void query.fetchNextPage();
    }
  };

  const retry = () => {
    if (query.isFetchNextPageError) void query.fetchNextPage();
    else void query.refetch();
  };

  const isLoading = isDebouncing || query.isFetching;
  const emptyContent = isLoading ? (
    <Spin size="small" />
  ) : query.isError ? (
    <span role="alert">
      Не удалось загрузить варианты.{" "}
      <Button type="link" size="small" onClick={retry}>
        Повторить
      </Button>
    </span>
  ) : (
    noResultsText
  );

  return (
    <Select<string | string[], AsyncSelectOption>
      {...selectProps}
      value={value}
      onChange={handleChange}
      placeholder={placeholder}
      allowClear={allowClear}
      options={options}
      showSearch
      filterOption={false}
      searchValue={inputValue}
      onSearch={setInputValue}
      autoClearSearchValue={false}
      loading={isLoading}
      notFoundContent={emptyContent}
      onDropdownVisibleChange={setIsOpen}
      onPopupScroll={handlePopupScroll}
      dropdownRender={(menu) => (
        <>
          {menu}
          {query.isFetchingNextPage && (
            <div className="async-select__loading-more" role="status">
              <Spin size="small" />
              <span>Загрузка…</span>
            </div>
          )}
          {query.isError &&
            !query.isFetchNextPageError &&
            options.length > 0 && (
              <div className="async-select__loading-more" role="alert">
                Не удалось обновить варианты.{" "}
                <Button type="link" size="small" onClick={retry}>
                  Повторить
                </Button>
              </div>
            )}
          {query.isFetchNextPageError && (
            <div className="async-select__loading-more" role="alert">
              Не удалось загрузить ещё варианты.{" "}
              <Button type="link" size="small" onClick={retry}>
                Повторить
              </Button>
            </div>
          )}
        </>
      )}
    />
  );
};

import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import {
  DEFAULT_PAGE_SIZE,
  PAGE_SIZE_OPTIONS,
  formatFilter,
  formatSort,
  parseFilter,
  parseSort,
  type FilterRule,
  type ListParams,
} from '../api/paging';

const KEYS = {
  page: 'page',
  pageSize: 'page_size',
  search: 'search',
  sort: 'sort',
  filter: 'filter',
} as const;

const toPositiveInt = (text: string | null, fallback: number) => {
  const value = Number(text);
  return Number.isInteger(value) && value > 0 ? value : fallback;
};

const toPageSize = (text: string | null) => {
  const value = toPositiveInt(text, DEFAULT_PAGE_SIZE);
  return (PAGE_SIZE_OPTIONS as readonly number[]).includes(value) ? value : DEFAULT_PAGE_SIZE;
};

type Patch = Partial<Record<keyof typeof KEYS, string | null>>;

const applyEntry = (target: URLSearchParams, key: string, value: string | null) => {
  if (value) target.set(key, value);
  else target.delete(key);
};

/**
 * Trạng thái của một màn danh sách (trang, tìm kiếm, sắp xếp, lọc) nằm trên URL: tải lại trang, quay lại
 * hay gửi link đều giữ nguyên. Đổi tìm kiếm, sắp xếp, lọc hoặc cỡ trang thì quay về trang 1.
 */
export function useListParams() {
  const [searchParams, setSearchParams] = useSearchParams();

  const params = useMemo<ListParams>(
    () => ({
      page: toPositiveInt(searchParams.get(KEYS.page), 1),
      page_size: toPageSize(searchParams.get(KEYS.pageSize)),
      search: searchParams.get(KEYS.search) ?? '',
      sort: parseSort(searchParams.get(KEYS.sort)),
      filter: parseFilter(searchParams.get(KEYS.filter)),
    }),
    [searchParams],
  );

  const update = useCallback(
    (patch: Patch) =>
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (!('page' in patch)) next.delete(KEYS.page);
          for (const [name, value] of Object.entries(patch)) {
            applyEntry(next, KEYS[name as keyof typeof KEYS], value);
          }
          return next;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  const setPage = useCallback(
    (page: number) => update({ page: page > 1 ? String(page) : null }),
    [update],
  );

  const setPageSize = useCallback(
    (pageSize: number) =>
      update({ pageSize: pageSize === DEFAULT_PAGE_SIZE ? null : String(pageSize) }),
    [update],
  );

  const setSearch = useCallback((search: string) => update({ search: search.trim() }), [update]);

  /** Bấm tiêu đề cột: tăng dần, giảm dần, rồi bỏ sắp xếp (về thứ tự mặc định của API). */
  const toggleSort = useCallback(
    (column: string) => {
      const current = params.sort.find((rule) => rule.column === column);
      const next = !current
        ? [{ column, desc: false }]
        : current.desc
          ? []
          : [{ column, desc: true }];
      update({ sort: formatSort(next) });
    },
    [params.sort, update],
  );

  /** Đặt điều kiện "bằng" cho một cột; giá trị rỗng là bỏ lọc cột đó. */
  const setFilter = useCallback(
    (column: string, value: string) => {
      const others = params.filter.filter((rule) => rule.column !== column);
      const next: FilterRule[] = value ? [...others, { column, operator: 'eq', value }] : others;
      update({ filter: formatFilter(next) });
    },
    [params.filter, update],
  );

  const getFilter = useCallback(
    (column: string) => params.filter.find((rule) => rule.column === column)?.value ?? '',
    [params.filter],
  );

  /** Tham số riêng của endpoint (ví dụ `trang_thai`), nằm trên URL cạnh các tham số chung. */
  const getParam = useCallback((name: string) => searchParams.get(name) ?? '', [searchParams]);

  /**
   * Đổi tham số riêng. Mặc định coi là đổi điều kiện lọc nên quay về trang 1; `keepPage` dành cho tham số
   * không lọc, ví dụ dòng đang chọn. Đổi nhiều tham số cùng lúc phải gọi một lần: hai lần gọi liên tiếp thì
   * lần sau ghi đè lần trước.
   */
  const setParams = useCallback(
    (values: Record<string, string>, { keepPage = false } = {}) =>
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (!keepPage) next.delete(KEYS.page);
          for (const [name, value] of Object.entries(values)) applyEntry(next, name, value);
          return next;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  const setParam = useCallback(
    (name: string, value: string, options?: { keepPage?: boolean }) =>
      setParams({ [name]: value }, options),
    [setParams],
  );

  return {
    params,
    setPage,
    setPageSize,
    setSearch,
    toggleSort,
    setFilter,
    getFilter,
    getParam,
    setParam,
    setParams,
  };
}

export type ListParamsControl = ReturnType<typeof useListParams>;

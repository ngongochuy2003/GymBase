/** Quy ước danh sách của API: docs/api/quy-uoc-response.md mục 2.1 và docs/api/sort-va-filter.md. */

export type PagingMeta = {
  page: number;
  page_size: number;
  total: number;
  total_page: number;
  /** Tên `ranger` là cố ý, theo quy ước đã chốt của API. */
  ranger: { from: number; to: number };
};

export type PagingResult<T> = { data: T[]; meta: PagingMeta };

export type SortRule = { column: string; desc: boolean };

export const FILTER_OPERATORS = ['eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'contains'] as const;
export type FilterOperator = (typeof FILTER_OPERATORS)[number];
export type FilterRule = { column: string; operator: FilterOperator; value: string };

export type ListParams = {
  page: number;
  page_size: number;
  search: string;
  sort: SortRule[];
  filter: FilterRule[];
};

export const DEFAULT_PAGE_SIZE = 20;
export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

export const DEFAULT_LIST_PARAMS: ListParams = {
  page: 1,
  page_size: DEFAULT_PAGE_SIZE,
  search: '',
  sort: [],
  filter: [],
};

const isOperator = (value: string): value is FilterOperator =>
  (FILTER_OPERATORS as readonly string[]).includes(value);

/** `[{ngay_tao, desc}, {ho_ten}]` thành `-ngay_tao,ho_ten`. */
export const formatSort = (rules: SortRule[]) =>
  rules.map((rule) => (rule.desc ? `-${rule.column}` : rule.column)).join(',');

export const parseSort = (text: string | null | undefined): SortRule[] =>
  (text ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.replace(/^-/, '').length > 0)
    .map((part) =>
      part.startsWith('-') ? { column: part.slice(1), desc: true } : { column: part, desc: false },
    );

/** `[{vai_tro, eq, Admin}]` thành `vai_tro:eq:Admin`. Giá trị không được chứa dấu phẩy (giới hạn của API). */
export const formatFilter = (rules: FilterRule[]) =>
  rules.map((rule) => `${rule.column}:${rule.operator}:${rule.value}`).join(',');

export const parseFilter = (text: string | null | undefined): FilterRule[] =>
  (text ?? '').split(',').flatMap((part) => {
    const [column, operator, ...rest] = part.split(':');
    const value = rest.join(':');
    return column && operator && isOperator(operator) && value ? [{ column, operator, value }] : [];
  });

/** Tham số query gửi lên API; bỏ phần đang ở giá trị mặc định. */
export function toPagingQuery(params: ListParams): Record<string, string | number> {
  const search = params.search.trim();
  return {
    page: params.page,
    page_size: params.page_size,
    ...(search ? { search } : {}),
    ...(params.sort.length ? { sort: formatSort(params.sort) } : {}),
    ...(params.filter.length ? { filter: formatFilter(params.filter) } : {}),
  };
}

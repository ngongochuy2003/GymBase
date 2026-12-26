import type { ApiClient } from './client';
import { toPagingQuery, type ListParams, type PagingResult } from './paging';

/** Tham số riêng của một endpoint danh sách (ví dụ `trang_thai`); giá trị rỗng thì không gửi. */
export type QueryValues = Record<string, string | undefined>;

/** Kiểu danh sách cũ của vài endpoint (`/bao-cao`, `/kiem-duyet`): `items` thay vì `data` và `meta`. */
type LegacyPage<T> = { items: T[]; total: number; page: number; page_size: number };

const withoutEmpty = (values: QueryValues) =>
  Object.fromEntries(Object.entries(values).filter(([, value]) => value));

export function fromLegacyPage<T>({
  items,
  total,
  page,
  page_size,
}: LegacyPage<T>): PagingResult<T> {
  const from = items.length ? (page - 1) * page_size + 1 : 0;
  return {
    data: items,
    meta: {
      page,
      page_size,
      total,
      total_page: Math.ceil(total / page_size),
      ranger: { from, to: from ? from + items.length - 1 : 0 },
    },
  };
}

/** Lấy một trang danh sách kèm tham số riêng của endpoint; trả cùng một kiểu dù endpoint dùng dạng cũ. */
export async function fetchPage<T>(
  client: ApiClient,
  path: string,
  params: ListParams,
  query: QueryValues = {},
  signal?: AbortSignal,
): Promise<PagingResult<T>> {
  const { data } = await client.get<PagingResult<T> | LegacyPage<T>>(path, {
    params: { ...toPagingQuery(params), ...withoutEmpty(query) },
    signal,
  });
  return 'items' in data ? fromLegacyPage(data) : data;
}

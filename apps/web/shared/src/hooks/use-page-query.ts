import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { QueryValues } from '../api/page-api';
import type { ListParams, PagingResult } from '../api/paging';

type FetchPage<T> = (
  params: ListParams,
  query: QueryValues,
  signal: AbortSignal,
) => Promise<PagingResult<T>>;

/** Danh sách có tham số riêng ngoài tìm, lọc, sắp xếp chung. `resource` là khóa cache của tài nguyên. */
export const usePageQuery = <T>(
  resource: string,
  fetchPage: FetchPage<T>,
  params: ListParams,
  query: QueryValues = {},
) =>
  useQuery({
    queryKey: [resource, 'list', params, query],
    queryFn: ({ signal }) => fetchPage(params, query, signal),
    placeholderData: keepPreviousData,
  });

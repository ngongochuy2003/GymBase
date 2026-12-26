import type { UseQueryResult } from '@tanstack/react-query';
import type { PagingResult } from '../api/paging';
import type { ListParamsControl } from '../hooks/use-list-params';
import { Card } from '../ui/card';
import { DataTable, type DataTableColumn } from './data-table';
import { Pagination } from './pagination';

type Props<T> = {
  columns: readonly DataTableColumn<T>[];
  getRowId(row: T): string;
  query: UseQueryResult<PagingResult<T>>;
  list: ListParamsControl;
  emptyMessage?: string;
};

/** Bảng của một màn danh sách: nối kết quả truy vấn và trạng thái trên URL vào `DataTable`, `Pagination`. */
export function QueryTable<T>({ columns, getRowId, query, list, emptyMessage }: Props<T>) {
  return (
    <Card className="overflow-hidden">
      <DataTable
        columns={columns}
        rows={query.data?.data}
        getRowId={getRowId}
        sort={list.params.sort}
        onToggleSort={list.toggleSort}
        isLoading={query.isPending}
        isRefreshing={query.isPlaceholderData}
        error={query.error}
        onRetry={() => void query.refetch()}
        emptyMessage={emptyMessage}
      />
      {query.data && (
        <Pagination
          meta={query.data.meta}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
        />
      )}
    </Card>
  );
}

import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { ReactNode } from 'react';
import type { SortRule } from '../api/paging';
import { cn } from '../lib/cn';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { EmptyView, ErrorView, LoadingView } from './state-views';

export type DataTableColumn<T> = {
  /** Tên cột; với cột `sortable` phải là tên cột mà API cho phép sắp xếp. */
  key: string;
  header: string;
  sortable?: boolean;
  className?: string;
  cell(row: T): ReactNode;
};

type Props<T> = {
  columns: readonly DataTableColumn<T>[];
  rows: readonly T[] | undefined;
  getRowId(row: T): string;
  sort?: readonly SortRule[];
  onToggleSort?(column: string): void;
  isLoading?: boolean;
  /** Đang tải lại khi đã có dữ liệu cũ: làm mờ bảng thay vì xóa trắng. */
  isRefreshing?: boolean;
  error?: unknown;
  onRetry?(): void;
  emptyMessage?: string;
};

const SORT_ICON = { none: ArrowUpDown, asc: ArrowUp, desc: ArrowDown };
const ARIA_SORT = { none: 'none', asc: 'ascending', desc: 'descending' } as const;

/**
 * Bảng danh sách dùng chung: màn nào cũng chỉ khai báo `columns`. Tự lo các trạng thái tải, lỗi, trống
 * và tiêu đề cột bấm được để sắp xếp. Phân trang đặt riêng ở `Pagination`.
 */
export function DataTable<T>({
  columns,
  rows,
  getRowId,
  sort = [],
  onToggleSort,
  isLoading = false,
  isRefreshing = false,
  error,
  onRetry,
  emptyMessage = 'Chưa có dữ liệu.',
}: Props<T>) {
  if (isLoading) return <LoadingView />;
  if (error && !rows) return <ErrorView error={error} onRetry={onRetry} />;
  if (!rows?.length) return <EmptyView message={emptyMessage} />;

  const directionOf = (column: string) => {
    const rule = sort.find((item) => item.column === column);
    return !rule ? 'none' : rule.desc ? 'desc' : 'asc';
  };

  return (
    <Table className={cn(isRefreshing && 'opacity-60 transition-opacity')} aria-busy={isRefreshing}>
      <TableHeader>
        <TableRow>
          {columns.map((column) => {
            const canSort = column.sortable && onToggleSort;
            const direction = directionOf(column.key);
            const Icon = SORT_ICON[direction];
            return (
              <TableHead
                key={column.key}
                className={column.className}
                aria-sort={canSort ? ARIA_SORT[direction] : undefined}
              >
                {canSort ? (
                  <button
                    type="button"
                    className="hover:text-foreground focus-visible:ring-ring inline-flex items-center gap-1 rounded-sm focus-visible:outline-none focus-visible:ring-2"
                    onClick={() => onToggleSort(column.key)}
                  >
                    {column.header}
                    <Icon
                      className={cn('size-3.5', direction === 'none' && 'opacity-50')}
                      aria-hidden
                    />
                  </button>
                ) : (
                  column.header
                )}
              </TableHead>
            );
          })}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={getRowId(row)}>
            {columns.map((column) => (
              <TableCell key={column.key} className={column.className}>
                {column.cell(row)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

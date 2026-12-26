import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/api-error';
import { DataTable, type DataTableColumn } from './data-table';

type Row = { id: string; ten: string };
const columns: DataTableColumn<Row>[] = [
  { key: 'ten', header: 'Tên', sortable: true, cell: (row) => row.ten },
  { key: 'ma', header: 'Mã', cell: (row) => row.id },
];
const rows: Row[] = [{ id: '1', ten: 'An' }];
const getRowId = (row: Row) => row.id;

describe('DataTable', () => {
  it('hiện dữ liệu và báo ra ngoài khi bấm cột sắp xếp được', async () => {
    const onToggleSort = vi.fn();
    render(
      <DataTable
        columns={columns}
        rows={rows}
        getRowId={getRowId}
        sort={[{ column: 'ten', desc: true }]}
        onToggleSort={onToggleSort}
      />,
    );

    expect(screen.getByRole('cell', { name: 'An' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Tên' })).toHaveAttribute(
      'aria-sort',
      'descending',
    );
    expect(screen.queryByRole('button', { name: 'Mã' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Tên' }));
    expect(onToggleSort).toHaveBeenCalledWith('ten');
  });

  it('hiện câu lỗi của API và cho thử lại', async () => {
    const onRetry = vi.fn();
    render(
      <DataTable
        columns={columns}
        rows={undefined}
        getRowId={getRowId}
        error={new ApiError('Bạn chưa có quyền thực hiện thao tác này.', 403)}
        onRetry={onRetry}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Bạn chưa có quyền');
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('hiện câu báo trống khi không có dòng nào', () => {
    render(<DataTable columns={columns} rows={[]} getRowId={getRowId} emptyMessage="Trống." />);
    expect(screen.getByText('Trống.')).toBeInTheDocument();
  });
});

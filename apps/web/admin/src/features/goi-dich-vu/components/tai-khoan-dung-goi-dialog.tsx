import { DEFAULT_LIST_PARAMS } from '@gymbase/web-shared/api';
import { DataTable, Pagination, type DataTableColumn } from '@gymbase/web-shared/components';
import { formatDate } from '@gymbase/web-shared/lib';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@gymbase/web-shared/ui';
import { useState } from 'react';
import { NguoiDungLink } from '@/core/components/nguoi-dung-link';
import { formatHanGoi } from '../config/han-goi';
import { useTaiKhoanDungGoi } from '../hooks/use-goi-dich-vu';
import type { GoiDichVu, TaiKhoanDungGoi } from '../types';

const COLUMNS: readonly DataTableColumn<TaiKhoanDungGoi>[] = [
  { key: 'ten', header: 'Tài khoản', cell: (row) => <NguoiDungLink nguoi={row.tai_khoan} /> },
  { key: 'tu', header: 'Từ ngày', cell: (row) => formatDate(row.ngay_bat_dau) },
  {
    key: 'den',
    header: 'Đến hết ngày',
    cell: (row) => (row.ngay_ket_thuc ? formatHanGoi(row.ngay_ket_thuc) : 'Không hạn'),
  },
];

/** Ai đang dùng một gói trả phí. Gói mặc định áp dụng cho mọi người còn lại nên không có danh sách này. */
export function TaiKhoanDungGoiDialog({ goi, onClose }: { goi: GoiDichVu; onClose(): void }) {
  const [params, setParams] = useState(DEFAULT_LIST_PARAMS);
  const query = useTaiKhoanDungGoi(goi.id, params);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Tài khoản dùng {goi.ten}</DialogTitle>
          <DialogDescription>Bấm vào tên để mở tài khoản và đổi gói.</DialogDescription>
        </DialogHeader>
        <DataTable
          columns={COLUMNS}
          rows={query.data?.data}
          getRowId={(row) => row.tai_khoan_id}
          isLoading={query.isPending}
          isRefreshing={query.isPlaceholderData}
          error={query.error}
          onRetry={() => void query.refetch()}
          emptyMessage="Chưa có tài khoản nào dùng gói này."
        />
        {query.data && (
          <Pagination
            meta={query.data.meta}
            onPageChange={(page) => setParams((current) => ({ ...current, page }))}
            onPageSizeChange={(page_size) =>
              setParams((current) => ({ ...current, page: 1, page_size }))
            }
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

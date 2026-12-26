import type { DataTableColumn } from '@gymbase/web-shared/components';
import { formatDateTime, formatNumber } from '@gymbase/web-shared/lib';
import { NhanBadge } from '@/core/components/nhan-badge';
import { NHOM_NHAN } from '@/core/nhan-chung';
import { TRANG_THAI_GUI } from '../config/nhan-thong-bao';
import type { DotThongBao } from '../types';

export const THONG_BAO_COLUMNS: readonly DataTableColumn<DotThongBao>[] = [
  {
    key: 'noi_dung',
    header: 'Thông báo',
    className: 'min-w-64 whitespace-normal break-words',
    cell: (row) => (
      <>
        <p className="font-medium">{row.tieu_de}</p>
        <p className="text-muted-foreground">{row.noi_dung}</p>
      </>
    ),
  },
  { key: 'nhom_nhan', header: 'Người nhận', cell: (row) => NHOM_NHAN.get(row.nhom_nhan).label },
  {
    key: 'trang_thai',
    header: 'Trạng thái',
    cell: (row) => <NhanBadge bo={TRANG_THAI_GUI} value={row.trang_thai} />,
  },
  { key: 'so_nguoi_nhan', header: 'Đã gửi tới', cell: (row) => formatNumber(row.so_nguoi_nhan) },
  {
    key: 'ngay_tao',
    header: 'Lúc gửi',
    cell: (row) => (
      <>
        <p>{formatDateTime(row.ngay_tao)}</p>
        <p className="text-muted-foreground">{row.nguoi_tao_ten}</p>
      </>
    ),
  },
];

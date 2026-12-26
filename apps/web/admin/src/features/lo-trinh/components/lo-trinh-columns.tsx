import type { DataTableColumn } from '@gymbase/web-shared/components';
import { formatDate, formatNumber } from '@gymbase/web-shared/lib';
import { NguoiDungLink } from '@/core/components/nguoi-dung-link';
import { NhanBadge } from '@/core/components/nhan-badge';
import { LOAI_LO_TRINH, TRANG_THAI_LO_TRINH } from '../config/nhan-lo-trinh';
import type { LoTrinh } from '../types';

const thoiGian = ({ ngay_bat_dau, ngay_ket_thuc }: LoTrinh) =>
  `${formatDate(ngay_bat_dau)} đến ${ngay_ket_thuc ? formatDate(ngay_ket_thuc) : 'chưa định'}`;

export const LO_TRINH_COLUMNS: readonly DataTableColumn<LoTrinh>[] = [
  {
    key: 'ten_lo_trinh',
    header: 'Lộ trình',
    className: 'min-w-52 whitespace-normal',
    cell: (row) => <span className="font-medium">{row.ten_lo_trinh}</span>,
  },
  { key: 'loai', header: 'Loại', cell: (row) => LOAI_LO_TRINH.get(row.loai_lo_trinh).label },
  {
    key: 'pt',
    header: 'PT',
    cell: (row) =>
      row.pt ? (
        <NguoiDungLink nguoi={row.pt} />
      ) : (
        <span className="text-muted-foreground">Tự tạo</span>
      ),
  },
  {
    key: 'nguoi_tao',
    header: 'Người tạo',
    cell: (row) => <NguoiDungLink nguoi={row.nguoi_tao} />,
  },
  {
    key: 'tham_gia',
    header: 'Học viên',
    cell: (row) =>
      row.so_cho_chap_nhan
        ? `${formatNumber(row.so_tham_gia)}, ${formatNumber(row.so_cho_chap_nhan)} chưa nhận lời`
        : formatNumber(row.so_tham_gia),
  },
  { key: 'thoi_gian', header: 'Thời gian', cell: thoiGian },
  {
    key: 'trang_thai',
    header: 'Trạng thái',
    cell: (row) => <NhanBadge bo={TRANG_THAI_LO_TRINH} value={row.trang_thai} />,
  },
];

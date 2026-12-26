import { QueryTable, type DataTableColumn } from '@gymbase/web-shared/components';
import type { ListParamsControl } from '@gymbase/web-shared/hooks';
import { formatDateTime, formatNumber } from '@gymbase/web-shared/lib';
import { Badge, Button, Select } from '@gymbase/web-shared/ui';
import { useMemo, useState } from 'react';
import { NguoiDungLink } from '@/core/components/nguoi-dung-link';
import { NhanBadge } from '@/core/components/nhan-badge';
import { TRANG_THAI_BAI_VIET } from '@/core/nhan-chung';
import { DA_DANG, DANG_AN } from '../config/nhan-bai-viet';
import { useBaiViet } from '../hooks/use-bai-viet';
import type { BaiViet } from '../types';
import { AnHienBaiViet } from './an-hien-dialog';
import { ChiTietBaiVietDialog } from './chi-tiet-bai-viet-dialog';

type ThaoTac = 'xem' | 'an-hien';
type Chon = (thaoTac: ThaoTac, baiViet: BaiViet) => void;

const tomTat = ({ noi_dung, tep }: BaiViet) => noi_dung?.trim() || `${tep.length} ảnh, video`;

const buildColumns = (onChon: Chon): DataTableColumn<BaiViet>[] => [
  { key: 'tac_gia', header: 'Tác giả', cell: (row) => <NguoiDungLink nguoi={row.tac_gia} /> },
  {
    key: 'noi_dung',
    header: 'Nội dung',
    cell: (row) => (
      <button
        type="button"
        className="block max-w-xs truncate rounded-sm text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => onChon('xem', row)}
      >
        {tomTat(row)}
      </button>
    ),
  },
  {
    key: 'tuong_tac',
    header: 'Tương tác',
    cell: (row) =>
      `${formatNumber(row.so_luot_thich)} thích, ${formatNumber(row.so_binh_luan)} bình luận`,
  },
  {
    key: 'trang_thai',
    header: 'Trạng thái',
    cell: (row) => (
      <span className="flex gap-2">
        <NhanBadge bo={TRANG_THAI_BAI_VIET} value={row.trang_thai} />
        {row.so_bao_cao_mo > 0 && (
          <Badge variant="destructive">{formatNumber(row.so_bao_cao_mo)} báo cáo</Badge>
        )}
      </span>
    ),
  },
  { key: 'ngay_tao', header: 'Ngày đăng', cell: (row) => formatDateTime(row.ngay_tao) },
  {
    key: 'thao_tac',
    header: 'Thao tác',
    cell: (row) =>
      [DA_DANG, DANG_AN].includes(row.trang_thai) && (
        <Button variant="outline" size="sm" onClick={() => onChon('an-hien', row)}>
          {row.trang_thai === DA_DANG ? 'Ẩn' : 'Hiện lại'}
        </Button>
      ),
  },
];

type Props = { list: ListParamsControl; onXemBinhLuan(baiVietId: string): void };

export function BangBaiViet({ list, onXemBinhLuan }: Props) {
  const trangThai = list.getParam('trang_thai');
  const query = useBaiViet(list.params, { trang_thai: trangThai });
  const [dangMo, setDangMo] = useState<{ thaoTac: ThaoTac; baiViet: BaiViet } | null>(null);
  const columns = useMemo(
    () => buildColumns((thaoTac, baiViet) => setDangMo({ thaoTac, baiViet })),
    [],
  );
  const close = () => setDangMo(null);

  return (
    <>
      <Select
        aria-label="Lọc theo trạng thái"
        className="w-fit"
        placeholder="Mọi trạng thái"
        options={TRANG_THAI_BAI_VIET.options}
        value={trangThai}
        onChange={(event) => list.setParam('trang_thai', event.target.value)}
      />
      <QueryTable
        columns={columns}
        getRowId={(row) => row.id}
        query={query}
        list={list}
        emptyMessage="Không có bài viết nào khớp điều kiện."
      />
      {dangMo?.thaoTac === 'xem' && (
        <ChiTietBaiVietDialog
          baiViet={dangMo.baiViet}
          onXemBinhLuan={() => onXemBinhLuan(dangMo.baiViet.id)}
          onClose={close}
        />
      )}
      {dangMo?.thaoTac === 'an-hien' && (
        <AnHienBaiViet
          id={dangMo.baiViet.id}
          dangHien={dangMo.baiViet.trang_thai === DA_DANG}
          onClose={close}
        />
      )}
    </>
  );
}

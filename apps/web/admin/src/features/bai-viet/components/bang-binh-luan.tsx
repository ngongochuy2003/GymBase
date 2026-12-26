import { QueryTable, type DataTableColumn } from '@gymbase/web-shared/components';
import type { ListParamsControl } from '@gymbase/web-shared/hooks';
import { formatDateTime } from '@gymbase/web-shared/lib';
import { Badge, Button, Select } from '@gymbase/web-shared/ui';
import { X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { NguoiDungLink } from '@/core/components/nguoi-dung-link';
import { useBinhLuan } from '../hooks/use-bai-viet';
import type { BinhLuan } from '../types';
import { AnHienBinhLuan } from './an-hien-dialog';

const HIEN_THI_OPTIONS = [
  { value: 'true', label: 'Đang hiện' },
  { value: 'false', label: 'Đang ẩn' },
];

const buildColumns = (onAnHien: (binhLuan: BinhLuan) => void): DataTableColumn<BinhLuan>[] => [
  {
    key: 'nguoi_viet',
    header: 'Người viết',
    cell: (row) => <NguoiDungLink nguoi={row.nguoi_viet} />,
  },
  {
    key: 'noi_dung',
    header: 'Nội dung',
    className: 'min-w-72 whitespace-normal break-words',
    cell: (row) => row.noi_dung,
  },
  {
    key: 'dang_hien',
    header: 'Trạng thái',
    cell: (row) => (
      <Badge variant={row.dang_hien ? 'success' : 'warning'}>
        {row.dang_hien ? 'Đang hiện' : 'Đang ẩn'}
      </Badge>
    ),
  },
  { key: 'ngay_tao', header: 'Ngày viết', cell: (row) => formatDateTime(row.ngay_tao) },
  {
    key: 'thao_tac',
    header: 'Thao tác',
    cell: (row) => (
      <Button variant="outline" size="sm" onClick={() => onAnHien(row)}>
        {row.dang_hien ? 'Ẩn' : 'Hiện lại'}
      </Button>
    ),
  },
];

/** Bình luận của mọi bài, hoặc của một bài khi mở từ màn chi tiết bài viết. */
export function BangBinhLuan({ list }: { list: ListParamsControl }) {
  const baiVietId = list.getParam('bai_viet_id');
  const dangHien = list.getParam('dang_hien');
  const query = useBinhLuan(list.params, { bai_viet_id: baiVietId, dang_hien: dangHien });
  const [dangMo, setDangMo] = useState<BinhLuan | null>(null);
  const columns = useMemo(() => buildColumns(setDangMo), []);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Select
          aria-label="Lọc theo trạng thái"
          className="w-fit"
          placeholder="Mọi trạng thái"
          options={HIEN_THI_OPTIONS}
          value={dangHien}
          onChange={(event) => list.setParam('dang_hien', event.target.value)}
        />
        {baiVietId && (
          <Button variant="outline" onClick={() => list.setParam('bai_viet_id', '')}>
            Đang lọc theo một bài viết
            <X aria-hidden />
            <span className="sr-only">Bỏ lọc</span>
          </Button>
        )}
      </div>
      <QueryTable
        columns={columns}
        getRowId={(row) => row.id}
        query={query}
        list={list}
        emptyMessage="Không có bình luận nào khớp điều kiện."
      />
      {dangMo && (
        <AnHienBinhLuan
          id={dangMo.id}
          dangHien={dangMo.dang_hien}
          onClose={() => setDangMo(null)}
        />
      )}
    </>
  );
}

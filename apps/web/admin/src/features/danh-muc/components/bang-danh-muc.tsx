import type { ListParams } from '@gymbase/web-shared/api';
import { ConfirmDialog, QueryTable, type DataTableColumn } from '@gymbase/web-shared/components';
import type { ListParamsControl } from '@gymbase/web-shared/hooks';
import { Badge, Button } from '@gymbase/web-shared/ui';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { danhMucHooks } from '../hooks/use-danh-muc';
import { toUpdateInput } from '../schemas/danh-muc-schema';
import type { DanhMuc } from '../types';
import { DanhMucFormDialog } from './danh-muc-form-dialog';

type ThaoTac = 'sua' | 'an-hien';

type ColumnOptions = {
  onChon(thaoTac: ThaoTac, danhMuc: DanhMuc): void;
  /** Có giá trị khi loại này có nhiều cấp và đang xem cấp cao nhất. */
  onXemMucCon?(danhMuc: DanhMuc): void;
};

const buildColumns = ({ onChon, onXemMucCon }: ColumnOptions): DataTableColumn<DanhMuc>[] => [
  {
    key: 'ten',
    header: 'Tên',
    sortable: true,
    cell: (row) => <span className="font-medium">{row.ten}</span>,
  },
  { key: 'ma', header: 'Mã', sortable: true, cell: (row) => row.ma },
  {
    key: 'mo_ta',
    header: 'Mô tả',
    className: 'min-w-52 whitespace-normal',
    cell: (row) => row.mo_ta ?? '—',
  },
  {
    key: 'tinh_trang',
    header: 'Trạng thái',
    cell: (row) => (
      <Badge variant={row.dang_dung ? 'success' : 'neutral'}>
        {row.dang_dung ? 'Đang dùng' : 'Đang ẩn'}
      </Badge>
    ),
  },
  {
    key: 'thao_tac',
    header: 'Thao tác',
    cell: (row) => (
      <div className="flex gap-2">
        {onXemMucCon && (
          <Button variant="outline" size="sm" onClick={() => onXemMucCon(row)}>
            Mục con
          </Button>
        )}
        <Button variant="outline" size="sm" onClick={() => onChon('sua', row)}>
          Sửa
        </Button>
        <Button variant="ghost" size="sm" onClick={() => onChon('an-hien', row)}>
          {row.dang_dung ? 'Ẩn' : 'Dùng lại'}
        </Button>
      </div>
    ),
  },
];

function AnHienDanhMuc({ danhMuc, onClose }: { danhMuc: DanhMuc; onClose(): void }) {
  const sua = danhMucHooks.useUpdate();
  const { dang_dung, ten, id } = danhMuc;
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={dang_dung ? `Ẩn ${ten}` : `Dùng lại ${ten}`}
      description={
        dang_dung
          ? 'Người dùng không chọn mới được mục này trên app. Hồ sơ đã chọn vẫn giữ nguyên.'
          : 'Người dùng chọn lại được mục này trên app.'
      }
      confirmLabel={dang_dung ? 'Ẩn' : 'Dùng lại'}
      onConfirm={async () => {
        await sua.mutateAsync({ id, input: toUpdateInput(danhMuc, { dang_dung: !dang_dung }) });
        toast.success(dang_dung ? 'Đã ẩn danh mục.' : 'Đã dùng lại danh mục.');
      }}
    />
  );
}

type Props = {
  list: ListParamsControl;
  params: ListParams;
  onXemMucCon?(danhMuc: DanhMuc): void;
};

export function BangDanhMuc({ list, params, onXemMucCon }: Props) {
  const query = danhMucHooks.useList(params);
  const [dangMo, setDangMo] = useState<{ thaoTac: ThaoTac; danhMuc: DanhMuc } | null>(null);
  const columns = useMemo(
    () =>
      buildColumns({ onChon: (thaoTac, danhMuc) => setDangMo({ thaoTac, danhMuc }), onXemMucCon }),
    [onXemMucCon],
  );
  const close = () => setDangMo(null);
  return (
    <>
      <QueryTable
        columns={columns}
        getRowId={(row) => row.id}
        query={query}
        list={list}
        emptyMessage="Không có danh mục nào khớp điều kiện."
      />
      {dangMo?.thaoTac === 'sua' && (
        <DanhMucFormDialog
          loai={dangMo.danhMuc.ma_dinh_danh}
          danhMuc={dangMo.danhMuc}
          onClose={close}
        />
      )}
      {dangMo?.thaoTac === 'an-hien' && <AnHienDanhMuc danhMuc={dangMo.danhMuc} onClose={close} />}
    </>
  );
}

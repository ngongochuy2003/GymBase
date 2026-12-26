import type { DataTableColumn } from '@gymbase/web-shared/components';
import { formatDateTime } from '@gymbase/web-shared/lib';
import { Badge, Button } from '@gymbase/web-shared/ui';
import { KeyRound, Pencil, Trash2 } from 'lucide-react';
import { hienThiVaiTro } from '../config/vai-tro';
import type { TaiKhoan } from '../types';

export type TaiKhoanAction = 'sua' | 'dat-lai-mat-khau' | 'xoa';

type Options = {
  /** Tài khoản đang đăng nhập: không cho tự xóa chính mình. */
  currentUserId: string | undefined;
  onAction(action: TaiKhoanAction, taiKhoan: TaiKhoan): void;
};

const EMPTY = '—';

/** Cột của bảng tài khoản; `key` của cột sắp xếp được khớp `TaiKhoanQueryColumns` của backend. */
export const buildTaiKhoanColumns = ({
  currentUserId,
  onAction,
}: Options): DataTableColumn<TaiKhoan>[] => [
  { key: 'ho_ten', header: 'Họ tên', sortable: true, cell: (row) => row.ho_ten },
  { key: 'email', header: 'Email', sortable: true, cell: (row) => row.email ?? EMPTY },
  { key: 'so_dien_thoai', header: 'Số điện thoại', cell: (row) => row.so_dien_thoai ?? EMPTY },
  {
    key: 'vai_tro',
    header: 'Vai trò',
    sortable: true,
    cell: (row) => {
      const { label, badge } = hienThiVaiTro(row.vai_tro);
      return <Badge variant={badge}>{label}</Badge>;
    },
  },
  {
    key: 'dang_hoat_dong',
    header: 'Trạng thái',
    cell: (row) =>
      row.dang_hoat_dong ? (
        <Badge variant="success">Đang hoạt động</Badge>
      ) : (
        <Badge variant="destructive">Đã khóa</Badge>
      ),
  },
  {
    key: 'ngay_tao',
    header: 'Ngày tạo',
    sortable: true,
    cell: (row) => formatDateTime(row.ngay_tao),
  },
  {
    key: 'thao_tac',
    header: 'Thao tác',
    cell: (row) => (
      <div className="flex gap-1">
        <Button
          variant="ghost"
          size="icon"
          title="Sửa"
          aria-label={`Sửa ${row.ho_ten}`}
          onClick={() => onAction('sua', row)}
        >
          <Pencil aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          title="Đặt lại mật khẩu"
          aria-label={`Đặt lại mật khẩu của ${row.ho_ten}`}
          onClick={() => onAction('dat-lai-mat-khau', row)}
        >
          <KeyRound aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          title={row.id === currentUserId ? 'Không thể xóa chính mình' : 'Xóa'}
          aria-label={`Xóa ${row.ho_ten}`}
          disabled={row.id === currentUserId}
          onClick={() => onAction('xoa', row)}
        >
          <Trash2 aria-hidden />
        </Button>
      </div>
    ),
  },
];

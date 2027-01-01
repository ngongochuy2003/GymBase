import type { DataTableColumn } from '@gymbase/web-shared/components';
import { formatDateTime } from '@gymbase/web-shared/lib';
import { Badge, Button } from '@gymbase/web-shared/ui';
import { KeyRound, Lock, LockOpen, Pencil } from 'lucide-react';
import { Link } from 'react-router';
import { duongDanTaiKhoan } from '@/core/nguoi-dung';
import { hienThiVaiTro } from '../config/vai-tro';
import type { TaiKhoan } from '../types';
import type { TaiKhoanAction } from './tai-khoan-dialogs';

type Options = {
  /** Tài khoản đang đăng nhập: không cho tự khóa chính mình. */
  currentUserId: string | undefined;
  onAction(action: TaiKhoanAction, taiKhoan: TaiKhoan): void;
};

const EMPTY = '—';

/** Cột của bảng tài khoản; `key` của cột sắp xếp được khớp `TaiKhoanQueryColumns` của backend. */
export const buildTaiKhoanColumns = ({
  currentUserId,
  onAction,
}: Options): DataTableColumn<TaiKhoan>[] => [
  {
    key: 'ho_ten',
    header: 'Họ tên',
    sortable: true,
    cell: (row) => (
      <Link
        to={duongDanTaiKhoan(row.id)}
        className="rounded-sm font-medium text-primary-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {row.ho_ten}
      </Link>
    ),
  },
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
    cell: (row) => {
      if (row.ngay_xoa) return <Badge variant="neutral">Đã xóa</Badge>;
      return row.dang_hoat_dong ? (
        <Badge variant="success">Đang hoạt động</Badge>
      ) : (
        <Badge variant="destructive" title={row.ly_do_khoa ?? undefined}>
          Đã khóa
        </Badge>
      );
    },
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
    cell: (row) =>
      row.ngay_xoa ? (
        EMPTY
      ) : (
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
          {row.dang_hoat_dong ? (
            <Button
              variant="ghost"
              size="icon"
              title={row.id === currentUserId ? 'Không thể khóa chính mình' : 'Khóa'}
              aria-label={`Khóa ${row.ho_ten}`}
              disabled={row.id === currentUserId}
              onClick={() => onAction('khoa', row)}
            >
              <Lock aria-hidden />
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="icon"
              title="Mở khóa"
              aria-label={`Mở khóa ${row.ho_ten}`}
              onClick={() => onAction('mo-khoa', row)}
            >
              <LockOpen aria-hidden />
            </Button>
          )}
        </div>
      ),
  },
];

import type { TaiKhoan } from '../types';
import { DatLaiMatKhauDialog } from './dat-lai-mat-khau-dialog';
import { KhoaTaiKhoanDialog } from './khoa-tai-khoan-dialog';
import { MoKhoaDialog } from './mo-khoa-dialog';
import { TaiKhoanFormDialog } from './tai-khoan-form-dialog';
import { XoaTaiKhoanDialog } from './xoa-tai-khoan-dialog';

export type TaiKhoanAction = 'sua' | 'dat-lai-mat-khau' | 'khoa' | 'mo-khoa' | 'xoa';

const DIALOGS = {
  sua: TaiKhoanFormDialog,
  'dat-lai-mat-khau': DatLaiMatKhauDialog,
  khoa: KhoaTaiKhoanDialog,
  'mo-khoa': MoKhoaDialog,
  xoa: XoaTaiKhoanDialog,
};

/** Hộp thoại của một thao tác trên tài khoản, dùng ở cả danh sách và màn chi tiết. */
export function TaiKhoanDialog({
  action,
  taiKhoan,
  onClose,
}: {
  action: TaiKhoanAction;
  taiKhoan: TaiKhoan;
  onClose(): void;
}) {
  const Dialog = DIALOGS[action];
  return <Dialog taiKhoan={taiKhoan} onClose={onClose} />;
}

import { ConfirmDialog } from '@gymbase/web-shared/components';
import { toast } from 'sonner';
import { useXoaTaiKhoan } from '../hooks/use-tai-khoan';
import type { TaiKhoan } from '../types';

/** Dùng khi người dùng gửi yêu cầu xóa tài khoản qua email hoặc trang xóa tài khoản. */
export function XoaTaiKhoanDialog({ taiKhoan, onClose }: { taiKhoan: TaiKhoan; onClose(): void }) {
  const xoa = useXoaTaiKhoan();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Xóa tài khoản ${taiKhoan.ho_ten}`}
      description="Hồ sơ, bài viết, ảnh, video, bạn bè, gói và phiên đăng nhập bị xóa vĩnh viễn, không khôi phục được. Chỉ làm khi đã xác nhận đúng chủ tài khoản yêu cầu."
      confirmLabel="Xóa vĩnh viễn"
      destructive
      onConfirm={async () => {
        await xoa.mutateAsync(taiKhoan.id);
        toast.success('Đã xóa tài khoản.');
      }}
    />
  );
}

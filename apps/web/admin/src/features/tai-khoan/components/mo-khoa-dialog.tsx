import { ConfirmDialog } from '@gymbase/web-shared/components';
import { toast } from 'sonner';
import { useMoKhoaTaiKhoan } from '../hooks/use-tai-khoan';
import type { TaiKhoan } from '../types';

export function MoKhoaDialog({ taiKhoan, onClose }: { taiKhoan: TaiKhoan; onClose(): void }) {
  const moKhoa = useMoKhoaTaiKhoan();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Mở khóa ${taiKhoan.ho_ten}`}
      description="Người này đăng nhập lại được ngay sau khi mở khóa."
      confirmLabel="Mở khóa"
      onConfirm={async () => {
        await moKhoa.mutateAsync(taiKhoan.id);
        toast.success('Đã mở khóa tài khoản.');
      }}
    />
  );
}

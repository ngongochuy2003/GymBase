import { ReasonDialog } from '@gymbase/web-shared/components';
import { toast } from 'sonner';
import { LY_DO_KHOA_GOI_Y } from '../config/ly-do-khoa';
import { useKhoaTaiKhoan } from '../hooks/use-tai-khoan';

type Props = { taiKhoan: { id: string; ho_ten: string }; onClose(): void };

/** Khóa tài khoản kèm lý do. Dùng chung cho màn tài khoản và màn báo cáo vi phạm. */
export function KhoaTaiKhoanDialog({ taiKhoan, onClose }: Props) {
  const khoa = useKhoaTaiKhoan();
  return (
    <ReasonDialog
      title={`Khóa ${taiKhoan.ho_ten}`}
      description="Người này bị đăng xuất khỏi mọi thiết bị và không đăng nhập lại được cho tới khi bạn mở khóa. Dữ liệu được giữ nguyên. Chỉ Admin xem được lý do."
      confirmLabel="Khóa tài khoản"
      suggestions={LY_DO_KHOA_GOI_Y}
      onClose={onClose}
      onConfirm={async (lyDo) => {
        await khoa.mutateAsync({ id: taiKhoan.id, lyDo });
        toast.success('Đã khóa tài khoản.');
      }}
    />
  );
}

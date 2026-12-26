import { ConfirmDialog, DescriptionList } from '@gymbase/web-shared/components';
import { formatDateTime } from '@gymbase/web-shared/lib';
import { Badge, Button } from '@gymbase/web-shared/ui';
import { useState } from 'react';
import { toast } from 'sonner';
import { hienThiVaiTro } from '../config/vai-tro';
import { useTatHaiLop } from '../hooks/use-tai-khoan';
import type { TaiKhoan } from '../types';
import { KhoiChiTiet } from './khoi-chi-tiet';

/** Gỡ hai lớp cho Admin khác khi họ mất điện thoại; của chính mình thì tắt ở màn Bảo mật. */
function HaiLop({ taiKhoan, laChinhMinh }: { taiKhoan: TaiKhoan; laChinhMinh: boolean }) {
  const tatHaiLop = useTatHaiLop();
  const [dangHoi, setDangHoi] = useState(false);
  if (!taiKhoan.hai_lop_bat) return 'Chưa bật';
  return (
    <span className="flex flex-wrap items-center gap-3">
      Đang bật
      {!laChinhMinh && (
        <Button variant="outline" size="sm" onClick={() => setDangHoi(true)}>
          Gỡ hai lớp
        </Button>
      )}
      <ConfirmDialog
        open={dangHoi}
        onOpenChange={setDangHoi}
        title="Gỡ đăng nhập hai lớp"
        description={`Chỉ làm khi ${taiKhoan.ho_ten} mất điện thoại và bạn đã xác nhận đúng người. Sau đó tài khoản này chỉ còn được bảo vệ bằng mật khẩu.`}
        confirmLabel="Gỡ hai lớp"
        destructive
        onConfirm={async () => {
          await tatHaiLop.mutateAsync(taiKhoan.id);
          toast.success('Đã gỡ đăng nhập hai lớp.');
        }}
      />
    </span>
  );
}

const LA_ADMIN = 'Admin';

export function ThongTinDangNhap({
  taiKhoan,
  laChinhMinh,
}: {
  taiKhoan: TaiKhoan;
  laChinhMinh: boolean;
}) {
  const vaiTro = hienThiVaiTro(taiKhoan.vai_tro);
  return (
    <KhoiChiTiet tieuDe="Tài khoản">
      <DescriptionList
        items={[
          { label: 'Email', value: taiKhoan.email },
          { label: 'Số điện thoại', value: taiKhoan.so_dien_thoai },
          { label: 'Vai trò', value: <Badge variant={vaiTro.badge}>{vaiTro.label}</Badge> },
          { label: 'Ngày tạo', value: formatDateTime(taiKhoan.ngay_tao) },
          ...(taiKhoan.vai_tro === LA_ADMIN
            ? [
                {
                  label: 'Đăng nhập hai lớp',
                  value: <HaiLop taiKhoan={taiKhoan} laChinhMinh={laChinhMinh} />,
                },
              ]
            : []),
        ]}
      />
    </KhoiChiTiet>
  );
}

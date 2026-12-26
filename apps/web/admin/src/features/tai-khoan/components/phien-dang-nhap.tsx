import { ConfirmDialog, ErrorView, LoadingView } from '@gymbase/web-shared/components';
import { formatDateTime, formatRelative } from '@gymbase/web-shared/lib';
import { Badge, Button } from '@gymbase/web-shared/ui';
import { useState } from 'react';
import { toast } from 'sonner';
import { usePhien, useThuHoiMoiPhien, useThuHoiPhien } from '../hooks/use-tai-khoan';
import type { Phien, TaiKhoan } from '../types';
import { KhoiChiTiet } from './khoi-chi-tiet';

/** Phiên được chọn để đăng xuất, hoặc `tat-ca`. */
type DangXuat = Phien | 'tat-ca' | null;

function DongPhien({ phien, onDangXuat }: { phien: Phien; onDangXuat(): void }) {
  return (
    <li className="flex items-center justify-between gap-3 py-3 text-sm">
      <div className="min-w-0">
        <p className="flex items-center gap-2 font-medium">
          {phien.ten_thiet_bi ?? 'Thiết bị không rõ tên'}
          {phien.la_phien_nay && <Badge variant="success">Phiên này</Badge>}
        </p>
        <p className="text-muted-foreground">
          Dùng {formatRelative(phien.lan_dung_cuoi)}, đăng nhập {formatDateTime(phien.ngay_tao)}
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={onDangXuat}>
        Đăng xuất
      </Button>
    </li>
  );
}

/** Các phiên còn hiệu lực của một tài khoản, đăng xuất từng phiên hoặc tất cả. */
export function PhienDangNhap({ taiKhoan }: { taiKhoan: TaiKhoan }) {
  const { data: phiens, error, isPending, refetch } = usePhien(taiKhoan.id);
  const thuHoi = useThuHoiPhien();
  const thuHoiTatCa = useThuHoiMoiPhien();
  const [dangXuat, setDangXuat] = useState<DangXuat>(null);

  const xacNhan = async () => {
    if (dangXuat === 'tat-ca') await thuHoiTatCa.mutateAsync(taiKhoan.id);
    else if (dangXuat) await thuHoi.mutateAsync({ id: taiKhoan.id, phienId: dangXuat.id });
    toast.success('Đã đăng xuất thiết bị.');
  };

  return (
    <KhoiChiTiet
      tieuDe="Phiên đăng nhập"
      hanhDong={
        phiens && phiens.length > 1 ? (
          <Button variant="outline" size="sm" onClick={() => setDangXuat('tat-ca')}>
            Đăng xuất tất cả
          </Button>
        ) : undefined
      }
    >
      {isPending && <LoadingView />}
      {error && !phiens && <ErrorView error={error} onRetry={() => void refetch()} />}
      {phiens?.length === 0 && (
        <p className="text-sm text-muted-foreground">Không có phiên nào đang mở.</p>
      )}
      {phiens && phiens.length > 0 && (
        <ul className="-my-3 max-h-96 divide-y divide-border overflow-y-auto">
          {phiens.map((phien) => (
            <DongPhien key={phien.id} phien={phien} onDangXuat={() => setDangXuat(phien)} />
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={dangXuat !== null}
        onOpenChange={(open) => !open && setDangXuat(null)}
        title={dangXuat === 'tat-ca' ? 'Đăng xuất mọi thiết bị' : 'Đăng xuất thiết bị này'}
        description={`${taiKhoan.ho_ten} phải đăng nhập lại trên ${dangXuat === 'tat-ca' ? 'mọi thiết bị' : 'thiết bị đó'}. Có hiệu lực chậm nhất sau vài phút.`}
        confirmLabel="Đăng xuất"
        destructive
        onConfirm={xacNhan}
      />
    </KhoiChiTiet>
  );
}

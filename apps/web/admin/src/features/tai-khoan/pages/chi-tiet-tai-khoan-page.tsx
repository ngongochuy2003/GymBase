import { useSession } from '@gymbase/web-shared/auth';
import { ErrorView, LoadingView, PageHeader } from '@gymbase/web-shared/components';
import { formatDateTime } from '@gymbase/web-shared/lib';
import { Badge, Button } from '@gymbase/web-shared/ui';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { HoSoTrenApp } from '../components/ho-so-tren-app';
import { PhienDangNhap } from '../components/phien-dang-nhap';
import { TaiKhoanDialog, type TaiKhoanAction } from '../components/tai-khoan-dialogs';
import { ThongTinDangNhap } from '../components/thong-tin-dang-nhap';
import { useTaiKhoan } from '../hooks/use-tai-khoan';
import type { TaiKhoan } from '../types';

function ThongBaoDaXoa({ ngayXoa }: { ngayXoa: string }) {
  return (
    <div className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive-strong">
      <p className="font-semibold">Tài khoản đã xóa từ {formatDateTime(ngayXoa)}</p>
      <p>Thông tin cá nhân và nội dung đã được gỡ. Không thao tác tiếp được trên tài khoản này.</p>
    </div>
  );
}

function ThongBaoKhoa({ taiKhoan }: { taiKhoan: TaiKhoan }) {
  if (taiKhoan.dang_hoat_dong) return null;
  return (
    <div className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive-strong">
      <p className="font-semibold">
        Tài khoản đang bị khóa
        {taiKhoan.ngay_khoa && ` từ ${formatDateTime(taiKhoan.ngay_khoa)}`}
      </p>
      <p>{taiKhoan.ly_do_khoa ?? 'Không ghi lý do.'}</p>
    </div>
  );
}

/** Admin không xóa được tài khoản Admin (backend cũng chặn). */
function ThaoTac({
  taiKhoan,
  laChinhMinh,
  onAction,
}: {
  taiKhoan: TaiKhoan;
  laChinhMinh: boolean;
  onAction(action: TaiKhoanAction): void;
}) {
  return (
    <>
      {!taiKhoan.dang_hoat_dong && <Badge variant="destructive">Đã khóa</Badge>}
      <Button variant="outline" onClick={() => onAction('sua')}>
        Sửa
      </Button>
      <Button variant="outline" onClick={() => onAction('dat-lai-mat-khau')}>
        Đặt lại mật khẩu
      </Button>
      {taiKhoan.dang_hoat_dong ? (
        <Button
          variant="destructive"
          disabled={laChinhMinh}
          title={laChinhMinh ? 'Không thể khóa chính mình' : undefined}
          onClick={() => onAction('khoa')}
        >
          Khóa
        </Button>
      ) : (
        <Button onClick={() => onAction('mo-khoa')}>Mở khóa</Button>
      )}
      {taiKhoan.vai_tro !== 'Admin' && (
        <Button variant="destructive" onClick={() => onAction('xoa')}>
          Xóa tài khoản
        </Button>
      )}
    </>
  );
}

/** Mọi thông tin Admin cần khi hỗ trợ một người: tài khoản, hồ sơ, gói, thiết bị và phiên. */
export function ChiTietTaiKhoanPage() {
  const { id = '' } = useParams();
  const { user } = useSession();
  const { data: taiKhoan, error, refetch } = useTaiKhoan(id);
  const [action, setAction] = useState<TaiKhoanAction | null>(null);

  if (!taiKhoan)
    return error ? <ErrorView error={error} onRetry={() => void refetch()} /> : <LoadingView />;

  const laChinhMinh = taiKhoan.id === user?.id;
  return (
    <div className="flex flex-col gap-4">
      <Link
        to="/tai-khoan"
        className="inline-flex w-fit items-center gap-1.5 rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Danh sách tài khoản
      </Link>
      <PageHeader
        title={taiKhoan.ho_ten}
        description={taiKhoan.email ?? undefined}
        actions={
          taiKhoan.ngay_xoa ? (
            <Badge variant="neutral">Đã xóa</Badge>
          ) : (
            <ThaoTac taiKhoan={taiKhoan} laChinhMinh={laChinhMinh} onAction={setAction} />
          )
        }
      />
      {taiKhoan.ngay_xoa ? (
        <ThongBaoDaXoa ngayXoa={taiKhoan.ngay_xoa} />
      ) : (
        <ThongBaoKhoa taiKhoan={taiKhoan} />
      )}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <ThongTinDangNhap taiKhoan={taiKhoan} laChinhMinh={laChinhMinh} />
          <PhienDangNhap taiKhoan={taiKhoan} />
        </div>
        <div className="flex flex-col gap-4">
          <HoSoTrenApp taiKhoan={taiKhoan} />
        </div>
      </div>
      {action && (
        <TaiKhoanDialog action={action} taiKhoan={taiKhoan} onClose={() => setAction(null)} />
      )}
    </div>
  );
}

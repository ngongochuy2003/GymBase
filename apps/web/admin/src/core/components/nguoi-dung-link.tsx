import { Link } from 'react-router';
import { duongDanTaiKhoan, type NguoiDungNgan } from '../nguoi-dung';

const KHONG_CON = 'Tài khoản không còn';

/** Tên người dùng, bấm để mở chi tiết tài khoản. Tài khoản đã khóa được ghi rõ. */
export function NguoiDungLink({ nguoi }: { nguoi: NguoiDungNgan | null }) {
  if (!nguoi) return <span className="text-muted-foreground">{KHONG_CON}</span>;
  return (
    <span className="inline-flex items-center gap-2">
      <Link
        to={duongDanTaiKhoan(nguoi.id)}
        className="rounded-sm font-medium text-primary-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {nguoi.ten}
      </Link>
      {!nguoi.dang_hoat_dong && <span className="text-xs text-destructive-strong">Đã khóa</span>}
    </span>
  );
}

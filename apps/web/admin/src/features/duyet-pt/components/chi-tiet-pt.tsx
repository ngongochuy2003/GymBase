import { Avatar, DescriptionList, ErrorView, LoadingView } from '@gymbase/web-shared/components';
import { formatDateTime } from '@gymbase/web-shared/lib';
import { Button, Card } from '@gymbase/web-shared/ui';
import { FileText, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { NhanBadge } from '@/core/components/nhan-badge';
import { duongDanTaiKhoan } from '@/core/nguoi-dung';
import { TRANG_THAI_XAC_MINH } from '@/core/nhan-chung';
import { ChiTietTepDialog } from '@/features/kiem-duyet';
import { HINH_THUC } from '../config/duyet-pt';
import { useChiTietPt } from '../hooks/use-duyet-pt';
import type { ChiTietHoSoPt, ChungChi } from '../types';
import { ThaoTacPt } from './thao-tac-pt';

const nguonGoc = ({ don_vi_cap, nam_cap }: ChungChi) =>
  [don_vi_cap, nam_cap].filter(Boolean).join(', ') || 'Không ghi đơn vị cấp';

function DanhSachChungChi({ chungChis }: { chungChis: readonly ChungChi[] }) {
  const [dangXem, setDangXem] = useState<string | null>(null);
  if (!chungChis.length) {
    return (
      <p className="flex items-center gap-2 rounded-lg bg-warning/15 px-4 py-3 text-sm text-warning-strong">
        <TriangleAlert className="size-4 shrink-0" aria-hidden />
        PT chưa gửi chứng chỉ nào. Cân nhắc trước khi duyệt.
      </p>
    );
  }
  return (
    <>
      <ul className="divide-y divide-border rounded-lg border border-border">
        {chungChis.map((chungChi) => (
          <li key={chungChi.tep_tin_id} className="flex items-center gap-3 px-4 py-3 text-sm">
            <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{chungChi.ten}</span>
              <span className="text-muted-foreground">{nguonGoc(chungChi)}</span>
            </span>
            <Button variant="outline" size="sm" onClick={() => setDangXem(chungChi.tep_tin_id)}>
              Xem tệp
            </Button>
          </li>
        ))}
      </ul>
      {dangXem && <ChiTietTepDialog fileId={dangXem} onClose={() => setDangXem(null)} />}
    </>
  );
}

function QuyetDinhGanNhat({ pt }: { pt: ChiTietHoSoPt }) {
  if (!pt.ly_do_tu_choi) return null;
  return (
    <div className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive-strong">
      <p className="font-semibold">Lý do từ chối</p>
      <p>{pt.ly_do_tu_choi}</p>
    </div>
  );
}

export function ChiTietPt({ taiKhoanId }: { taiKhoanId: string }) {
  const { data: pt, error, refetch } = useChiTietPt(taiKhoanId);
  if (!pt) {
    return (
      <Card>
        {error ? <ErrorView error={error} onRetry={() => void refetch()} /> : <LoadingView />}
      </Card>
    );
  }
  return (
    <Card className="flex flex-col gap-5 p-5">
      <div className="flex items-center gap-4">
        <Avatar name={pt.ten_hien_thi} src={pt.anh_dai_dien_url} className="size-14 text-lg" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold">{pt.ten_hien_thi}</h2>
          <Link
            to={duongDanTaiKhoan(pt.tai_khoan_id)}
            className="text-sm text-primary-dark hover:underline"
          >
            Mở tài khoản
          </Link>
        </div>
        <NhanBadge bo={TRANG_THAI_XAC_MINH} value={pt.trang_thai_xac_minh} />
      </div>
      <QuyetDinhGanNhat pt={pt} />
      <DescriptionList
        items={[
          { label: 'Họ tên', value: pt.ho_ten },
          { label: 'Email', value: pt.email },
          { label: 'Khu vực', value: pt.khu_vuc },
          { label: 'Chuyên môn', value: pt.chuyen_mon.join(', ') },
          {
            label: 'Kinh nghiệm',
            value: pt.so_nam_kinh_nghiem === null ? null : `${pt.so_nam_kinh_nghiem} năm`,
          },
          {
            label: 'Hình thức',
            value: pt.hinh_thuc_huan_luyen && HINH_THUC.get(pt.hinh_thuc_huan_luyen).label,
          },
          { label: 'Giới thiệu', value: pt.gioi_thieu },
          { label: 'Gửi lúc', value: formatDateTime(pt.ngay_gui) },
          ...(pt.ngay_xac_minh
            ? [
                {
                  label: 'Quyết định gần nhất',
                  value: `${formatDateTime(pt.ngay_xac_minh)}, ${pt.nguoi_xac_minh?.ten ?? 'không rõ Admin'}`,
                },
              ]
            : []),
        ]}
      />
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-medium">Chứng chỉ</h3>
        <DanhSachChungChi chungChis={pt.chung_chi} />
      </section>
      <ThaoTacPt pt={pt} />
    </Card>
  );
}

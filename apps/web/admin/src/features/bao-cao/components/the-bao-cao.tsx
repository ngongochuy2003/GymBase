import { formatDateTime, formatRelative } from '@gymbase/web-shared/lib';
import { Badge, Card } from '@gymbase/web-shared/ui';
import { NguoiDungLink } from '@/core/components/nguoi-dung-link';
import { NhanBadge } from '@/core/components/nhan-badge';
import { TRANG_THAI_BAO_CAO } from '@/core/nhan-chung';
import { BIEN_PHAP, conMo, LY_DO_BAO_CAO } from '../config/nhan-bao-cao';
import type { BaoCao } from '../types';
import { NoiDungBiBaoCao } from './noi-dung-bi-bao-cao';
import { XuLyBaoCao } from './xu-ly-bao-cao';

function KetQua({ baoCao }: { baoCao: BaoCao }) {
  return (
    <p className="text-sm text-muted-foreground">
      {baoCao.bien_phap && `Biện pháp: ${BIEN_PHAP.get(baoCao.bien_phap).label}. `}
      {baoCao.nguoi_xu_ly?.ten ?? 'Admin'} xử lý lúc {formatDateTime(baoCao.ngay_xu_ly)}
      {baoCao.ghi_chu_xu_ly && `: ${baoCao.ghi_chu_xu_ly}`}
    </p>
  );
}

export function TheBaoCao({ baoCao }: { baoCao: BaoCao }) {
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold">{LY_DO_BAO_CAO.get(baoCao.ly_do).label}</span>
        <NhanBadge bo={TRANG_THAI_BAO_CAO} value={baoCao.trang_thai} />
        {baoCao.muc_do_nghiem_trong && <Badge variant="destructive">Nghiêm trọng</Badge>}
        <span className="text-muted-foreground sm:ml-auto">
          <NguoiDungLink nguoi={baoCao.nguoi_bao_cao} /> báo cáo {formatRelative(baoCao.ngay_tao)}
        </span>
      </div>
      {baoCao.mo_ta && <p className="whitespace-pre-wrap break-words text-sm">{baoCao.mo_ta}</p>}
      <NoiDungBiBaoCao baoCao={baoCao} />
      {conMo(baoCao.trang_thai) ? <XuLyBaoCao baoCao={baoCao} /> : <KetQua baoCao={baoCao} />}
    </Card>
  );
}

import { formatRelative } from '@gymbase/web-shared/lib';
import { Badge, Card } from '@gymbase/web-shared/ui';
import { FileText, Image, Lock, Play } from 'lucide-react';
import { MUC_DICH } from '@/core/nhan-chung';
import { hienDiem, laAnh, laVideo } from '../config/nhan-tep';
import type { MucHangCho } from '../types';

const chonIcon = (loaiMime: string) =>
  laVideo(loaiMime) ? Play : laAnh(loaiMime) ? Image : FileText;

/** Một tệp trong hàng chờ. Không tải ảnh ở đây: chỉ khi Admin bấm mới lấy bản xem trước. */
export function TheTep({ tep, onXem }: { tep: MucHangCho; onXem(): void }) {
  const Icon = chonIcon(tep.loai_mime);
  return (
    <Card className="overflow-hidden transition-shadow hover:shadow-md">
      <button
        type="button"
        onClick={onXem}
        className="flex w-full flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <span className="flex h-28 w-full items-center justify-center gap-2 bg-info-strong text-sm font-medium text-white">
          <Icon className="size-5" aria-hidden />
          Bấm để xem
        </span>
        <span className="flex w-full flex-col gap-2 p-4 text-sm">
          <span className="flex items-center justify-between gap-2">
            <span className="truncate font-medium">
              {tep.nguoi_tai_len_ten ?? 'Tài khoản không còn'}
            </span>
            {tep.che_do_truy_cap === 'rieng_tu' && (
              <Lock className="size-4 shrink-0 text-muted-foreground" aria-label="Riêng tư" />
            )}
          </span>
          <span className="text-muted-foreground">
            {tep.muc_dich ? MUC_DICH.get(tep.muc_dich).label : 'Tệp'},{' '}
            {formatRelative(tep.ngay_tao)}
          </span>
          <span className="flex flex-wrap gap-2">
            {tep.diem_toi_da !== null && (
              <Badge variant={tep.muc_uu_tien === 'high' ? 'destructive' : 'warning'}>
                Điểm AI {hienDiem(tep.diem_toi_da)}
              </Badge>
            )}
            {tep.co_khieu_nai_mo && <Badge variant="info">Có khiếu nại</Badge>}
          </span>
        </span>
      </button>
    </Card>
  );
}

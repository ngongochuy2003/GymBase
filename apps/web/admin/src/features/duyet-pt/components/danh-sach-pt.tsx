import { Avatar } from '@gymbase/web-shared/components';
import { cn, formatRelative } from '@gymbase/web-shared/lib';
import { Badge } from '@gymbase/web-shared/ui';
import type { HoSoPt } from '../types';

const moTa = (pt: HoSoPt) =>
  [pt.khu_vuc, pt.so_nam_kinh_nghiem !== null && `${pt.so_nam_kinh_nghiem} năm kinh nghiệm`]
    .filter(Boolean)
    .join(', ');

type Props = { pts: readonly HoSoPt[]; dangChon: string; onChon(taiKhoanId: string): void };

export function DanhSachPt({ pts, dangChon, onChon }: Props) {
  return (
    <ul className="divide-y divide-border">
      {pts.map((pt) => (
        <li key={pt.tai_khoan_id}>
          <button
            type="button"
            aria-current={pt.tai_khoan_id === dangChon}
            onClick={() => onChon(pt.tai_khoan_id)}
            className={cn(
              'flex w-full items-center gap-3 px-4 py-3 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
              pt.tai_khoan_id === dangChon ? 'bg-primary/10' : 'hover:bg-accent',
            )}
          >
            <Avatar name={pt.ten_hien_thi} src={pt.anh_dai_dien_url} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{pt.ten_hien_thi}</span>
              <span className="block truncate text-muted-foreground">
                {moTa(pt) || 'Chưa ghi khu vực, kinh nghiệm'}
              </span>
              <span className="block text-muted-foreground">Gửi {formatRelative(pt.ngay_gui)}</span>
            </span>
            {pt.so_chung_chi === 0 && <Badge variant="destructive">Thiếu chứng chỉ</Badge>}
          </button>
        </li>
      ))}
    </ul>
  );
}

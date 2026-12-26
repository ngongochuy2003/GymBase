import { formatRelative } from '@gymbase/web-shared/lib';
import { Badge } from '@gymbase/web-shared/ui';
import { BellRing } from 'lucide-react';
import { Link } from 'react-router';
import type { ViecUuTien } from '../types';
import { TheTongQuan } from './the-tong-quan';

const HIEN_THI: Record<ViecUuTien['loai'], { moTa: string; nhan: string; to(id: string): string }> =
  {
    pt: { moTa: 'Gửi hồ sơ PT', nhan: 'Duyệt PT', to: (id) => `/duyet-pt?chon=${id}` },
    bao_cao: { moTa: 'Gửi báo cáo vi phạm', nhan: 'Báo cáo', to: () => '/bao-cao' },
    khieu_nai: {
      moTa: 'Khiếu nại ảnh, video bị từ chối',
      nhan: 'Khiếu nại',
      to: (id) => `/kiem-duyet?xem=${id}`,
    },
  };

/** Các việc nên làm trước: nghiêm trọng lên đầu, rồi tới việc chờ lâu nhất. */
export function DanhSachViecUuTien({ viecs }: { viecs: readonly ViecUuTien[] }) {
  return (
    <TheTongQuan tieuDe="Cần xử lý trước" icon={BellRing} tone="orange">
      {viecs.length === 0 ? (
        <p className="text-sm text-muted-foreground">Không còn việc nào đang chờ.</p>
      ) : (
        <ul className="-my-2 divide-y divide-border">
          {viecs.map((viec) => {
            const { moTa, nhan, to } = HIEN_THI[viec.loai];
            return (
              <li key={`${viec.loai}-${viec.id}`}>
                <Link
                  to={to(viec.id)}
                  className="-mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-3 text-sm hover:bg-section/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {viec.nguoi?.ten ?? 'Tài khoản không còn'}
                    </span>
                    <span className="text-muted-foreground">
                      {moTa}, {formatRelative(viec.tu_luc)}
                    </span>
                  </span>
                  <Badge
                    className="shrink-0"
                    variant={viec.nghiem_trong ? 'destructive' : 'warning'}
                  >
                    {viec.nghiem_trong ? 'Nghiêm trọng' : nhan}
                  </Badge>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </TheTongQuan>
  );
}

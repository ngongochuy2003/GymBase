import { useSession } from '@gymbase/web-shared/auth';
import { formatNumber } from '@gymbase/web-shared/lib';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import anhPhongTap from '@/assets/phong-tap.jpg';
import type { ViecCho } from '@/features/viec-cho';

const LOAI_VIEC: readonly { nhan: string; to: string; dem(viecCho: ViecCho): number }[] = [
  { nhan: 'PT chờ duyệt', to: '/duyet-pt', dem: (v) => v.pt_cho_duyet },
  { nhan: 'Ảnh, video cần xem', to: '/kiem-duyet', dem: (v) => v.kiem_duyet },
  { nhan: 'Báo cáo vi phạm', to: '/bao-cao', dem: (v) => v.bao_cao },
];

const loiNhan = (tong: number) =>
  tong ? `Có ${formatNumber(tong)} việc đang chờ xử lý.` : 'Không còn việc nào đang chờ.';

/** Đầu trang tổng quan: lời chào trên ảnh phòng tập và các việc đang chờ, bấm để mở. */
export function LoiChao({ viecCho }: { viecCho: ViecCho }) {
  const { user } = useSession();
  return (
    <section className="relative isolate overflow-hidden rounded-xl p-6 text-white sm:p-8">
      <img
        src={anhPhongTap}
        alt=""
        className="absolute inset-0 -z-20 size-full object-cover object-[50%_22%]"
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-r from-sidebar via-sidebar/85 to-sidebar/30"
      />
      <h1 className="text-2xl font-semibold">Chào {user?.ho_ten}</h1>
      <p className="mt-1 text-sidebar-foreground">{loiNhan(viecCho.tong)}</p>
      <ul className="mt-5 flex flex-wrap gap-3">
        {LOAI_VIEC.map(({ nhan, to, dem }) => (
          <li key={to}>
            <Link
              to={to}
              className="flex min-h-11 items-center gap-3 rounded-lg bg-white/15 px-4 text-sm backdrop-blur-sm transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight"
            >
              <span className="text-lg font-semibold text-highlight">
                {formatNumber(dem(viecCho))}
              </span>
              {nhan}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

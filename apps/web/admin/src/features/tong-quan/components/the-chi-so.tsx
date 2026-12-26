import { cn, formatNumber } from '@gymbase/web-shared/lib';
import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router';

type Props = {
  nhan: string;
  giaTri: number;
  ghiChu: string;
  icon: LucideIcon;
  /** Lớp màu nền; chữ trên thẻ luôn trắng. */
  mau: string;
  to: string;
};

/** Thẻ số liệu lớn ở đầu trang; bấm để sang màn quản lý tương ứng. */
export function TheChiSo({ nhan, giaTri, ghiChu, icon: Icon, mau, to }: Props) {
  return (
    <Link
      to={to}
      className={cn(
        'flex flex-col gap-1 rounded-xl p-5 text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        mau,
      )}
    >
      <span className="flex items-center justify-between text-sm font-medium">
        {nhan}
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="text-4xl font-semibold leading-tight">{formatNumber(giaTri)}</span>
      <span className="text-sm">{ghiChu}</span>
    </Link>
  );
}

import { formatNumber, type Tone } from '@gymbase/web-shared/lib';
import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router';

type Props = {
  nhan: string;
  giaTri: number;
  ghiChu: string;
  icon: LucideIcon;
  tone: Tone;
  to: string;
};

/** Thẻ số liệu lớn ở đầu trang; bấm để sang màn quản lý tương ứng. */
export function TheChiSo({ nhan, giaTri, ghiChu, icon: Icon, tone, to }: Props) {
  return (
    <Link
      to={to}
      data-tone={tone}
      className="flex flex-col gap-1 rounded-xl bg-section p-5 text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <span className="flex items-center justify-between text-sm font-medium">
        {nhan}
        <span className="flex size-9 items-center justify-center rounded-lg bg-white/20">
          <Icon className="size-5" aria-hidden />
        </span>
      </span>
      <span className="text-4xl font-semibold leading-tight">{formatNumber(giaTri)}</span>
      <span className="text-sm">{ghiChu}</span>
    </Link>
  );
}

import type { Tone } from '@gymbase/web-shared/lib';
import { Card } from '@gymbase/web-shared/ui';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

type Props = {
  tieuDe: string;
  moTa?: string;
  icon: LucideIcon;
  tone: Tone;
  /** Màn quản lý chi tiết của phần này. */
  xemThem?: { to: string; label: string };
  children: ReactNode;
};

/** Khung của một khối trên trang tổng quan. */
export function TheTongQuan({ tieuDe, moTa, icon: Icon, tone, xemThem, children }: Props) {
  return (
    <Card data-tone={tone} className="flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-section/15 text-section">
            <Icon className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="font-semibold">{tieuDe}</h2>
            {moTa && <p className="text-sm text-muted-foreground">{moTa}</p>}
          </div>
        </div>
        {xemThem && (
          <Link
            to={xemThem.to}
            className="shrink-0 rounded-sm text-sm font-medium text-section hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {xemThem.label}
          </Link>
        )}
      </div>
      {children}
    </Card>
  );
}

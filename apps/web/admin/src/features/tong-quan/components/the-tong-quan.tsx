import { Card } from '@gymbase/web-shared/ui';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

type Props = {
  tieuDe: string;
  moTa?: string;
  /** Màn quản lý chi tiết của phần này. */
  xemThem?: { to: string; label: string };
  children: ReactNode;
};

/** Khung của một khối trên trang tổng quan. */
export function TheTongQuan({ tieuDe, moTa, xemThem, children }: Props) {
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{tieuDe}</h2>
          {moTa && <p className="text-sm text-muted-foreground">{moTa}</p>}
        </div>
        {xemThem && (
          <Link
            to={xemThem.to}
            className="shrink-0 rounded-sm text-sm font-medium text-primary-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {xemThem.label}
          </Link>
        )}
      </div>
      {children}
    </Card>
  );
}

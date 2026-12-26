import { formatNumber } from '@gymbase/web-shared/lib';
import type { ReactNode } from 'react';

export type DongThanhNgang = { key: string; nhan: ReactNode; giaTri: number; ghiChu?: string };

type Props = {
  dong: readonly DongThanhNgang[];
  /** Mẫu số của phần trăm và độ dài thanh; bỏ trống thì thanh dài nhất là nhóm lớn nhất. */
  tong?: number;
  khiTrong: string;
};

const PHAN_TRAM = 100;

/** So sánh vài nhóm bằng thanh ngang, mỗi thanh có sẵn nhãn và số nên không cần chú giải. */
export function ThanhNgang({ dong, tong, khiTrong }: Props) {
  if (!dong.length) return <p className="text-sm text-muted-foreground">{khiTrong}</p>;
  const mocDoDai = tong || Math.max(1, ...dong.map(({ giaTri }) => giaTri));
  return (
    <ul className="flex flex-col gap-3.5">
      {dong.map(({ key, nhan, giaTri, ghiChu }) => (
        <li key={key} className="flex flex-col gap-1.5 text-sm">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0">
              {nhan}
              {ghiChu && <span className="ml-2 text-xs text-warning-strong">{ghiChu}</span>}
            </span>
            <span className="shrink-0">
              <span className="font-semibold">{formatNumber(giaTri)}</span>
              {tong ? (
                <span className="ml-1.5 text-muted-foreground">
                  {Math.round((giaTri / tong) * PHAN_TRAM)}%
                </span>
              ) : null}
            </span>
          </div>
          <div aria-hidden className="h-2 rounded-r bg-muted">
            <div
              className="h-full rounded-r bg-chart-1"
              style={{ width: `${(giaTri / mocDoDai) * PHAN_TRAM}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

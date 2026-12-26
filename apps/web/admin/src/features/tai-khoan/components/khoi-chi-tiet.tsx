import { Card } from '@gymbase/web-shared/ui';
import type { ReactNode } from 'react';

type Props = { tieuDe: string; hanhDong?: ReactNode; children: ReactNode };

/** Một khối của màn chi tiết: tiêu đề, thao tác bên phải và nội dung. */
export function KhoiChiTiet({ tieuDe, hanhDong, children }: Props) {
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex min-h-8 items-center justify-between gap-3">
        <h2 className="font-semibold">{tieuDe}</h2>
        {hanhDong}
      </div>
      {children}
    </Card>
  );
}

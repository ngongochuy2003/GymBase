import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

export type DescriptionItem = { label: string; value: ReactNode };

const EMPTY = '—';
const isEmpty = (value: ReactNode) => value === null || value === undefined || value === '';

/** Danh sách nhãn và giá trị của một màn chi tiết; giá trị trống hiện dấu gạch. */
export function DescriptionList({
  items,
  className,
}: {
  items: readonly DescriptionItem[];
  className?: string;
}) {
  return (
    <dl className={cn('grid gap-x-4 gap-y-3 text-sm sm:grid-cols-[10rem_1fr]', className)}>
      {items.map(({ label, value }) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="text-foreground min-w-0 break-words font-medium">
            {isEmpty(value) ? EMPTY : value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

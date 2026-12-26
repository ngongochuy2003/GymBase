import type { ReactNode } from 'react';
import { usePageIcon } from './page-section';

type Props = { title: string; description?: string; actions?: ReactNode };

/** Đầu trang trên dải màu của khu đang mở. */
export function PageHeader({ title, description, actions }: Props) {
  const Icon = usePageIcon();
  return (
    <div className="border-section/20 from-section/20 to-section/5 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-gradient-to-r p-4">
      <div className="flex min-w-0 items-center gap-4">
        {Icon && (
          <span className="bg-section flex size-11 shrink-0 items-center justify-center rounded-lg text-white">
            <Icon className="size-5" aria-hidden />
          </span>
        )}
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-foreground text-2xl font-semibold">{title}</h1>
          {description && <p className="text-foreground/80 text-sm">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

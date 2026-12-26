import { cn } from '../lib/cn';
import { formatNumber } from '../lib/format';

export type FilterTab = { value: string; label: string; count?: number };

type Props = {
  /** Tên nhóm cho trình đọc màn hình, ví dụ "Lọc theo trạng thái". */
  label: string;
  tabs: readonly FilterTab[];
  value: string;
  onChange(value: string): void;
};

/** Hàng nút lọc một lựa chọn, dùng khi có ít giá trị và người dùng đổi qua lại liên tục. */
export function FilterTabs({ label, tabs, value, onChange }: Props) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              'focus-visible:ring-ring inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2',
              active
                ? 'border-section bg-section text-white'
                : 'border-border bg-card text-foreground hover:border-section/40 hover:bg-section/10',
            )}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span
                className={cn(
                  'rounded-full px-2 text-xs',
                  active ? 'bg-white/20' : 'bg-muted text-muted-foreground',
                )}
              >
                {formatNumber(tab.count)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

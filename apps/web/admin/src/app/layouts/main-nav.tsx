import { formatNumber } from '@gymbase/web-shared/lib';
import { useViecCho } from '@/features/viec-cho';
import { NAV_GROUPS } from '../navigation';
import { NavRow } from './nav-row';

const MAX_BADGE = 99;

function NavBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="ml-auto rounded-full bg-highlight px-2 py-0.5 text-xs font-semibold tabular-nums text-highlight-foreground">
      {count > MAX_BADGE ? `${MAX_BADGE}+` : count}
      <span className="sr-only"> việc đang chờ, tổng {formatNumber(count)}</span>
    </span>
  );
}

/** Menu chia nhóm, kèm số việc đang chờ ở từng màn. */
export function MainNav({ onNavigate }: { onNavigate?(): void }) {
  const { data: viecCho } = useViecCho();
  return (
    <nav aria-label="Menu chính" className="flex flex-col gap-3">
      {NAV_GROUPS.map((group, index) => (
        <div key={group.label ?? index} className="flex flex-col gap-0.5">
          {group.label && <p className="px-2 pb-0.5 text-xs text-sidebar-muted">{group.label}</p>}
          {group.items.map((item) => (
            <NavRow key={item.path} section={item} onNavigate={onNavigate}>
              <NavBadge count={viecCho && item.badge ? item.badge(viecCho) : 0} />
            </NavRow>
          ))}
        </div>
      ))}
    </nav>
  );
}

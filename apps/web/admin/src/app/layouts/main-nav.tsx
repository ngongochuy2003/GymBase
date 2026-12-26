import { cn, formatNumber } from '@gymbase/web-shared/lib';
import { NavLink } from 'react-router';
import { useViecCho } from '@/features/viec-cho';
import { NAV_GROUPS, type NavItem } from '../navigation';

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

function NavRow({
  item,
  count,
  onNavigate,
}: {
  item: NavItem;
  count: number;
  onNavigate?(): void;
}) {
  const { path, label, icon: Icon } = item;
  return (
    <NavLink
      to={path}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex min-h-9 items-center gap-3 rounded-lg px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight',
          isActive ? 'bg-primary font-semibold text-white' : 'hover:bg-white/10 hover:text-white',
        )
      }
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      {label}
      <NavBadge count={count} />
    </NavLink>
  );
}

/** Menu chia nhóm, kèm số việc đang chờ ở từng màn. */
export function MainNav({ onNavigate }: { onNavigate?(): void }) {
  const { data: viecCho } = useViecCho();
  return (
    <nav aria-label="Menu chính" className="flex flex-col gap-3">
      {NAV_GROUPS.map((group, index) => (
        <div key={group.label ?? index} className="flex flex-col gap-0.5">
          {group.label && <p className="px-3 text-xs text-sidebar-muted">{group.label}</p>}
          {group.items.map((item) => (
            <NavRow
              key={item.path}
              item={item}
              count={viecCho && item.badge ? item.badge(viecCho) : 0}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      ))}
    </nav>
  );
}

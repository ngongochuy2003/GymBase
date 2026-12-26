import { cn } from '@gymbase/web-shared/lib';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import type { NavSection } from '../navigation';

const ROW_CLASS =
  'group flex min-h-10 w-full items-center gap-3 rounded-lg px-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight disabled:opacity-60';
const ACTIVE_CLASS = 'bg-section font-semibold text-white';
const IDLE_CLASS = 'hover:bg-section/50 hover:text-white';

/** Biểu tượng trong ô màu của mục; ô mờ đi khi cả dòng đã mang màu đó. */
function NavIcon({ icon: Icon, spin }: { icon: LucideIcon; spin?: boolean }) {
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-section text-white transition-colors group-aria-[current=page]:bg-white/20">
      <Icon className={cn('size-4', spin && 'animate-spin')} aria-hidden />
    </span>
  );
}

type LinkProps = { section: NavSection; onNavigate?(): void; children?: ReactNode };

export function NavRow({ section, onNavigate, children }: LinkProps) {
  const { path, label, icon, tone } = section;
  return (
    <NavLink
      to={path}
      data-tone={tone}
      onClick={onNavigate}
      className={({ isActive }) => cn(ROW_CLASS, isActive ? ACTIVE_CLASS : IDLE_CLASS)}
    >
      <NavIcon icon={icon} />
      {label}
      {children}
    </NavLink>
  );
}

type ActionProps = {
  icon: LucideIcon;
  label: string;
  /** Đang xử lý: khóa nút và xoay biểu tượng. */
  busy: boolean;
  onClick(): void;
};

/** Dòng menu làm một việc thay vì mở trang. */
export function NavAction({ icon, label, busy, onClick }: ActionProps) {
  return (
    <button type="button" className={cn(ROW_CLASS, IDLE_CLASS)} disabled={busy} onClick={onClick}>
      <NavIcon icon={icon} spin={busy} />
      {label}
    </button>
  );
}

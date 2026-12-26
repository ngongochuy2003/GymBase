import { useSession } from '@gymbase/web-shared/auth';
import { Avatar } from '@gymbase/web-shared/components';
import { cn } from '@gymbase/web-shared/lib';
import { Loader2, LockKeyhole, LogOut } from 'lucide-react';
import { useState } from 'react';
import { NavLink } from 'react-router';
import { SECURITY_PATH } from '../navigation';

const ITEM_CLASS =
  'flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight disabled:opacity-60';

/** Khu của Admin đang đăng nhập ở cuối menu. */
export function UserMenu({ onNavigate }: { onNavigate?(): void }) {
  const { user, signOut } = useSession();
  const [signingOut, setSigningOut] = useState(false);
  if (!user) return null;

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
  };

  return (
    <div className="flex flex-col gap-1 border-t border-white/10 pt-4">
      <div className="flex items-center gap-3 px-3 pb-2">
        <Avatar name={user.ho_ten} className="size-9" />
        <div className="min-w-0 text-sm">
          <p className="truncate font-medium text-white">{user.ho_ten}</p>
          <p className="truncate text-xs text-sidebar-muted">{user.email}</p>
        </div>
      </div>
      <NavLink
        to={SECURITY_PATH}
        onClick={onNavigate}
        className={({ isActive }) =>
          cn(ITEM_CLASS, isActive && 'bg-primary font-semibold text-white')
        }
      >
        <LockKeyhole className="size-4" aria-hidden />
        Bảo mật
      </NavLink>
      <button type="button" className={ITEM_CLASS} disabled={signingOut} onClick={handleSignOut}>
        {signingOut ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <LogOut className="size-4" aria-hidden />
        )}
        Đăng xuất
      </button>
    </div>
  );
}

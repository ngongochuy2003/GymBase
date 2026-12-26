import { useSession } from '@gymbase/web-shared/auth';
import { Avatar } from '@gymbase/web-shared/components';
import { Loader2, LogOut } from 'lucide-react';
import { useState } from 'react';
import { SECURITY_SECTION } from '../navigation';
import { NavAction, NavRow } from './nav-row';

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
    <div className="flex flex-col gap-0.5 border-t border-white/10 pt-4">
      <div className="flex items-center gap-3 px-2 pb-2">
        <Avatar name={user.ho_ten} className="size-9" />
        <div className="min-w-0 text-sm">
          <p className="truncate font-medium text-white">{user.ho_ten}</p>
          <p className="truncate text-xs text-sidebar-muted">{user.email}</p>
        </div>
      </div>
      <NavRow section={SECURITY_SECTION} onNavigate={onNavigate} />
      <NavAction
        icon={signingOut ? Loader2 : LogOut}
        label="Đăng xuất"
        busy={signingOut}
        onClick={handleSignOut}
      />
    </div>
  );
}

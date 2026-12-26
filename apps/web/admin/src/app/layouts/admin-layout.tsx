import { useSession } from '@gymbase/web-shared/auth';
import { cn } from '@gymbase/web-shared/lib';
import { Button } from '@gymbase/web-shared/ui';
import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { NAV_ITEMS } from '../navigation';

function MainNav() {
  return (
    <nav aria-label="Menu chính" className="flex gap-1 overflow-x-auto md:flex-col">
      {NAV_ITEMS.map(({ path, label, icon: Icon }) => (
        <NavLink
          key={path}
          to={path}
          className={({ isActive }) =>
            cn(
              'flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isActive
                ? 'bg-primary/10 text-primary-dark'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground',
            )
          }
        >
          <Icon className="size-4" aria-hidden />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

function UserMenu() {
  const { user, signOut } = useSession();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
  };

  return (
    <div className="flex items-center gap-3">
      <span className="hidden text-sm text-muted-foreground sm:inline">{user?.ho_ten}</span>
      <Button variant="outline" size="sm" loading={signingOut} onClick={handleSignOut}>
        <LogOut aria-hidden />
        Đăng xuất
      </Button>
    </div>
  );
}

/** Khung của các màn đã đăng nhập: menu bên trái (trên màn hẹp chuyển lên trên), nội dung bên phải. */
export function AdminLayout() {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex flex-col gap-4 border-b border-border bg-card p-4 md:w-60 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between">
          <span className="text-lg font-semibold text-primary-dark">GymBase Quản trị</span>
          <div className="md:hidden">
            <UserMenu />
          </div>
        </div>
        <MainNav />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="hidden items-center justify-end border-b border-border bg-card px-6 py-3 md:flex">
          <UserMenu />
        </header>
        <main className="flex-1 p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

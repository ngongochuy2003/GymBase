import { PageSection } from '@gymbase/web-shared/components';
import { cn } from '@gymbase/web-shared/lib';
import { Dialog, DialogContent, DialogTitle } from '@gymbase/web-shared/ui';
import { Menu } from 'lucide-react';
import { useState } from 'react';
import { Outlet, useLocation, useNavigation } from 'react-router';
import { Logo } from '@/core/components/logo';
import { sectionOf } from '../navigation';
import { MainNav } from './main-nav';
import { UserMenu } from './user-menu';

function Sidebar({ onNavigate }: { onNavigate?(): void }) {
  return (
    <>
      <MainNav onNavigate={onNavigate} />
      <UserMenu onNavigate={onNavigate} />
    </>
  );
}

/** Màn hẹp: thanh trên cùng với nút mở menu trượt từ trái. */
function MobileBar() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 flex items-center justify-between bg-sidebar px-4 py-3 md:hidden">
      <Logo />
      <button
        type="button"
        aria-label="Mở menu"
        className="rounded-md p-2 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight"
        onClick={() => setOpen(true)}
      >
        <Menu className="size-5" aria-hidden />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          aria-describedby={undefined}
          // Mặc định tiêu điểm rơi vào nút đầu tiên, ở menu này là "Đăng xuất".
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
          className="left-0 top-0 flex h-full max-h-none w-72 max-w-[85vw] translate-x-0 translate-y-0 flex-col justify-between gap-6 rounded-none border-0 bg-gradient-to-b from-sidebar to-sidebar-end px-3 pt-12 text-sidebar-foreground [color-scheme:dark] [scrollbar-width:thin]"
        >
          <DialogTitle className="sr-only">Menu</DialogTitle>
          <Sidebar onNavigate={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </header>
  );
}

/** Khung của các màn đã đăng nhập: menu bên trái, nội dung bên phải mang màu của khu đang mở. */
export function AdminLayout() {
  const isLoading = useNavigation().state !== 'idle';
  const section = sectionOf(useLocation().pathname);
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <MobileBar />
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col justify-between gap-5 overflow-y-auto bg-gradient-to-b from-sidebar to-sidebar-end px-3 py-4 text-sidebar-foreground [color-scheme:dark] [scrollbar-width:thin] md:flex">
        <div className="flex flex-col gap-4">
          <Logo className="px-2" />
          <MainNav />
        </div>
        <UserMenu />
      </aside>
      <PageSection
        icon={section?.icon}
        tone={section?.tone}
        aria-busy={isLoading}
        className={cn('min-w-0 flex-1 p-4 md:p-6', isLoading && 'opacity-60 transition-opacity')}
      >
        <div className="mx-auto max-w-7xl">
          <Outlet />
        </div>
      </PageSection>
    </div>
  );
}

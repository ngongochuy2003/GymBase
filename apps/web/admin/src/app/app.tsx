import { SessionProvider, useSession } from '@gymbase/web-shared/auth';
import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import { RouterProvider } from 'react-router';
import { Toaster } from 'sonner';
import { queryClient } from '@/core/query-client';
import { authRuntime, canAccessAdmin } from '@/core/runtime';
import { router } from './router';

/** Hết phiên thì xóa dữ liệu đã tải, để người đăng nhập sau trên cùng máy không thấy dữ liệu của người trước. */
function ClearCacheOnSignOut() {
  const { status } = useSession();
  useEffect(() => {
    if (status === 'guest') queryClient.clear();
  }, [status]);
  return null;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider
        runtime={authRuntime}
        canAccess={canAccessAdmin}
        accessDeniedMessage="Tài khoản này không có quyền quản trị."
      >
        <ClearCacheOnSignOut />
        <RouterProvider router={router} />
        <Toaster position="top-right" richColors closeButton />
      </SessionProvider>
    </QueryClientProvider>
  );
}

import { Card } from '@gymbase/web-shared/ui';
import { Outlet } from 'react-router';

/** Khung của các màn chưa đăng nhập: một thẻ ở giữa màn hình. */
export function AuthLayout() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm p-6">
        <Outlet />
      </Card>
    </main>
  );
}

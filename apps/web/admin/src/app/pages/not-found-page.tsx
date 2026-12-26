import { Button } from '@gymbase/web-shared/ui';
import { Link } from 'react-router';
import { HOME_PATH } from '../navigation';

export function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold">Không tìm thấy trang</h1>
      <p className="text-sm text-muted-foreground">Đường dẫn không tồn tại hoặc đã được đổi.</p>
      <Button asChild>
        <Link to={HOME_PATH}>Về trang chính</Link>
      </Button>
    </main>
  );
}

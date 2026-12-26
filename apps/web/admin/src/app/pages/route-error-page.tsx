import { Button } from '@gymbase/web-shared/ui';

/** Hiện khi một trang ném lỗi lúc tải hoặc lúc vẽ; không lộ chi tiết lỗi ra màn hình. */
export function RouteErrorPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold">Có lỗi xảy ra</h1>
      <p className="text-sm text-muted-foreground">Trang không tải được. Vui lòng thử lại.</p>
      <Button onClick={() => window.location.reload()}>Tải lại trang</Button>
    </main>
  );
}

import { AlertCircle, Loader2 } from 'lucide-react';
import { toApiError } from '../api/api-error';
import { cn } from '../lib/cn';
import { Button } from '../ui/button';

export function LoadingView({
  className,
  label = 'Đang tải…',
}: {
  className?: string;
  label?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        'text-muted-foreground flex items-center justify-center gap-2 p-8 text-sm',
        className,
      )}
    >
      <Loader2 className="size-4 animate-spin" aria-hidden />
      {label}
    </div>
  );
}

/** Phủ kín màn hình, dùng khi khôi phục phiên hoặc tải một trang. */
export function FullPageLoading() {
  return <LoadingView className="min-h-screen" />;
}

export function EmptyView({ message }: { message: string }) {
  return <p className="text-muted-foreground p-8 text-center text-sm">{message}</p>;
}

/** Hiện câu lỗi của API (đã viết cho người dùng) và nút thử lại. */
export function ErrorView({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 p-8 text-center text-sm">
      <AlertCircle className="text-destructive size-5" aria-hidden />
      <p className="text-foreground">{toApiError(error).message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Thử lại
        </Button>
      )}
    </div>
  );
}

/** Dòng lỗi chung ở đầu form, cho lỗi không gắn được vào ô nhập nào. */
export function FormAlert({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="bg-destructive/10 text-destructive-strong rounded-md px-3 py-2 text-sm"
    >
      {message}
    </p>
  );
}

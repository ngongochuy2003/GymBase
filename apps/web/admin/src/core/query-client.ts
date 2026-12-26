import { ApiError } from '@gymbase/web-shared/api';
import { QueryClient } from '@tanstack/react-query';

const MAX_RETRIES = 2;

/** Lỗi 4xx là do request (sai dữ liệu, không có quyền): gửi lại cũng vậy, nên chỉ thử lại lỗi mạng và 5xx. */
const shouldRetry = (failureCount: number, error: unknown) => {
  const isClientError =
    error instanceof ApiError && error.status !== undefined && error.status < 500;
  return !isClientError && failureCount < MAX_RETRIES;
};

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: shouldRetry, staleTime: 30_000, refetchOnWindowFocus: false },
  },
});

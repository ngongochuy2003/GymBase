import { ApiError } from '@gymbase/web-shared/api';
import { MutationCache, QueryClient } from '@tanstack/react-query';

const MAX_RETRIES = 2;

/** Dữ liệu tổng hợp từ mọi thao tác của Admin: số việc đang chờ, tổng quan và nhật ký. */
export const TONG_QUAN_KEY = 'tong-quan';
export const NHAT_KY_KEY = 'nhat-ky';

/** Lỗi 4xx là do request (sai dữ liệu, không có quyền): gửi lại cũng vậy, nên chỉ thử lại lỗi mạng và 5xx. */
const shouldRetry = (failureCount: number, error: unknown) => {
  const isClientError =
    error instanceof ApiError && error.status !== undefined && error.status < 500;
  return !isClientError && failureCount < MAX_RETRIES;
};

export const queryClient: QueryClient = new QueryClient({
  // Thao tác nào cũng có thể đổi số việc chờ và luôn sinh nhật ký, nên làm mới ở một chỗ này.
  mutationCache: new MutationCache({
    onSuccess: () => {
      for (const key of [TONG_QUAN_KEY, NHAT_KY_KEY])
        void queryClient.invalidateQueries({ queryKey: [key] });
    },
  }),
  defaultOptions: {
    queries: { retry: shouldRetry, staleTime: 30_000, refetchOnWindowFocus: false },
  },
});

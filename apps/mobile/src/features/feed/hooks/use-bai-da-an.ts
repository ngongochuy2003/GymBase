import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useOptionalSession } from '@/core/auth/session';

/**
 * Id các bài đã ẩn trong phiên (không quan tâm, đã xóa, đã báo cáo). Để trong cache nên ẩn ở màn chi tiết thì bảng tin và kết
 * quả tìm kiếm cũng ẩn theo. Nhớ riêng theo tài khoản.
 */
export function useBaiDaAn() {
  const queryClient = useQueryClient();
  const taiKhoanId = useOptionalSession()?.user?.id ?? '';
  const { data: daAn } = useQuery<readonly string[]>({
    queryKey: ['bai-viet-da-an', taiKhoanId],
    queryFn: () => [],
    initialData: [],
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const anBai = useCallback(
    (postId: string) =>
      queryClient.setQueryData<readonly string[]>(['bai-viet-da-an', taiKhoanId], (cu = []) =>
        cu.includes(postId) ? cu : [...cu, postId],
      ),
    [queryClient, taiKhoanId],
  );

  return { daAn, anBai };
}

import { useInfiniteQuery } from '@tanstack/react-query';
import { timPtApi } from '../api/tim-pt-api';
import type { TimPtParams } from '../types';

/** Danh sách PT khớp bộ lọc, tải thêm từng trang; `total` là tổng số PT khớp ở server. */
export function useTimPt(params: Omit<TimPtParams, 'page'>) {
  const { data, ...query } = useInfiniteQuery({
    queryKey: ['tim-pt', params],
    queryFn: ({ pageParam }) => timPtApi.tim({ ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: ({ meta }) => (meta.page < meta.total_page ? meta.page + 1 : undefined),
  });
  return {
    ...query,
    // Thứ hạng đổi giữa hai lần tải thì một PT có thể nằm ở cả hai trang: giữ một.
    pts: [
      ...new Map(data?.pages.flatMap((t) => t.data).map((pt) => [pt.tai_khoan_id, pt])).values(),
    ],
    total: data?.pages[0]?.meta.total ?? 0,
  };
}

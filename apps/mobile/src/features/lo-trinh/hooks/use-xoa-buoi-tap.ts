import { useMutation, useQueryClient } from '@tanstack/react-query';
import { loTrinhApi, type BuoiLichTapDto } from '../api/lo-trinh-api';

/** Xóa một buổi tập từ lịch của PT; xong (hoặc khi lịch đã đổi ở nơi khác) thì tải lại mọi dữ liệu lộ trình. */
export function useXoaBuoiTap() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (buoi: BuoiLichTapDto) => loTrinhApi.xoaBuoiTap(buoi.lo_trinh_id, buoi.dong_id, buoi.phien_ban),
    onSettled: () => client.invalidateQueries({ queryKey: ['lo-trinh'] }),
  });
}

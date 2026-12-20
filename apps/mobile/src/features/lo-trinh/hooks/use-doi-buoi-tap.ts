import { useMutation, useQueryClient } from '@tanstack/react-query';
import { loTrinhApi, type BuoiLichTapDto } from '../api/lo-trinh-api';

export type DichDoiBuoi = { ngay: string; gio: string; hoanTac?: boolean };

/** Dời một buổi tập sang ngày và giờ khác; xong (hoặc khi lịch đã đổi ở nơi khác) thì tải lại mọi dữ liệu lộ trình. */
export function useDoiBuoiTap() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ buoi, dich }: { buoi: Pick<BuoiLichTapDto, 'lo_trinh_id' | 'dong_id' | 'phien_ban'>; dich: DichDoiBuoi }) =>
      loTrinhApi.doiBuoiTap(buoi.lo_trinh_id, buoi.dong_id, { ngay: dich.ngay, gio: dich.gio, phien_ban: buoi.phien_ban, ...(dich.hoanTac ? { hoan_tac: true } : {}) }),
    onSettled: () => client.invalidateQueries({ queryKey: ['lo-trinh'] }),
  });
}

import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { loTrinhApi } from '../api/lo-trinh-api';

const tuyChonLich = (tu: string, den: string) => ({
  queryKey: ['lo-trinh', 'lich-tap', tu, den],
  queryFn: () => loTrinhApi.lichTap(tu, den),
});

/** Tải sẵn các khoảng ngày kề bên, để chuyển khung là có buổi ngay thay vì lưới trống rồi mới hiện. */
export function useTaiSanLichTap(cacKhoang: readonly (readonly [tu: string, den: string])[]) {
  const queryClient = useQueryClient();
  const khoa = cacKhoang.map((k) => k.join(':')).join(',');
  useEffect(() => {
    for (const khoang of khoa ? khoa.split(',') : []) {
      const [tu = '', den = ''] = khoang.split(':');
      void queryClient.prefetchQuery(tuyChonLich(tu, den));
    }
  }, [khoa, queryClient]);
}

/**
 * Buổi tập của PT từ `tu` đến `den` (`yyyy-MM-dd`). Mỗi khoảng ngày một khóa riêng nên phản hồi muộn của khoảng đã rời đi
 * không ghi đè khoảng đang xem.
 */
export function useLichTap(tu: string, den: string) {
  const query = useQuery(tuyChonLich(tu, den));
  return {
    buoi: query.data?.buoi,
    dangTai: query.isPending,
    // Đang có lịch mà tải lại lỗi thì giữ lịch cũ, không thay cả lưới bằng màn lỗi.
    loi: query.isError && !query.data,
    thuLai: () => void query.refetch(),
  };
}

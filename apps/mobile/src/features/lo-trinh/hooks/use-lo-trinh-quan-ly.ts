import { useInfiniteQuery } from '@tanstack/react-query';
import { loTrinhApi, thanhTheQuanLy } from '../api/lo-trinh-api';
import type { ThangLoc, TrangThaiLoTrinh } from '../types';
import { maThang } from '../utils/ngay';

/** Lộ trình tôi quản lý theo bộ lọc, tải dần; ba ô thống kê lấy ở trang đầu. */
export function useLoTrinhQuanLy(trangThai: TrangThaiLoTrinh, thang: ThangLoc) {
  const query = useInfiniteQuery({
    queryKey: ['lo-trinh', 'quan-ly', trangThai, maThang(thang)],
    queryFn: ({ pageParam }) =>
      loTrinhApi.quanLy({ trangThai, thang: maThang(thang), page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (trang) =>
      trang.meta.page < trang.meta.total_page ? trang.meta.page + 1 : undefined,
  });
  const dau = query.data?.pages[0];
  return {
    danhSach: query.data?.pages.flatMap((t) => t.data.map(thanhTheQuanLy)) ?? [],
    tong: dau?.meta.total ?? 0,
    thongKe: dau?.thong_ke ?? null,
    dangTai: query.isPending,
    loi: query.isError,
    thuLai: () => void query.refetch(),
    conTrangSau: query.hasNextPage,
    dangTaiThem: query.isFetchingNextPage,
    taiThem: () => void query.fetchNextPage(),
  };
}

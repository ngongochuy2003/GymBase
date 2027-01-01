import { useQueries, useQuery } from '@tanstack/react-query';
import { loTrinhApi } from '../api/lo-trinh-api';

/** Khung check-in mở và đóng theo phút nên danh sách đang xem phải tải lại. */
const TAI_LAI_MOI = 60_000;

function truyVanNhiemVu(loTrinhId: string | undefined, soNgay: number) {
  return {
    queryKey: ['lo-trinh', 'nhiem-vu', loTrinhId, soNgay],
    queryFn: () => loTrinhApi.nhiemVu(loTrinhId!, soNgay),
    enabled: Boolean(loTrinhId),
  };
}

/** Nhiệm vụ hôm nay của một lộ trình, theo góc nhìn của người gọi. */
export function useNhiemVuHomNayApi(loTrinhId: string | undefined) {
  const query = useQuery({ ...truyVanNhiemVu(loTrinhId, 1), refetchInterval: TAI_LAI_MOI });
  return {
    homNay: query.data?.cac_ngay[0],
    dangTai: Boolean(loTrinhId) && query.isPending,
    loi: query.data ? null : query.error,
    thuLai: () => void query.refetch(),
  };
}

/** Nhiệm vụ `soNgay` ngày tới của nhiều lộ trình; `undefined` khi còn lộ trình chưa tải được. */
export function useNhiemVuNhieuNgay(loTrinhIds: readonly string[] | undefined, soNgay: number) {
  return useQueries({
    queries: (loTrinhIds ?? []).map((id) => truyVanNhiemVu(id, soNgay)),
    // `combine` giữ nguyên kết quả khi dữ liệu không đổi, để không đồng bộ lại mỗi lần vẽ.
    combine: (ketQua) =>
      loTrinhIds && ketQua.every((q) => q.data)
        ? loTrinhIds.map((loTrinhId, i) => ({ loTrinhId, cacNgay: ketQua[i]!.data!.cac_ngay }))
        : undefined,
  });
}

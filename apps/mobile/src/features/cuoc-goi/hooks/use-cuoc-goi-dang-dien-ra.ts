import { useQuery } from '@tanstack/react-query';
import { cuocGoiApi } from '../api/cuoc-goi-api';

export const cuocGoiKeys = {
  dangDienRaAll: ['cuoc-goi', 'dang-dien-ra'] as const,
  dangDienRa: (cuocTroChuyenId: string) => ['cuoc-goi', 'dang-dien-ra', cuocTroChuyenId] as const,
};

/**
 * Cuộc gọi nhóm đang diễn ra, để hiện "Tham gia" cho người lỡ chuông, tắt chuông hoặc đã rời. Sự kiện `CuocGoiDen` và
 * `CuocGoiThayDoi` làm mới (xem `TinNhanRealtimeSync`); mở màn lại thì hỏi lại.
 */
export function useCuocGoiDangDienRa(cuocTroChuyenId: string | undefined, bat: boolean) {
  return useQuery({
    queryKey: cuocGoiKeys.dangDienRa(cuocTroChuyenId ?? ''),
    queryFn: () => cuocGoiApi.dangDienRa(cuocTroChuyenId!),
    enabled: Boolean(cuocTroChuyenId) && bat,
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

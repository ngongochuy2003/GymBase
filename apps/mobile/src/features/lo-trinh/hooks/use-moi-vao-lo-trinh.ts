import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { loTrinhApi } from '../api/lo-trinh-api';

/** Lộ trình đang hoạt động mà PT mời thêm người được (bỏ lộ trình tự tạo). Lấy trang đầu. */
export function useLoTrinhDeMoi(enabled: boolean) {
  return useQuery({
    queryKey: ['lo-trinh', 'quan-ly', 'de-moi'],
    queryFn: async () => {
      const trang = await loTrinhApi.quanLy({ trangThai: 'dang_hoat_dong', page: 1 });
      return trang.data.filter((lt) => !lt.tu_tao);
    },
    enabled,
  });
}

export function useMoiVaoLoTrinh() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ loTrinhId, hocVienId }: { loTrinhId: string; hocVienId: string }) =>
      loTrinhApi.moiHocVien(loTrinhId, hocVienId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lo-trinh'] }),
  });
}

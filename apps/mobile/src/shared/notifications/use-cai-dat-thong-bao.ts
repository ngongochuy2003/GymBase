import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type CaiDatThongBao, caiDatThongBaoApi } from '@/core/api/cai-dat-thong-bao-api';

const KHOA = ['cai-dat-thong-bao'];

export function useCaiDatThongBao() {
  return useQuery({ queryKey: KHOA, queryFn: caiDatThongBaoApi.lay });
}

/** Đổi công tắc hiện ngay; lưu lỗi thì trả đúng công tắc đó về như cũ. */
export function useDoiCaiDatThongBao() {
  const queryClient = useQueryClient();
  const dat = (loai: string, bat: boolean) =>
    queryClient.setQueryData<CaiDatThongBao[]>(KHOA, (cu) =>
      cu?.map((c) => (c.loai_thong_bao === loai ? { ...c, bat } : c)),
    );
  return useMutation({
    mutationKey: KHOA,
    mutationFn: ({ loai, bat }: { loai: string; bat: boolean }) => caiDatThongBaoApi.doi(loai, bat),
    onMutate: async ({ loai, bat }) => {
      await queryClient.cancelQueries({ queryKey: KHOA });
      dat(loai, bat);
    },
    onError: (_loi, { loai, bat }) => {
      dat(loai, !bat);
    },
    onSettled: () => {
      // Còn lần lưu khác đang chạy thì chưa tải lại, kẻo công tắc nhảy về giá trị cũ.
      if (queryClient.isMutating({ mutationKey: KHOA }) === 1) {
        void queryClient.invalidateQueries({ queryKey: KHOA });
      }
    },
  });
}

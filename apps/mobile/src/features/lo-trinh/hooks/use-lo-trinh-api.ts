import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  loTrinhApi,
  type MoiHocVienInput,
  type TaoLoTrinhInput,
} from '../api/lo-trinh-api';

export const loTrinhApiKeys = {
  all: ['lo-trinh-api'] as const,
  banBeDuDieuKien: () => [...loTrinhApiKeys.all, 'ban-be-du-dieu-kien'] as const,
  quanLy: () => [...loTrinhApiKeys.all, 'quan-ly'] as const,
  cuaToi: () => [...loTrinhApiKeys.all, 'cua-toi'] as const,
  loiMoi: () => [...loTrinhApiKeys.all, 'loi-moi'] as const,
};

export function useBanBeDuDieuKien(enabled = true) {
  return useQuery({
    queryKey: loTrinhApiKeys.banBeDuDieuKien(),
    queryFn: () => loTrinhApi.layBanBeDuDieuKien(),
    enabled,
  });
}

export function useLoTrinhQuanLyApi(enabled = true) {
  return useQuery({
    queryKey: loTrinhApiKeys.quanLy(),
    queryFn: () => loTrinhApi.layLoTrinhQuanLy(),
    enabled,
  });
}

export function useLoTrinhApiActions() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: loTrinhApiKeys.all });

  return {
    tao: useMutation({
      mutationFn: (input: TaoLoTrinhInput) => loTrinhApi.tao(input),
      onSuccess: invalidate,
    }),
    moiHocVien: useMutation({
      mutationFn: ({ loTrinhId, input }: { loTrinhId: string; input: MoiHocVienInput }) =>
        loTrinhApi.moiHocVien(loTrinhId, input),
      onSuccess: invalidate,
    }),
    chapNhanLoiMoi: useMutation({
      mutationFn: ({ thanhVienId, phamVi }: { thanhVienId: string; phamVi?: string[] }) =>
        loTrinhApi.chapNhanLoiMoi(thanhVienId, phamVi),
      onSuccess: invalidate,
    }),
    tuChoiLoiMoi: useMutation({
      mutationFn: ({ thanhVienId, lyDo }: { thanhVienId: string; lyDo?: string }) =>
        loTrinhApi.tuChoiLoiMoi(thanhVienId, lyDo),
      onSuccess: invalidate,
    }),
    roiLoTrinh: useMutation({
      mutationFn: ({ loTrinhId, lyDo }: { loTrinhId: string; lyDo?: string }) =>
        loTrinhApi.roiLoTrinh(loTrinhId, lyDo),
      onSuccess: invalidate,
    }),
  };
}

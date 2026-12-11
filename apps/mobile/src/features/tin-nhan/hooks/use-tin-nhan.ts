import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { tinNhanApi } from '../api/tin-nhan-api';
import type { GuiTinNhanInput, NhomHoiThoai } from '../types';

export const tinNhanKeys = {
  all: ['tin-nhan'] as const,
  hoiThoais: (nhom: NhomHoiThoai) => [...tinNhanKeys.all, 'hoi-thoai', nhom] as const,
  hoiThoai: (id: string) => [...tinNhanKeys.all, 'chi-tiet', id] as const,
  tinNhans: (id: string) => [...tinNhanKeys.all, 'tin-nhan', id] as const,
};

export function useDanhSachHoiThoai(nhom: NhomHoiThoai) {
  return useQuery({
    queryKey: tinNhanKeys.hoiThoais(nhom),
    queryFn: () => tinNhanApi.layDanhSachHoiThoai(nhom),
  });
}

export function useHoiThoai(id?: string) {
  return useQuery({
    queryKey: tinNhanKeys.hoiThoai(id ?? ''),
    queryFn: () => tinNhanApi.layHoiThoai(id!),
    enabled: Boolean(id),
  });
}

export function useTinNhanTrongHoiThoai(cuocTroChuyenId?: string) {
  return useQuery({
    queryKey: tinNhanKeys.tinNhans(cuocTroChuyenId ?? ''),
    queryFn: () => tinNhanApi.layTinNhan(cuocTroChuyenId!),
    enabled: Boolean(cuocTroChuyenId),
  });
}

export function useTinNhanActions() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: tinNhanKeys.all });

  return {
    guiTinNhan: useMutation({
      mutationFn: (input: GuiTinNhanInput) => tinNhanApi.guiTinNhan(input),
      onSuccess: invalidate,
    }),
    chapNhan: useMutation({
      mutationFn: (id: string) => tinNhanApi.chapNhanHoiThoai(id),
      onSuccess: invalidate,
    }),
    tuChoi: useMutation({
      mutationFn: (id: string) => tinNhanApi.tuChoiHoiThoai(id),
      onSuccess: invalidate,
    }),
    danhDauDaDoc: useMutation({
      mutationFn: (id: string) => tinNhanApi.danhDauDaDoc(id),
      onSuccess: invalidate,
    }),
  };
}

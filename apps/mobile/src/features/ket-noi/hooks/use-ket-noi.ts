import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ketNoiApi, type DanhSachKetNoiParams } from '../api/ket-noi-api';
import type { TabKetNoi } from '../types';

export const ketNoiKeys = {
  all: ['ket-noi'] as const,
  tongQuan: (taiKhoanId?: string) => [...ketNoiKeys.all, 'tong-quan', taiKhoanId ?? 'me'] as const,
  trangThai: (taiKhoanId: string) => [...ketNoiKeys.all, 'trang-thai', taiKhoanId] as const,
  danhSach: (tab: TabKetNoi, params?: DanhSachKetNoiParams) =>
    [...ketNoiKeys.all, tab, params ?? {}] as const,
};

export function useTongQuanKetNoi(taiKhoanId?: string) {
  return useQuery({
    queryKey: ketNoiKeys.tongQuan(taiKhoanId),
    queryFn: () => ketNoiApi.layTongQuan(taiKhoanId),
  });
}

export function useTrangThaiKetNoi(taiKhoanId: string, enabled = true) {
  return useQuery({
    queryKey: ketNoiKeys.trangThai(taiKhoanId),
    queryFn: () => ketNoiApi.layTrangThai(taiKhoanId),
    enabled: enabled && Boolean(taiKhoanId),
  });
}

export function useDanhSachKetNoi(tab: TabKetNoi, params?: DanhSachKetNoiParams) {
  return useQuery({
    queryKey: ketNoiKeys.danhSach(tab, params),
    queryFn: () => {
      if (tab === 'ban-be') return ketNoiApi.layBanBe(params);
      if (tab === 'dang-theo-doi') return ketNoiApi.layDangTheoDoi(params);
      return ketNoiApi.layNguoiTheoDoi(params);
    },
  });
}

export function useDanhSachDaChan() {
  return useQuery({
    queryKey: [...ketNoiKeys.all, 'da-chan'],
    queryFn: () => ketNoiApi.layDaChan(),
  });
}

export function useKetNoiActions() {
  const queryClient = useQueryClient();

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ketNoiKeys.all });
    await queryClient.invalidateQueries({ queryKey: ['ho-so-cong-khai'] });
    // Chặn, bỏ chặn hoặc đổi quan hệ làm kết quả tìm kiếm đã cache sai.
    await queryClient.invalidateQueries({ queryKey: ['tim-kiem'] });
  };

  return {
    guiLoiMoi: useMutation({
      mutationFn: (nguoiNhanId: string) => ketNoiApi.guiLoiMoiKetBan(nguoiNhanId),
      onSuccess: invalidate,
    }),
    chapNhanLoiMoi: useMutation({
      mutationFn: (loiMoiId: string) => ketNoiApi.chapNhanLoiMoi(loiMoiId),
      onSuccess: invalidate,
    }),
    tuChoiLoiMoi: useMutation({
      mutationFn: (loiMoiId: string) => ketNoiApi.tuChoiLoiMoi(loiMoiId),
      onSuccess: invalidate,
    }),
    huyLoiMoi: useMutation({
      mutationFn: (loiMoiId: string) => ketNoiApi.huyLoiMoi(loiMoiId),
      onSuccess: invalidate,
    }),
    huyKetBan: useMutation({
      mutationFn: (doiPhuongId: string) => ketNoiApi.huyKetBan(doiPhuongId),
      onSuccess: invalidate,
    }),
    theoDoi: useMutation({
      mutationFn: (mucTieuId: string) => ketNoiApi.theoDoi(mucTieuId),
      onSuccess: invalidate,
    }),
    boTheoDoi: useMutation({
      mutationFn: (mucTieuId: string) => ketNoiApi.boTheoDoi(mucTieuId),
      onSuccess: invalidate,
    }),
    boChan: useMutation({
      mutationFn: (mucTieuId: string) => ketNoiApi.boChanTaiKhoan(mucTieuId),
      onSuccess: invalidate,
    }),
    chanTaiKhoan: useMutation({
      mutationFn: (mucTieuId: string) => ketNoiApi.chanTaiKhoan(mucTieuId),
      onSuccess: invalidate,
    }),
  };
}

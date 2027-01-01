import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toApiError } from '@/core/api/api-error';
import { baoToast } from '@/shared/ui-kit';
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
    // Đổi từ khóa hoặc bộ lọc thì giữ danh sách cũ tới khi có kết quả mới.
    placeholderData: keepPreviousData,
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
    // Danh sách bạn để PT chọn học viên.
    void queryClient.invalidateQueries({ queryKey: ['ban-be'] });
  };

  // Chặn còn ẩn bài viết, chấm dứt lộ trình và khóa hội thoại giữa hai bên. Không chờ để màn đang mở đóng được ngay.
  const khiDoiChan = async () => {
    for (const khoa of ['feed', 'lo-trinh', 'tin-nhan']) {
      void queryClient.invalidateQueries({ queryKey: [khoa] });
    }
    await invalidate();
  };

  // Lỗi thường do quan hệ đã đổi ở phía bên kia (vừa chấp nhận, vừa tắt nhận lời mời): nói lý do và tải lại trạng thái.
  const chung = {
    onSuccess: invalidate,
    onError: (error: unknown) => {
      baoToast(toApiError(error).message);
      void invalidate();
    },
  };

  return {
    guiLoiMoi: useMutation({
      mutationFn: (nguoiNhanId: string) => ketNoiApi.guiLoiMoiKetBan(nguoiNhanId),
      ...chung,
    }),
    chapNhanLoiMoi: useMutation({
      mutationFn: (loiMoiId: string) => ketNoiApi.chapNhanLoiMoi(loiMoiId),
      ...chung,
    }),
    tuChoiLoiMoi: useMutation({
      mutationFn: (loiMoiId: string) => ketNoiApi.tuChoiLoiMoi(loiMoiId),
      ...chung,
    }),
    huyLoiMoi: useMutation({
      mutationFn: (loiMoiId: string) => ketNoiApi.huyLoiMoi(loiMoiId),
      ...chung,
    }),
    huyKetBan: useMutation({
      mutationFn: (doiPhuongId: string) => ketNoiApi.huyKetBan(doiPhuongId),
      ...chung,
    }),
    theoDoi: useMutation({
      mutationFn: (mucTieuId: string) => ketNoiApi.theoDoi(mucTieuId),
      ...chung,
    }),
    boTheoDoi: useMutation({
      mutationFn: (mucTieuId: string) => ketNoiApi.boTheoDoi(mucTieuId),
      ...chung,
    }),
    boChan: useMutation({
      mutationFn: (mucTieuId: string) => ketNoiApi.boChanTaiKhoan(mucTieuId),
      ...chung,
      onSuccess: khiDoiChan,
    }),
    chanTaiKhoan: useMutation({
      mutationFn: (mucTieuId: string) => ketNoiApi.chanTaiKhoan(mucTieuId),
      ...chung,
      onSuccess: khiDoiChan,
    }),
  };
}

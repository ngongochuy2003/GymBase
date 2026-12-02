import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { loTrinhApi, thanhHoatDong, thanhKeHoach, thanhTheCuaToi } from '../api/lo-trinh-api';

/** Câu trả lời của học viên cho một lời mời (N23). */
export type TraLoiLoiMoi = 'tham_gia' | 'tu_choi';

/** Lời mời, lộ trình đang thực hiện và đã kết thúc của người dùng (HV-01). */
export function useLoTrinhCuaToi() {
  const query = useQuery({ queryKey: ['lo-trinh', 'cua-toi'], queryFn: loTrinhApi.cuaToi });
  const dangChayIds = useMemo(() => query.data?.dang_thuc_hien.map((lo) => lo.id), [query.data]);
  return {
    loiMoi: query.data?.loi_moi.map(thanhTheCuaToi) ?? [],
    dangChay: query.data?.dang_thuc_hien.map(thanhTheCuaToi) ?? [],
    daKetThuc: query.data?.da_ket_thuc.map(thanhTheCuaToi) ?? [],
    /** `undefined` khi chưa tải được; tham chiếu giữ nguyên chừng nào dữ liệu không đổi. */
    dangChayIds,
    dangTai: query.isPending,
    loi: query.isError && !query.data,
    thuLai: () => void query.refetch(),
  };
}

/** Đầu màn của một lộ trình học viên xem được (lời mời hoặc đang tham gia). */
export function useLoTrinhChiTiet(id: string | undefined) {
  return useQuery({
    queryKey: ['lo-trinh', 'chi-tiet', id],
    queryFn: () => loTrinhApi.chiTiet(id!),
    enabled: Boolean(id),
  });
}

/** Kế hoạch ăn, lịch tập và theo dõi định kỳ của một lộ trình. */
export function useKeHoachLoTrinh(id: string | undefined) {
  return useQuery({
    queryKey: ['lo-trinh', 'ke-hoach', id],
    queryFn: () => loTrinhApi.keHoach(id!),
    enabled: Boolean(id),
  });
}

/** Hoạt động gần đây của lộ trình, trang đầu; chỉ người quản lý đọc được nên lỗi thì khối bị ẩn. */
export function useHoatDongLoTrinh(id: string | undefined) {
  return useQuery({
    queryKey: ['lo-trinh', 'hoat-dong', id],
    queryFn: async () => thanhHoatDong(await loTrinhApi.hoatDong(id!)),
    enabled: Boolean(id),
  });
}

/** Chi tiết lời mời (HV-01a): thông tin lộ trình, kế hoạch và trạng thái của chính người xem. */
export function useLoiMoi(id: string | undefined) {
  const chiTiet = useLoTrinhChiTiet(id);
  const keHoach = useKeHoachLoTrinh(id);
  const dto = chiTiet.data;
  return {
    duLieu:
      dto && keHoach.data
        ? {
            loTrinh: thanhTheCuaToi(dto),
            // Người không quản lý chỉ nhận dòng thành viên của mình.
            trangThaiCuaToi: dto.thanh_vien[0]?.trang_thai,
            loiNhan: dto.loi_nhan ?? undefined,
            mucTieu: dto.muc_tieu ?? undefined,
            ghiChu: dto.mo_ta ?? undefined,
            keHoach: thanhKeHoach(keHoach.data, dto.so_tuan),
            canMoiTuan: keHoach.data.can_nang_moi_tuan,
            chuKyAnhTuan: keHoach.data.anh_moi_may_tuan,
          }
        : undefined,
    dangTai: Boolean(id) && (chiTiet.isPending || keHoach.isPending),
    loi: chiTiet.error ?? keHoach.error,
    thuLai: () => {
      void chiTiet.refetch();
      void keHoach.refetch();
    },
  };
}

/** Tham gia hoặc từ chối; xong (kể cả lỗi) thì tải lại mọi dữ liệu lộ trình vì trạng thái có thể đã đổi. */
export function useTraLoiLoiMoi(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (traLoi: TraLoiLoiMoi) =>
      traLoi === 'tham_gia' ? loTrinhApi.thamGia(id) : loTrinhApi.tuChoi(id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['lo-trinh'] }),
  });
}

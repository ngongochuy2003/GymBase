import { useEffect, useRef } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { uploadMultipartFile } from '@/shared/file/file-uploader';
import {
  loTrinhApi,
  thanhCheckInChoDuyet,
  thanhKeHoachBuaAn,
  thanhKeHoachBuoiTap,
  type BanDuyetDto,
  type CheckInChoDuyetDto,
  type CheckInDto,
  type DanhGiaDto,
  type KetQuaCheckInDto,
} from '../api/lo-trinh-api';
import { datThongBaoCheckIn } from '../data/check-in-store';
import type { KeHoachBuaAn, KeHoachBuoiTap } from '../types';
import { useKeHoachLoTrinh, useLoTrinhChiTiet } from './use-lo-trinh-cua-toi';

/**
 * Một check-in đã gửi (HV-05, PT-04). `luonTaiLai` bỏ qua thời gian còn mới của cache khi mở màn, cho nơi phải biết đúng phiên
 * bản đang xem.
 */
export function useCheckIn(id: string | undefined, luonTaiLai = false) {
  return useQuery({
    queryKey: ['lo-trinh', 'check-in', id],
    queryFn: () => loTrinhApi.checkIn(id!),
    enabled: Boolean(id),
    refetchOnMount: luonTaiLai ? 'always' : true,
  });
}

/**
 * Check-in đang chờ PT duyệt, tải dần: của một lộ trình (PT-03, PT-05), hoặc của mọi lộ trình khi `moiLoTrinh` và không có
 * `loTrinhId` (PT-05). Không có cả hai thì chưa tải.
 */
export function useHangChoDuyet(loTrinhId: string | undefined, moiLoTrinh = false) {
  const query = useInfiniteQuery({
    queryKey: ['lo-trinh', 'cho-duyet', loTrinhId ?? (moiLoTrinh ? 'tat-ca' : null)],
    queryFn: ({ pageParam }) => loTrinhApi.checkInChoDuyet(loTrinhId, pageParam),
    initialPageParam: 1,
    getNextPageParam: (trang) =>
      trang.meta.page < trang.meta.total_page ? trang.meta.page + 1 : undefined,
    enabled: moiLoTrinh || Boolean(loTrinhId),
  });
  // Phân trang theo vị trí: hàng chờ đổi giữa hai lần tải thì một bản có thể nằm ở cả hai trang.
  const theoId = new Map<string, CheckInChoDuyetDto>();
  query.data?.pages.forEach((t) => t.data.forEach((d) => theoId.set(d.id, d)));
  return {
    danhSach: [...theoId.values()].map(thanhCheckInChoDuyet),
    /** Tổng của server, có thể nhiều hơn số đã tải. */
    tong: query.data?.pages.at(-1)?.meta.total ?? 0,
    dangTai: query.isLoading,
    loi: query.isError && !query.data,
    thuLai: () => void query.refetch(),
    conTrangSau: query.hasNextPage,
    dangTaiThem: query.isFetchingNextPage,
    taiThem: () => void query.fetchNextPage(),
  };
}

/** PT duyệt hoặc yêu cầu bổ sung một check-in. */
export function useGuiDanhGia(id: string | undefined) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: DanhGiaDto) => loTrinhApi.danhGiaCheckIn(id!, body),
    // Kể cả lỗi (học viên vừa sửa, đã đánh giá, lộ trình đã đóng) thì trạng thái trên server đã khác.
    onSettled: () => void client.invalidateQueries({ queryKey: ['lo-trinh'] }),
  });
}

/**
 * PT đánh giá một thẻ trong hàng chờ (PT-05). Chờ tải lại xong mới hết `isPending`, để không bấm được vào thẻ đã cũ.
 */
export function useDanhGiaTrongHang() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: DanhGiaDto & { id: string }) =>
      loTrinhApi.danhGiaCheckIn(id, body),
    onSettled: () => client.invalidateQueries({ queryKey: ['lo-trinh'] }),
  });
}

/** PT duyệt nhiều check-in một lần (mỗi lần `SO_BAN_MOI_LAN_DUYET` bản). */
export function useDuyetNhieu() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (cacBan: BanDuyetDto[]) => loTrinhApi.duyetNhieu(cacBan),
    onSettled: () => client.invalidateQueries({ queryKey: ['lo-trinh'] }),
  });
}

/** Thứ form check-in cần: kế hoạch của mục lịch và, khi sửa, nội dung đã gửi. */
export interface FormCheckIn<TKeHoach> {
  loTrinhId: string;
  tenLoTrinh: string;
  tuTao: boolean;
  nhiemVuId: string;
  keHoach: TKeHoach;
  daGui?: CheckInDto;
}

type ThamSoForm = { loTrinhId?: string; nhiemVuId?: string; checkInId?: string };

/**
 * Có `checkInId` là đang sửa: lấy bản chụp kế hoạch lúc gửi. Không thì gửi mới: lấy mục `nhiemVuId` trong kế hoạch đang
 * hiệu lực của lộ trình.
 */
function useDuLieuForm<TKeHoach>(
  { loTrinhId, nhiemVuId, checkInId }: ThamSoForm,
  loai: CheckInDto['loai'],
  tuBanChup: (keHoach: CheckInDto['ke_hoach']) => TKeHoach,
  tuKeHoach: (
    keHoach: NonNullable<ReturnType<typeof useKeHoachLoTrinh>['data']>,
    id: string,
  ) => TKeHoach | undefined,
) {
  const daGui = useCheckIn(checkInId);
  const idGuiMoi = checkInId ? undefined : loTrinhId;
  const chiTiet = useLoTrinhChiTiet(idGuiMoi);
  const keHoach = useKeHoachLoTrinh(idGuiMoi);

  let du: FormCheckIn<TKeHoach> | undefined;
  if (daGui.data?.loai === loai) {
    du = {
      loTrinhId: daGui.data.lo_trinh_id,
      tenLoTrinh: daGui.data.ten_lo_trinh,
      tuTao: daGui.data.tu_tao,
      nhiemVuId: daGui.data.lich_nhiem_vu_id,
      keHoach: tuBanChup(daGui.data.ke_hoach),
      daGui: daGui.data,
    };
  } else if (!checkInId && chiTiet.data && keHoach.data && nhiemVuId) {
    const muc = tuKeHoach(keHoach.data, nhiemVuId);
    if (muc) {
      du = {
        loTrinhId: chiTiet.data.id,
        tenLoTrinh: chiTiet.data.ten_lo_trinh,
        tuTao: chiTiet.data.tu_tao,
        nhiemVuId,
        keHoach: muc,
      };
    }
  }

  const can = checkInId ? [daGui] : [chiTiet, keHoach];
  return {
    du,
    dangTai: !du && can.some((q) => q.isLoading),
    loi: du ? null : (can.find((q) => q.error)?.error ?? null),
    thuLai: () => can.forEach((q) => void q.refetch()),
  };
}

export function useFormCheckInBuaAn(thamSo: ThamSoForm) {
  return useDuLieuForm<KeHoachBuaAn>(
    thamSo,
    'bua_an',
    (k) => thanhKeHoachBuaAn({ ...k, ten: k.tieu_de }),
    (k, id) => {
      const bua = k.bua_an.find((b) => b.id === id);
      return bua && thanhKeHoachBuaAn(bua);
    },
  );
}

export function useFormCheckInBuoiTap(thamSo: ThamSoForm) {
  return useDuLieuForm<KeHoachBuoiTap>(
    thamSo,
    'buoi_tap',
    (k) => thanhKeHoachBuoiTap({ ...k, ten: k.tieu_de }),
    (k, id) => {
      const buoi = k.lich_tap.flatMap((t) => t.buoi).find((b) => b.id === id);
      return buoi && thanhKeHoachBuoiTap(buoi);
    },
  );
}

export type YeuCauCheckIn = {
  ketQua: KetQuaCheckInDto;
  ghiChu: string;
  /** Đường dẫn ảnh theo thứ tự trên form: ảnh đã gửi (URL của server) hoặc ảnh mới trên máy. */
  anh: readonly string[];
  baiTapXong: readonly string[];
  /** Câu toast khi chờ PT duyệt và khi được duyệt ngay (lộ trình tự tạo). */
  thongBao: { choDuyet: string; daDuyet: string };
};

/** Tải ảnh mới lên rồi gửi check-in, hoặc sửa check-in đã gửi. */
export function useLuuCheckIn(du: FormCheckIn<unknown>) {
  const client = useQueryClient();
  // Đường dẫn ảnh trên form sang `file_id`: ảnh đã gửi và ảnh đã tải lên, để bấm gửi lại không tải trùng. URL của ảnh đã
  // gửi được ký mới mỗi lần tải lại, nên phải nhớ cả URL form đang giữ.
  const daTai = useRef(new Map<string, string>());
  useEffect(() => {
    du.daGui?.anh.forEach((a) => daTai.current.set(a.url, a.tep_tin_id));
  }, [du.daGui]);
  return useMutation({
    mutationFn: async ({ ketQua, ghiChu, anh, baiTapXong }: YeuCauCheckIn) => {
      const anhIds: string[] = [];
      for (const uri of anh) {
        let id = daTai.current.get(uri);
        if (!id) {
          id = (await uploadMultipartFile(uri, 'check_in')).file_id;
          daTai.current.set(uri, id);
        }
        anhIds.push(id);
      }
      const noiDung = {
        ket_qua: ketQua,
        ghi_chu: ghiChu.trim(),
        anh_tep_tin_ids: anhIds,
        bai_tap_xong_ids: [...baiTapXong],
      };
      return du.daGui
        ? loTrinhApi.suaCheckIn(du.daGui.id, noiDung)
        : loTrinhApi.guiCheckIn(du.loTrinhId, { lich_nhiem_vu_id: du.nhiemVuId, ...noiDung });
    },
    onSuccess: (daLuu, { thongBao }) =>
      datThongBaoCheckIn(
        daLuu.trang_thai === 'cho_kiem_tra' ? thongBao.choDuyet : thongBao.daDuyet,
      ),
    // Kể cả lỗi (đã gửi rồi, đã duyệt, khung đã đóng) thì trạng thái trên server có thể đã khác.
    onSettled: () => void client.invalidateQueries({ queryKey: ['lo-trinh'] }),
  });
}

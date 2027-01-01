import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  loTrinhApi,
  thanhKeHoach,
  thanhLoTrinhChiTiet,
  thanhPt,
  thanhThanhVien,
  type DongLoTrinhDto,
} from '../api/lo-trinh-api';
import type { ChiTietQuanLy } from '../types';
import { thanhCongViecNhom } from '../utils/nhiem-vu';
import { useHangChoDuyet } from './use-check-in';
import { useHoatDongLoTrinh, useKeHoachLoTrinh, useLoTrinhChiTiet } from './use-lo-trinh-cua-toi';
import { useNhiemVuHomNayApi } from './use-nhiem-vu';

/**
 * Chi tiết lộ trình của PT-03: đầu màn, công việc hôm nay, tab Kế hoạch và check-in chờ duyệt đọc từ API (tab Tiến độ và
 * Check-in tự tải phần của mình). Hoạt động gần đây đọc từ API riêng; chưa tải được thì khối bị ẩn.
 */
export function useChiTietQuanLyApi(id: string | undefined) {
  const chiTiet = useLoTrinhChiTiet(id);
  const keHoach = useKeHoachLoTrinh(id);
  const viec = useNhiemVuHomNayApi(chiTiet.data ? id : undefined);
  const hang = useHangChoDuyet(chiTiet.data ? id : undefined);
  const hoatDong = useHoatDongLoTrinh(chiTiet.data ? id : undefined);

  let duLieu: ChiTietQuanLy | undefined;
  if (chiTiet.data && keHoach.data) {
    duLieu = {
      loTrinh: { ...thanhLoTrinhChiTiet(chiTiet.data), soCheckInChoDuyet: hang.tong },
      pt: thanhPt(chiTiet.data.pt),
      tuanHienTai: chiTiet.data.tuan_hien_tai,
      thanhVien: chiTiet.data.thanh_vien.map(thanhThanhVien),
      keHoach: thanhKeHoach(keHoach.data, chiTiet.data.so_tuan),
      nhiemVuHomNay: thanhCongViecNhom(viec.homNay?.nhiem_vu ?? [], chiTiet.data.tu_tao),
      chuaCoCongViec: !viec.homNay,
      checkIn: hang.danhSach,
      hoatDong: hoatDong.data ?? [],
    };
  }
  return {
    duLieu,
    hangCho: hang,
    dangTai: Boolean(id) && (chiTiet.isPending || keHoach.isPending),
    loi: chiTiet.error ?? keHoach.error,
    thuLai: () => {
      void chiTiet.refetch();
      void keHoach.refetch();
    },
  };
}

/** Người quản lý đóng sớm lộ trình; xong (kể cả lỗi) thì tải lại mọi dữ liệu lộ trình vì trạng thái có thể đã đổi. */
export function useDongLoTrinh(id: string | undefined) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: DongLoTrinhDto) => loTrinhApi.dong(id!, body),
    onSettled: () => client.invalidateQueries({ queryKey: ['lo-trinh'] }),
  });
}

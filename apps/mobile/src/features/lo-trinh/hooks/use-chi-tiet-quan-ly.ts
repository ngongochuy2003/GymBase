import { thanhKeHoach, thanhLoTrinhChiTiet, thanhPt, thanhThanhVien } from '../api/lo-trinh-api';
import { useLoTrinhDaDong } from '../data/dong-lo-trinh-store';
import type { ChiTietQuanLy } from '../types';
import { thanhCongViecNhom } from '../utils/nhiem-vu';
import { useHangChoDuyet } from './use-check-in';
import { useChiTietQuanLy } from './use-lo-trinh';
import { useKeHoachLoTrinh, useLoTrinhChiTiet } from './use-lo-trinh-cua-toi';
import { useNhiemVuHomNayApi } from './use-nhiem-vu';

/**
 * Chi tiết lộ trình của PT-03: đầu màn, công việc hôm nay, tab Kế hoạch và check-in chờ duyệt đọc từ API (tab Tiến độ và
 * Check-in tự tải phần của mình). Hoạt động gần đây chưa có API nên lấy dữ liệu mẫu khi id trùng dữ liệu mẫu; lộ trình
 * thật thì để trống và đặt `chuaCoSoLieu`.
 */
// TODO(ROUTE): đóng lộ trình lấy từ API (issue #56) và "Hoạt động gần đây" cần nguồn dữ liệu; xong thì bỏ phần ghép dữ
//   liệu mẫu.
export function useChiTietQuanLyApi(id: string | undefined) {
  const chiTiet = useLoTrinhChiTiet(id);
  const keHoach = useKeHoachLoTrinh(id);
  const viec = useNhiemVuHomNayApi(chiTiet.data ? id : undefined);
  const hang = useHangChoDuyet(chiTiet.data ? id : undefined);
  const mau = useChiTietQuanLy(id);
  const dong = useLoTrinhDaDong()[id ?? ''];

  let duLieu: ChiTietQuanLy | undefined;
  if (chiTiet.data && keHoach.data) {
    const loTrinh = thanhLoTrinhChiTiet(chiTiet.data);
    duLieu = {
      loTrinh: {
        ...loTrinh,
        ...(dong && { trangThai: dong.trangThai, lyDoDong: dong.lyDo }),
        soCheckInChoDuyet: hang.tong,
      },
      pt: thanhPt(chiTiet.data.pt),
      tuanHienTai: chiTiet.data.tuan_hien_tai,
      thanhVien: chiTiet.data.thanh_vien.map(thanhThanhVien),
      keHoach: thanhKeHoach(keHoach.data, chiTiet.data.so_tuan),
      // Đóng lộ trình còn là dữ liệu mẫu nên phải tự bỏ việc hôm nay; server đóng thật thì tự không trả (N77).
      nhiemVuHomNay: dong ? [] : thanhCongViecNhom(viec.homNay?.nhiem_vu ?? []),
      chuaCoCongViec: !viec.homNay,
      checkIn: hang.danhSach,
      hoatDong: mau?.hoatDong ?? [],
      chuaCoSoLieu: !mau,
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

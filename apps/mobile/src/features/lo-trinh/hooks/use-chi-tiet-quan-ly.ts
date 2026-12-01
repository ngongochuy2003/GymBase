import { thanhKeHoach, thanhLoTrinhChiTiet, thanhPt, thanhThanhVien } from '../api/lo-trinh-api';
import { useLoTrinhDaDong } from '../data/dong-lo-trinh-store';
import type { ChiTietQuanLy } from '../types';
import { thanhNhiemVuNhom } from '../utils/nhiem-vu';
import { useChiTietQuanLy } from './use-lo-trinh';
import { useKeHoachLoTrinh, useLoTrinhChiTiet } from './use-lo-trinh-cua-toi';
import { useNhiemVuHomNayApi } from './use-nhiem-vu';

/**
 * Chi tiết lộ trình của PT-03: đầu màn, công việc hôm nay và tab Kế hoạch đọc từ API. Check-in, tiến độ chưa có API nên lấy
 * dữ liệu mẫu khi id trùng dữ liệu mẫu; lộ trình thật thì để trống và đặt `chuaCoSoLieu`.
 */
// TODO(ROUTE): check-in (issue #52), tiến độ (#55), đóng lộ trình (#56) lấy từ API; bỏ phần ghép dữ liệu mẫu.
export function useChiTietQuanLyApi(id: string | undefined) {
  const chiTiet = useLoTrinhChiTiet(id);
  const keHoach = useKeHoachLoTrinh(id);
  const viec = useNhiemVuHomNayApi(chiTiet.data ? id : undefined);
  const mau = useChiTietQuanLy(id);
  const dong = useLoTrinhDaDong()[id ?? ''];

  let duLieu: ChiTietQuanLy | undefined;
  if (chiTiet.data && keHoach.data) {
    const loTrinh = thanhLoTrinhChiTiet(chiTiet.data);
    duLieu = {
      loTrinh: dong ? { ...loTrinh, trangThai: dong.trangThai, lyDoDong: dong.lyDo } : loTrinh,
      pt: thanhPt(chiTiet.data.pt),
      tuanHienTai: chiTiet.data.tuan_hien_tai,
      thanhVien: chiTiet.data.thanh_vien.map(thanhThanhVien),
      keHoach: thanhKeHoach(keHoach.data, chiTiet.data.so_tuan),
      mucTieu: mau?.mucTieu ?? { tu: 0, den: 0, donVi: 'kg' },
      // Đóng lộ trình còn là dữ liệu mẫu nên phải tự bỏ việc hôm nay; server đóng thật thì tự không trả (N77).
      nhiemVuHomNay: dong ? [] : (viec.homNay?.nhiem_vu.map(thanhNhiemVuNhom) ?? []),
      chuaCoCongViec: !viec.homNay,
      checkIn: mau?.checkIn ?? [],
      hoatDong: mau?.hoatDong ?? [],
      chuaCoSoLieu: !mau,
    };
  }
  return {
    duLieu,
    dangTai: Boolean(id) && (chiTiet.isPending || keHoach.isPending),
    loi: chiTiet.error ?? keHoach.error,
    thuLai: () => {
      void chiTiet.refetch();
      void keHoach.refetch();
    },
  };
}

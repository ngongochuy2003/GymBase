import { useQuery } from '@tanstack/react-query';
import {
  loTrinhApi,
  thanhKeHoach,
  thanhLoTrinhChiTiet,
  thanhPt,
  thanhThanhVien,
} from '../api/lo-trinh-api';
import { useLoTrinhDaDong } from '../data/dong-lo-trinh-store';
import type { ChiTietQuanLy } from '../types';
import { useChiTietQuanLy } from './use-lo-trinh';

/**
 * Chi tiết lộ trình của PT-03: đầu màn và tab Kế hoạch đọc từ API. Ba tab còn lại chưa có API nên lấy dữ liệu mẫu khi id
 * trùng dữ liệu mẫu; lộ trình thật thì để trống và đặt `chuaCoSoLieu`.
 */
// TODO(ROUTE): công việc hôm nay (issue #50), check-in (#52), tiến độ (#55), đóng lộ trình (#56) lấy từ API; bỏ phần ghép
//   dữ liệu mẫu.
export function useChiTietQuanLyApi(id: string | undefined) {
  const chiTiet = useQuery({
    queryKey: ['lo-trinh', 'chi-tiet', id],
    queryFn: () => loTrinhApi.chiTiet(id!),
    enabled: Boolean(id),
  });
  const keHoach = useQuery({
    queryKey: ['lo-trinh', 'ke-hoach', id],
    queryFn: () => loTrinhApi.keHoach(id!),
    enabled: Boolean(id),
  });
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
      nhiemVuHomNay: mau?.nhiemVuHomNay ?? [],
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

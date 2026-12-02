import type { TraCuuDieuHuong } from '@/shared/notifications';
import { loTrinhApi } from '../api/lo-trinh-api';

/**
 * Tra cứu để hộp thư mở đúng màn của lộ trình. Người quản lý là PT của lộ trình, hoặc chính người dùng khi lộ trình
 * tự tạo (không có PT); những người còn lại là học viên.
 */
export function traCuuDieuHuongLoTrinh(nguoiDungId: string | undefined): TraCuuDieuHuong {
  return {
    loaiCheckIn: async (checkInId) => (await loTrinhApi.checkIn(checkInId)).loai,
    laNguoiQuanLy: async (loTrinhId) => {
      const lo = await loTrinhApi.chiTiet(loTrinhId);
      return lo.tu_tao || (nguoiDungId !== undefined && lo.pt?.tai_khoan_id === nguoiDungId);
    },
  };
}

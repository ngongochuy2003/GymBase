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
    // Học viên chỉ tham gia một lộ trình chạy cùng lúc nên thường chỉ phải hỏi một lần; nhiệm vụ của hôm nay thì tìm trong 1 ngày.
    loTrinhCuaNhiemVu: async (nhiemVuId) => {
      const { dang_thuc_hien } = await loTrinhApi.cuaToi();
      for (const lo of dang_thuc_hien) {
        const { cac_ngay } = await loTrinhApi.nhiemVu(lo.id, 1);
        if (cac_ngay.some((n) => n.nhiem_vu.some((nv) => nv.id === nhiemVuId))) return lo.id;
      }
      return null;
    },
  };
}

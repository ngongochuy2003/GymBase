import type { SuKienNhac } from '@/shared/notifications';
import type { NhiemVuNgayDto } from '../api/lo-trinh-api';
import { dinhDangNgayIso, gioHienTai } from './ngay';

const LOAI_NHAC = {
  bua_an: 'nhac_an',
  buoi_tap: 'nhac_tap',
  can_nang: 'nhac_can_nang',
  anh_co_the: 'nhac_anh_co_the',
} as const;

/**
 * Sự kiện cần nhắc của học viên, từ nhiệm vụ các ngày tới của những lộ trình đang tham gia. Chỉ nhiệm vụ còn phải làm
 * (bữa ăn, buổi tập chưa gửi check-in; cân nặng, ảnh cơ thể chưa ghi) mới nhắc, xong thì thôi (ADR-2, quyết định 14). Giờ của lịch là giờ Việt Nam (adr.md, N66), đổi sang
 * giờ của máy để đặt nhắc.
 */
export function suKienNhacCuaLoTrinh(
  loTrinhs: readonly { loTrinhId: string; cacNgay: readonly NhiemVuNgayDto[] }[],
): SuKienNhac[] {
  // Hai lộ trình cùng giờ ăn hay giờ tập chỉ cần một lần nhắc.
  const theoKhoa = new Map<string, SuKienNhac>();
  for (const { loTrinhId, cacNgay } of loTrinhs) {
    for (const { ngay, nhiem_vu } of cacNgay) {
      for (const nv of nhiem_vu) {
        if (nv.trang_thai !== 'chua_toi_khung' && nv.trang_thai !== 'trong_khung') continue;
        const luc = new Date(`${ngay}T${nv.gio}:00+07:00`);
        const suKien: SuKienNhac = {
          loai: LOAI_NHAC[nv.loai],
          maSuKien: `${loTrinhId}:${nv.id}`,
          ngay: dinhDangNgayIso(luc),
          gio: gioHienTai(luc),
          loTrinhId,
          nhiemVuId: nv.id,
        };
        const khoa = `${suKien.loai}|${suKien.ngay}|${suKien.gio}`;
        if (!theoKhoa.has(khoa)) theoKhoa.set(khoa, suKien);
      }
    }
  }
  return [...theoKhoa.values()];
}

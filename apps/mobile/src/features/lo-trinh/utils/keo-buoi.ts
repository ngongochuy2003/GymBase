import type { BuoiLichTapDto } from '../api/lo-trinh-api';
import { loiGioDoiBuoi } from './doi-buoi';
import type { TrangThaiBuoi } from './lich-thang';
import { GIO_CUOI_LUOI, GIO_DAU_LUOI } from './lich-tuan';

/** Chiều cao một hàng giờ (px), khớp `h-14`. */
export const CAO_HANG = 56;
/** Bề rộng cột giờ bên trái (px). */
export const RONG_COT_GIO = 48;
/** Kéo cách mép trên hoặc dưới vùng cuộn trong khoảng này thì lưới tự cuộn. */
export const MEP_TU_CUON = 48;
/** Số px cuộn mỗi nhịp tự cuộn. */
export const BUOC_TU_CUON = 16;

export type ODich = { ngay: string; gio: string };

/** Kích thước vùng cuộn của lưới (px) và vị trí đã cuộn. */
export type HinhLuoi = { rong: number; cao: number; cuonY: number };

/** Chỉ buổi sắp tới của một ngày sau hôm nay, thuộc lộ trình còn chạy, mới kéo được. */
export function coTheKeo(buoi: BuoiLichTapDto, trangThai: TrangThaiBuoi, homNay: string): boolean {
  return trangThai === 'sap_toi' && buoi.ngay > homNay && buoi.trang_thai_lo_trinh === 'dang_hoat_dong';
}

/**
 * Ô lưới dưới điểm (`x`, `y`) tính từ góc trên trái vùng cuộn; ô là một ngày và một hàng giờ nên giờ luôn tròn `HH:00`.
 * `gioDau` là giờ của hàng đầu. `null` là ngoài lưới (ra ngoài vùng, hoặc vào cột giờ).
 */
export function timODich(
  x: number,
  y: number,
  hinh: HinhLuoi,
  cacNgay: readonly string[],
  gioDau: number = GIO_DAU_LUOI,
): ODich | null {
  if (x < RONG_COT_GIO || x >= hinh.rong || y < 0 || y >= hinh.cao) return null;
  const rongCot = (hinh.rong - RONG_COT_GIO) / cacNgay.length;
  const cot = Math.floor((x - RONG_COT_GIO) / rongCot);
  const ngay = cacNgay[cot];
  const hang = Math.floor((y + hinh.cuonY) / CAO_HANG);
  const gio = gioDau + hang;
  if (!ngay || gio < gioDau || gio >= GIO_CUOI_LUOI) return null;
  return { ngay, gio: `${String(gio).padStart(2, '0')}:00` };
}

/** Ô đích là chính ô buổi đang đứng (ngày và hàng giờ bắt đầu). */
export function laOCu(buoi: BuoiLichTapDto, o: ODich): boolean {
  return o.ngay === buoi.ngay && o.gio.slice(0, 2) === buoi.gio_bat_dau.slice(0, 2);
}

/** Lý do không dời được buổi vào ô này; `null` là hợp lệ về phía app (API còn kiểm tiếp). `cacBuoi` là các buổi đang hiện. */
export function lyDoTuChoi(
  buoi: BuoiLichTapDto,
  o: ODich,
  homNay: string,
  cacBuoi: readonly BuoiLichTapDto[] = [],
): string | null {
  if (o.ngay <= homNay) return 'Chỉ dời được sang ngày từ ngày mai.';
  const trungNgay = cacBuoi.some(
    (b) => b.ngay === o.ngay && b.lo_trinh_id === buoi.lo_trinh_id && b.dong_id !== buoi.dong_id,
  );
  if (trungNgay) return 'Lộ trình này đã có buổi tập trong ngày đó.';
  return loiGioDoiBuoi(o.gio, buoi.thoi_luong_phut);
}

/** -1 là cuộn lên, 1 là cuộn xuống, 0 là đứng yên, theo vị trí `y` trong vùng cuộn cao `cao`. */
export function huongTuCuon(y: number, cao: number): -1 | 0 | 1 {
  if (y < 0 || y > cao) return 0;
  if (y < MEP_TU_CUON) return -1;
  if (y > cao - MEP_TU_CUON) return 1;
  return 0;
}

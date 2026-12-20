import { congNgay, docNgayIso } from './ngay';

/** Hàng giờ đầu và cuối của lưới tuần: 19 hàng, từ 05:00 đến 24:00. */
export const GIO_DAU_LUOI = 5;
export const GIO_CUOI_LUOI = 24;

/** Bảy ngày của tuần chứa `ngay` (`yyyy-MM-dd`), từ thứ Hai đến Chủ nhật. */
export function tuanCuaNgay(ngay: string): string[] {
  const lechThuHai = (docNgayIso(ngay).getDay() + 6) % 7;
  const thuHai = congNgay(ngay, -lechThuHai);
  return Array.from({ length: 7 }, (_, i) => congNgay(thuHai, i));
}

const phut = (gio: string) => Number(gio.slice(0, 2)) * 60 + Number(gio.slice(3, 5));

/**
 * Các hàng giờ (giờ bắt đầu hàng, 5 đến 23) mà buổi chạm vào: hàng 17 là 17:00–18:00. Buổi 17:30–18:30 chiếm cả hàng 17 và
 * 18. Phần nằm ngoài 05:00–24:00 không có hàng để vẽ.
 */
export function cacHangGioChiem(gioBatDau: string, gioKetThuc: string): number[] {
  const dau = Math.max(Math.floor(phut(gioBatDau) / 60), GIO_DAU_LUOI);
  const cuoi = Math.min(Math.ceil(phut(gioKetThuc) / 60), GIO_CUOI_LUOI);
  return Array.from({ length: Math.max(cuoi - dau, 0) }, (_, i) => dau + i);
}

/** Tên gọi (chữ cuối của họ tên) để vừa một ô hẹp. */
export function tenNgan(hoTen: string): string {
  return hoTen.trim().split(/\s+/).pop() ?? '';
}

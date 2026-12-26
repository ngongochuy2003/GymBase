import type { ThangLoc } from '../types';

const MS_MOT_NGAY = 24 * 60 * 60 * 1000;

/** `yyyy-MM-dd` theo giờ địa phương (không dùng toISOString vì lệch múi giờ). */
export function dinhDangNgayIso(ngay: Date): string {
  const thang = String(ngay.getMonth() + 1).padStart(2, '0');
  const ngayTrongThang = String(ngay.getDate()).padStart(2, '0');
  return `${ngay.getFullYear()}-${thang}-${ngayTrongThang}`;
}

export function layNgayLech(goc: Date, soNgay: number): string {
  const ngay = new Date(goc.getFullYear(), goc.getMonth(), goc.getDate() + soNgay);
  return dinhDangNgayIso(ngay);
}

/** Đọc `yyyy-MM-dd` thành ngày theo giờ địa phương. */
export function docNgayIso(iso: string): Date {
  const [nam = 0, thang = 1, ngay = 1] = iso.split('-').map(Number);
  return new Date(nam, thang - 1, ngay);
}

/** Số ngày còn lại tính từ `homNay` đến `ngayKetThuc` (âm nếu đã qua). */
export function soNgayConLai(ngayKetThuc: string, homNay: Date): number {
  const dau = new Date(homNay.getFullYear(), homNay.getMonth(), homNay.getDate()).getTime();
  return Math.round((docNgayIso(ngayKetThuc).getTime() - dau) / MS_MOT_NGAY);
}

export function thangHienTai(homNay: Date): ThangLoc {
  return { nam: homNay.getFullYear(), thang: homNay.getMonth() + 1 };
}

export function doiThang(thang: ThangLoc, soThang: number): ThangLoc {
  const ngay = new Date(thang.nam, thang.thang - 1 + soThang, 1);
  return { nam: ngay.getFullYear(), thang: ngay.getMonth() + 1 };
}

export function nhanThang(thang: ThangLoc): string {
  return `Tháng ${thang.thang}/${thang.nam}`;
}

/** `dd/MM` để in gọn trên thẻ. */
export function ngayNganGon(iso: string): string {
  const ngay = docNgayIso(iso);
  return `${String(ngay.getDate()).padStart(2, '0')}/${String(ngay.getMonth() + 1).padStart(2, '0')}`;
}

const THU = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

/** Ví dụ `Thứ 2, 9 Tháng 11`. */
export function nhanNgayDayDu(ngay: Date): string {
  return `${THU[ngay.getDay()]}, ${ngay.getDate()} Tháng ${ngay.getMonth() + 1}`;
}

/** `HH:mm` của một thời điểm (mặc định bây giờ). */
export function gioHienTai(ngay: Date = new Date()): string {
  return `${String(ngay.getHours()).padStart(2, '0')}:${String(ngay.getMinutes()).padStart(2, '0')}`;
}

/** Tuần thứ mấy của lộ trình tại `homNay` (Tuần 1 là tuần bắt đầu), kẹp trong 1 đến `tongTuan`. */
export function tuanHienTaiCua(ngayBatDau: string, homNay: Date, tongTuan: number): number {
  const dau = new Date(homNay.getFullYear(), homNay.getMonth(), homNay.getDate()).getTime();
  const soNgay = Math.round((dau - docNgayIso(ngayBatDau).getTime()) / MS_MOT_NGAY);
  return Math.max(1, Math.min(tongTuan, Math.floor(soNgay / 7) + 1));
}

const GIO_VIET_NAM_MS = 7 * 60 * 60 * 1000;

/** Hôm nay theo giờ Việt Nam (`yyyy-MM-dd`), đúng cả khi máy đặt múi giờ khác (adr.md, N66). */
export function homNayVietNam(luc: Date = new Date()): string {
  return new Date(luc.getTime() + GIO_VIET_NAM_MS).toISOString().slice(0, 10);
}

/** Giờ `HH:mm` theo giờ Việt Nam của một thời điểm (mặc định bây giờ), cùng cách tính với `homNayVietNam`. */
export function gioHienTaiVietNam(luc: Date = new Date()): string {
  return new Date(luc.getTime() + GIO_VIET_NAM_MS).toISOString().slice(11, 16);
}

/** Cộng `soNgay` vào ngày `yyyy-MM-dd`. */
export function congNgay(iso: string, soNgay: number): string {
  return layNgayLech(docNgayIso(iso), soNgay);
}

/** Ví dụ `Thứ 2, 30/11/2026`. */
export function nhanNgayCoThu(iso: string): string {
  const ngay = docNgayIso(iso);
  const thang = String(ngay.getMonth() + 1).padStart(2, '0');
  return `${THU[ngay.getDay()]}, ${String(ngay.getDate()).padStart(2, '0')}/${thang}/${ngay.getFullYear()}`;
}

/** `yyyy-MM` để gửi lên API. */
export function maThang(thang: ThangLoc): string {
  return `${thang.nam}-${String(thang.thang).padStart(2, '0')}`;
}

/** Mốc UTC của server thành "HH:mm" giờ Việt Nam; khác hôm nay thì thêm " ngày dd/MM". */
export function gioVietNam(isoUtc: string, luc: Date = new Date()): string {
  const vietNam = new Date(new Date(isoUtc).getTime() + GIO_VIET_NAM_MS).toISOString();
  const ngay = vietNam.slice(0, 10);
  const gio = vietNam.slice(11, 16);
  return ngay === homNayVietNam(luc) ? gio : `${gio} ngày ${ngayNganGon(ngay)}`;
}

/** "hôm nay", "hôm qua", "ngày mai" theo giờ Việt Nam; xa hơn thì `dd/MM`. */
export function nhanNgayGan(iso: string, luc: Date = new Date()): string {
  const homNay = homNayVietNam(luc);
  if (iso === homNay) return 'hôm nay';
  if (iso === congNgay(homNay, -1)) return 'hôm qua';
  if (iso === congNgay(homNay, 1)) return 'ngày mai';
  return ngayNganGon(iso);
}

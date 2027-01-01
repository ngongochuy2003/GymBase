import type { BuoiLichTapDto } from '../api/lo-trinh-api';
import type { ThangLoc } from '../types';
import { congNgay, dinhDangNgayIso } from './ngay';

/**
 * Các ô của lưới tháng, từng tuần một, tuần bắt đầu từ thứ Hai (`yyyy-MM-dd`). Ô đầu và cuối là ngày của tháng kề cho
 * đủ tuần, để chạm vào đó mở tháng tương ứng.
 */
export function luoiThang(thang: ThangLoc): string[] {
  const dauThang = new Date(thang.nam, thang.thang - 1, 1);
  const cuoiThang = new Date(thang.nam, thang.thang, 0);
  const lechDau = (dauThang.getDay() + 6) % 7;
  const lechCuoi = 6 - ((cuoiThang.getDay() + 6) % 7);
  const dau = dinhDangNgayIso(dauThang);
  const soO = lechDau + cuoiThang.getDate() + lechCuoi;
  return Array.from({ length: soO }, (_, i) => congNgay(dau, i - lechDau));
}

/** Ngày chọn sau khi sang `thangDich`: giữ số ngày, tháng ngắn hơn thì lấy ngày cuối tháng. */
export function ngaySauKhiDoiThang(ngay: string, thangDich: ThangLoc): string {
  const soNgay = Number(ngay.slice(8, 10));
  const cuoiThang = new Date(thangDich.nam, thangDich.thang, 0).getDate();
  const thang = String(thangDich.thang).padStart(2, '0');
  return `${thangDich.nam}-${thang}-${String(Math.min(soNgay, cuoiThang)).padStart(2, '0')}`;
}

export type TrangThaiBuoi = 'da_qua' | 'dang_dien_ra' | 'sap_toi' | 'da_dong';

/**
 * Trạng thái của buổi theo đồng hồ: `luc` là ngày `yyyy-MM-dd` và giờ `HH:mm` hiện tại (giờ Việt Nam). Giờ dạng `HH:mm`
 * nên so chuỗi là đúng, kể cả giờ kết thúc `24:00`. Lộ trình đã đóng thì buổi chưa qua là "đã đóng": sẽ không diễn ra nữa.
 */
export function trangThaiBuoi(
  buoi: Pick<BuoiLichTapDto, 'ngay' | 'gio_bat_dau' | 'gio_ket_thuc' | 'trang_thai_lo_trinh'>,
  luc: { ngay: string; gio: string },
): TrangThaiBuoi {
  const bayGio = `${luc.ngay} ${luc.gio}`;
  if (bayGio >= `${buoi.ngay} ${buoi.gio_ket_thuc}`) return 'da_qua';
  if (buoi.trang_thai_lo_trinh === 'hoan_thanh' || buoi.trang_thai_lo_trinh === 'that_bai') {
    return 'da_dong';
  }
  return bayGio >= `${buoi.ngay} ${buoi.gio_bat_dau}` ? 'dang_dien_ra' : 'sap_toi';
}

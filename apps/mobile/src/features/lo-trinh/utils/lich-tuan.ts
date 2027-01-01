import { congNgay, docNgayIso } from './ngay';

/** Hàng giờ đầu và cuối của lưới tuần: 19 hàng, từ 05:00 đến 24:00. */
export const GIO_DAU_LUOI = 5;
export const GIO_CUOI_LUOI = 24;

/** Hàng giờ đầu của lưới khi hiện `cacBuoi`: 05:00, sớm hơn nếu có buổi bắt đầu trước đó. */
export function gioDauLuoi(cacBuoi: readonly { gio_bat_dau: string }[]): number {
  return Math.min(GIO_DAU_LUOI, ...cacBuoi.map((b) => Number(b.gio_bat_dau.slice(0, 2))));
}

/** Bảy ngày của tuần chứa `ngay` (`yyyy-MM-dd`), từ thứ Hai đến Chủ nhật. */
export function tuanCuaNgay(ngay: string): string[] {
  const lechThuHai = (docNgayIso(ngay).getDay() + 6) % 7;
  const thuHai = congNgay(ngay, -lechThuHai);
  return Array.from({ length: 7 }, (_, i) => congNgay(thuHai, i));
}

const phut = (gio: string) => Number(gio.slice(0, 2)) * 60 + Number(gio.slice(3, 5));

/** Một buổi đã xếp vào cột ngày: phút bắt đầu và kết thúc trong ngày (đã cắt vào 05:00–24:00), làn và số làn của cụm trùng giờ. */
export type BuoiXep<T> = { buoi: T; batDau: number; ketThuc: number; lan: number; soLan: number };

/**
 * Xếp các buổi của một ngày thành khối theo thời gian thật: buổi 17:30–18:30 là một khối liền qua hai hàng giờ. Các buổi trùng
 * giờ nhau đứng cạnh nhau, chia đều bề rộng cột theo số làn của cụm trùng đó (như Google Calendar). Phần nằm ngoài khung
 * `gioDau`–24:00 bị cắt, buổi nằm hẳn ngoài thì bỏ.
 */
export function xepBuoiTrongNgay<T extends { gio_bat_dau: string; gio_ket_thuc: string }>(
  cacBuoi: readonly T[],
  gioDau: number = GIO_DAU_LUOI,
): BuoiXep<T>[] {
  const dau = gioDau * 60;
  const cuoi = GIO_CUOI_LUOI * 60;
  const khoi = cacBuoi
    .map((buoi) => ({
      buoi,
      batDau: Math.max(phut(buoi.gio_bat_dau), dau),
      ketThuc: Math.min(phut(buoi.gio_ket_thuc), cuoi),
    }))
    .filter((k) => k.ketThuc > k.batDau)
    .sort((x, y) => x.batDau - y.batDau || y.ketThuc - x.ketThuc);
  const ketQua: BuoiXep<T>[] = [];
  let cum: BuoiXep<T>[] = [];
  let cuoiLan: number[] = [];
  let cuoiCum = 0;
  const dongCum = () => {
    for (const k of cum) k.soLan = cuoiLan.length;
    cum = [];
    cuoiLan = [];
  };
  for (const k of khoi) {
    if (cum.length > 0 && k.batDau >= cuoiCum) dongCum();
    let lan = cuoiLan.findIndex((het) => het <= k.batDau);
    if (lan === -1) lan = cuoiLan.length;
    cuoiLan[lan] = k.ketThuc;
    cuoiCum = cum.length === 0 ? k.ketThuc : Math.max(cuoiCum, k.ketThuc);
    const xep = { ...k, lan, soLan: 1 };
    cum.push(xep);
    ketQua.push(xep);
  }
  dongCum();
  return ketQua;
}

/** Tên gọi (chữ cuối của họ tên) để vừa một ô hẹp. */
export function tenNgan(hoTen: string): string {
  return hoTen.trim().split(/\s+/).pop() ?? '';
}

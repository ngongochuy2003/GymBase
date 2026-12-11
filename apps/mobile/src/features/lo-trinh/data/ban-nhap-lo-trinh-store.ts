import { useSyncExternalStore } from 'react';
import type { BuaAnKeHoach, LichTapTheoTuan } from '../types';
import { TOI_DA_BUA } from '../utils/bua-an';
import { xoaAnhDaTai } from './anh-da-tai';

interface BanNhap {
  buaAn: BuaAnKeHoach[];
  lichTap: LichTapTheoTuan;
  /** Id lộ trình đang sửa (PT-06); không có là form tạo. Đang sửa thì mỗi tuần là một bản độc lập (adr.md, N51). */
  suaId?: string;
}

/** Form trống: ba bữa mặc định chưa đặt món, chưa có buổi tập. */
function macDinh(): BanNhap {
  return {
    buaAn: [
      { id: 'sang', ten: 'Bữa sáng', gio: '07:00', bat: true },
      { id: 'trua', ten: 'Bữa trưa', gio: '12:00', bat: true },
      { id: 'toi', ten: 'Bữa tối', gio: '19:00', bat: true },
    ],
    lichTap: { chung: [], rieng: {} },
  };
}

let trangThai: BanNhap = macDinh();
const nguoiNghe = new Set<() => void>();

function capNhat(moi: BanNhap) {
  trangThai = moi;
  nguoiNghe.forEach((nghe) => nghe());
}

function dangKy(nghe: () => void) {
  nguoiNghe.add(nghe);
  return () => nguoiNghe.delete(nghe);
}

/**
 * Bản nháp kế hoạch của form tạo lộ trình (bữa ăn và lịch tập), giữ trong bộ nhớ để màn PT-02 và hai màn con PT-02a,
 * PT-02b cùng đọc và sửa. Quay lại PT-01 không làm mất; tạo lộ trình xong thì đặt lại. Nháp lưu trên server (nếu có) được
 * nạp đè vào đây khi mở PT-02.
 */
export function useBanNhapLoTrinh(): BanNhap {
  return useSyncExternalStore(dangKy, () => trangThai);
}

// Kế hoạch đang soạn của form tạo, cất lại trong lúc PT-06 mượn kho để dùng chung PT-02a, PT-02b.
let catGiu: BanNhap | null = null;

/** PT-06 nạp kế hoạch của lộ trình `suaId` vào kho; gọi `dongKhoSua` khi rời màn. */
export function moKhoSua(suaId: string, keHoach: Pick<BanNhap, 'buaAn' | 'lichTap'>) {
  catGiu ??= trangThai;
  capNhat({ ...keHoach, suaId });
}

/** Trả kho về kế hoạch đang soạn của form tạo. */
export function dongKhoSua() {
  if (!catGiu) return;
  const cu = catGiu;
  catGiu = null;
  capNhat(cu);
}

/** Bản nháp hiện tại, đọc ngay lúc gọi (dùng trong xử lý bất đồng bộ, nơi state của màn có thể đã cũ). */
export function layBanNhap(): BanNhap {
  return trangThai;
}

export function datBuaAn(buaAn: BuaAnKeHoach[]) {
  capNhat({ ...trangThai, buaAn });
}

/** Thêm một bữa phụ vào bản nháp và trả id của nó; đã đủ số bữa tối đa thì trả `null`. */
export function themBua(): string | null {
  if (trangThai.buaAn.length >= TOI_DA_BUA) return null;
  // Nháp nạp từ server có thể đã giữ id của lần mở app trước.
  let so = 1;
  while (trangThai.buaAn.some((b) => b.id === `bua-them-${so}`)) so += 1;
  const id = `bua-them-${so}`;
  datBuaAn([...trangThai.buaAn, { id, ten: 'Bữa phụ', gio: '15:00', bat: true }]);
  return id;
}

export function xoaBua(id: string) {
  datBuaAn(trangThai.buaAn.filter((b) => b.id !== id));
}

export function datLichTap(lichTap: LichTapTheoTuan) {
  capNhat({ ...trangThai, lichTap });
}

/** Thay cả kế hoạch bằng kế hoạch của nháp vừa nạp. */
export function datKeHoach(keHoach: BanNhap) {
  capNhat(keHoach);
}

// Kế hoạch trong kho là của ai, và có phải lấy từ nháp trên server không.
let chuKho: string | null = null;
let tuNhap = false;

/**
 * Gọi khi mở PT-02, trước khi nạp nháp. Đặt lại kho khi nó là của tài khoản khác, hoặc lấy từ một nháp mà server không còn
 * giữ (đã xóa hay đã tạo lộ trình ở máy khác). Kế hoạch đang soạn chưa lưu của cùng người thì giữ.
 */
export function nhanKho(nguoiDungId: string | null, coNhap: boolean) {
  if ((chuKho !== null && chuKho !== nguoiDungId) || (tuNhap && !coNhap)) datLaiBanNhap();
  chuKho = nguoiDungId;
  tuNhap = coNhap;
}

/** Kế hoạch trong kho vừa được lưu thành nháp. */
export function danhDauDaLuuNhap() {
  tuNhap = true;
}

/** Đưa bản nháp về giá trị ban đầu. */
export function datLaiBanNhap() {
  xoaAnhDaTai();
  tuNhap = false;
  catGiu = null;
  capNhat(macDinh());
}

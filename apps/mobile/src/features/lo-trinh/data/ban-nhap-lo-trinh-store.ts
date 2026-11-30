import { useSyncExternalStore } from 'react';
import type { BuaAnKeHoach, LichTapTheoTuan } from '../types';
import { TOI_DA_BUA } from '../utils/bua-an';

interface BanNhap {
  buaAn: BuaAnKeHoach[];
  lichTap: LichTapTheoTuan;
}

/** Form trống: ba bữa mặc định chưa đặt món, chưa có buổi tập. */
// TODO(ROUTE): nạp bản nháp lưu trên server (issue #48).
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
 * PT-02b cùng đọc và sửa. Quay lại PT-01 không làm mất; tạo lộ trình xong thì đặt lại.
 */
// TODO(ROUTE): thêm lưu nháp lên backend (issue #48).
export function useBanNhapLoTrinh(): BanNhap {
  return useSyncExternalStore(dangKy, () => trangThai);
}

/** Bản nháp hiện tại, đọc ngay lúc gọi (dùng trong xử lý bất đồng bộ, nơi state của màn có thể đã cũ). */
export function layBanNhap(): BanNhap {
  return trangThai;
}

export function datBuaAn(buaAn: BuaAnKeHoach[]) {
  capNhat({ ...trangThai, buaAn });
}

let demBua = 0;

/** Thêm một bữa phụ vào bản nháp và trả id của nó; đã đủ số bữa tối đa thì trả `null`. */
export function themBua(): string | null {
  if (trangThai.buaAn.length >= TOI_DA_BUA) return null;
  demBua += 1;
  const id = `bua-them-${demBua}`;
  datBuaAn([...trangThai.buaAn, { id, ten: 'Bữa phụ', gio: '15:00', bat: true }]);
  return id;
}

export function xoaBua(id: string) {
  datBuaAn(trangThai.buaAn.filter((b) => b.id !== id));
}

export function datLichTap(lichTap: LichTapTheoTuan) {
  capNhat({ ...trangThai, lichTap });
}

/** Đưa bản nháp về giá trị ban đầu. */
export function datLaiBanNhap() {
  capNhat(macDinh());
}

import { useSyncExternalStore } from 'react';

const DA_GUI = 'Đã gửi đánh giá cho học viên';
const DA_SUA = 'Đã lưu. Thay đổi về lịch áp dụng từ ngày mai.';
/** Banner đang chờ hiện và lộ trình của nó; `null` là không có. */
let coBanner: { loTrinhId: string; chu: string } | null = null;
const nguoiNghe = new Set<() => void>();

function capNhat(moi: typeof coBanner) {
  coBanner = moi;
  nguoiNghe.forEach((nghe) => nghe());
}

function dangKy(nghe: () => void) {
  nguoiNghe.add(nghe);
  return () => nguoiNghe.delete(nghe);
}

/** Banner ở PT-03 của đúng lộ trình đó sau khi PT-04 mở từ PT-03 gửi đánh giá xong. */
export function datThongBaoDanhGia(loTrinhId: string) {
  capNhat({ loTrinhId, chu: DA_GUI });
}

/** Banner ở PT-03 sau khi PT-06 lưu xong. */
export function datThongBaoSuaKeHoach(loTrinhId: string) {
  capNhat({ loTrinhId, chu: DA_SUA });
}

export function xoaThongBaoDanhGia() {
  capNhat(null);
}

export function datLaiDanhGiaCheckIn() {
  capNhat(null);
}

export function useThongBaoDanhGia(loTrinhId: string | undefined): string | null {
  return useSyncExternalStore(dangKy, () =>
    coBanner !== null && coBanner.loTrinhId === loTrinhId ? coBanner.chu : null,
  );
}

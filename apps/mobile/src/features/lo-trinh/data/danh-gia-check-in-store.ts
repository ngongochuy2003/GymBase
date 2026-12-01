import { useSyncExternalStore } from 'react';

const DA_GUI = 'Đã gửi đánh giá cho học viên';
/** Lộ trình đang có banner chờ hiện; `null` là không có. */
let coBanner: string | null = null;
const nguoiNghe = new Set<() => void>();

function capNhat(moi: string | null) {
  coBanner = moi;
  nguoiNghe.forEach((nghe) => nghe());
}

function dangKy(nghe: () => void) {
  nguoiNghe.add(nghe);
  return () => nguoiNghe.delete(nghe);
}

/** Banner ở PT-03 của đúng lộ trình đó sau khi PT-04 mở từ PT-03 gửi đánh giá xong. */
export function datThongBaoDanhGia(loTrinhId: string) {
  capNhat(loTrinhId);
}

export function xoaThongBaoDanhGia() {
  capNhat(null);
}

export function datLaiDanhGiaCheckIn() {
  capNhat(null);
}

export function useThongBaoDanhGia(loTrinhId: string | undefined): string | null {
  return useSyncExternalStore(dangKy, () =>
    coBanner !== null && coBanner === loTrinhId ? DA_GUI : null,
  );
}

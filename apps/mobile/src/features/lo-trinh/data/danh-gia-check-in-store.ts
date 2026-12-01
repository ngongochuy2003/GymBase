import { useSyncExternalStore } from 'react';

const DA_GUI = 'Đã gửi đánh giá cho học viên';
let thongBao: string | null = null;
const nguoiNghe = new Set<() => void>();

function capNhat(moi: string | null) {
  thongBao = moi;
  nguoiNghe.forEach((nghe) => nghe());
}

function dangKy(nghe: () => void) {
  nguoiNghe.add(nghe);
  return () => nguoiNghe.delete(nghe);
}

/** Banner ở PT-03 sau khi PT-04 hoặc PT-05 gửi đánh giá xong. */
export function datThongBaoDanhGia() {
  capNhat(DA_GUI);
}

export function xoaThongBaoDanhGia() {
  capNhat(null);
}

export function datLaiDanhGiaCheckIn() {
  capNhat(null);
}

export function useThongBaoDanhGia(): string | null {
  return useSyncExternalStore(dangKy, () => thongBao);
}

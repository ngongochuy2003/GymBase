import { useSyncExternalStore } from 'react';

/** Câu thông báo ngắn chờ màn đang hiển thị đọc (toast), `null` khi không có. */
let thongBaoCho: string | null = null;
const nguoiNghe = new Set<() => void>();

function capNhat(moi: string | null) {
  thongBaoCho = moi;
  nguoiNghe.forEach((nghe) => nghe());
}

function dangKy(nghe: () => void) {
  nguoiNghe.add(nghe);
  return () => nguoiNghe.delete(nghe);
}

/** Đặt câu toast sau khi gửi check-in hoặc ghi số đo, để màn quay về hiện. */
export function datThongBaoCheckIn(thongBao: string) {
  capNhat(thongBao);
}

export function xoaThongBao() {
  if (thongBaoCho !== null) capNhat(null);
}

/** Đưa kho về rỗng, dùng giữa các test. */
export function datLaiKhoCheckIn() {
  capNhat(null);
}

export function useThongBaoCheckIn() {
  return useSyncExternalStore(
    dangKy,
    () => thongBaoCho,
    () => thongBaoCho,
  );
}

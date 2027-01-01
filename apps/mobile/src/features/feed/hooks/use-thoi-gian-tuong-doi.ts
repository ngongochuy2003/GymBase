import { useSyncExternalStore } from 'react';
import { formatRelativeTimeVi } from '../api/feed-api';

const NHIP_MS = 30_000;

// Một nhịp cho cả app: mọi nhãn thời gian tính theo cùng một mốc nên bảng tin và chi tiết bài luôn khớp nhau.
let bayGio = new Date();
let nhip: ReturnType<typeof setInterval> | undefined;
const nguoiNghe = new Set<() => void>();

function dangKy(nghe: () => void) {
  nguoiNghe.add(nghe);
  if (!nhip) {
    bayGio = new Date();
    nhip = setInterval(() => {
      bayGio = new Date();
      nguoiNghe.forEach((bao) => bao());
    }, NHIP_MS);
  }
  return () => {
    nguoiNghe.delete(nghe);
    if (nguoiNghe.size === 0) {
      clearInterval(nhip);
      nhip = undefined;
    }
  };
}

/** Nhãn "5 phút trước" tự cập nhật; chỉ vẽ lại khi chữ thật sự đổi. Không có `iso` thì trả `duPhong`. */
export function useThoiGianTuongDoi(iso: string | null | undefined, duPhong = ''): string {
  const lay = () => (iso ? formatRelativeTimeVi(iso, bayGio) : duPhong);
  return useSyncExternalStore(dangKy, lay, lay);
}

import type { ComposerPayload } from '../types';

/** Bài đăng hỏng khi người dùng đã rời màn, để lần mở sau điền lại. Chỉ trong bộ nhớ, mất khi app bị tắt hẳn. */
const theoTaiKhoan = new Map<string, ComposerPayload>();
const nguoiNghe = new Set<() => void>();

export const nhapBaiViet = {
  doc: (taiKhoanId: string) => theoTaiKhoan.get(taiKhoanId),
  giu: (taiKhoanId: string, bai: ComposerPayload) => {
    theoTaiKhoan.set(taiKhoanId, bai);
    nguoiNghe.forEach((nghe) => nghe());
  },
  xoa: (taiKhoanId: string) => void theoTaiKhoan.delete(taiKhoanId),
  /** Báo mỗi khi có bài được giữ lại; trả về hàm thôi nghe. */
  nghe: (viec: () => void) => {
    nguoiNghe.add(viec);
    return () => void nguoiNghe.delete(viec);
  },
};

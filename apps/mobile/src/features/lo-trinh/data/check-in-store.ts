import { useSyncExternalStore } from 'react';
import type { GhiAnhCoThe, GhiCanNang } from '../types';

interface TrangThaiKho {
  /** Cân nặng đã ghi trong phiên này, theo id nhiệm vụ (ghi trực tiếp, không qua PT duyệt, N16). */
  canNang: Readonly<Record<string, GhiCanNang>>;
  /** Ảnh cơ thể đã ghi trong phiên này, theo id nhiệm vụ. */
  anhCoThe: Readonly<Record<string, GhiAnhCoThe>>;
  /** Thông báo ngắn chờ màn đang hiển thị đọc (toast), `null` khi không có. */
  thongBao: string | null;
}

const RONG: TrangThaiKho = {
  canNang: {},
  anhCoThe: {},
  thongBao: null,
};
let trangThai: TrangThaiKho = RONG;
const nguoiNghe = new Set<() => void>();

function capNhat(moi: TrangThaiKho) {
  trangThai = moi;
  nguoiNghe.forEach((nghe) => nghe());
}

function dangKy(nghe: () => void) {
  nguoiNghe.add(nghe);
  return () => nguoiNghe.delete(nghe);
}

/** Thêm hoặc thay một bản ghi vào một trong các nhóm của kho, rồi đặt thông báo cho toast. */
function ghi<K extends 'canNang' | 'anhCoThe'>(
  nhom: K,
  nhiemVuId: string,
  gia: TrangThaiKho[K][string],
  thongBao: string,
) {
  capNhat({ ...trangThai, [nhom]: { ...trangThai[nhom], [nhiemVuId]: gia }, thongBao });
}

/**
 * Kho tạm trong bộ nhớ cho số đo vừa ghi, để danh sách nhiệm vụ cập nhật ngay (mất khi thoát app), và câu toast chờ màn
 * đang hiển thị đọc.
 */
// TODO(ROUTE): thay bằng API ghi cân nặng, ảnh cơ thể (chi_so_co_the, K7) dùng useMutation; bỏ phần số đo của kho này
//   (issue #53).
export function datThongBaoCheckIn(thongBao: string) {
  capNhat({ ...trangThai, thongBao });
}

export function luuCanNang(nhiemVuId: string, canNang: GhiCanNang, thongBao: string) {
  ghi('canNang', nhiemVuId, canNang, thongBao);
}

export function luuAnhCoThe(nhiemVuId: string, anh: GhiAnhCoThe, thongBao: string) {
  ghi('anhCoThe', nhiemVuId, anh, thongBao);
}

export function xoaThongBao() {
  if (trangThai.thongBao !== null) capNhat({ ...trangThai, thongBao: null });
}

/** Đưa kho về rỗng, dùng giữa các test. */
export function datLaiKhoCheckIn() {
  capNhat(RONG);
}

export function useCanNangDaGhi() {
  return useSyncExternalStore(
    dangKy,
    () => trangThai.canNang,
    () => trangThai.canNang,
  );
}

export function useAnhCoTheDaGhi() {
  return useSyncExternalStore(
    dangKy,
    () => trangThai.anhCoThe,
    () => trangThai.anhCoThe,
  );
}

export function useThongBaoCheckIn() {
  return useSyncExternalStore(
    dangKy,
    () => trangThai.thongBao,
    () => trangThai.thongBao,
  );
}

/** Cân nặng đã ghi của một nhiệm vụ trong phiên này. */
export function layCanNang(nhiemVuId: string): GhiCanNang | undefined {
  return trangThai.canNang[nhiemVuId];
}

/** Ảnh cơ thể đã ghi của một nhiệm vụ trong phiên này. */
export function layAnhCoThe(nhiemVuId: string): GhiAnhCoThe | undefined {
  return trangThai.anhCoThe[nhiemVuId];
}

import { useMemo } from 'react';
import { useAnhCoTheDaGhi, useCanNangDaGhi } from '../data/check-in-store';
import { useLoTrinhDaDong } from '../data/dong-lo-trinh-store';
import { taoLichSuMau } from '../data/lich-su-check-in';
import { taoChiTietQuanLyMau, taoDuLieuMau, taoTienDoMau } from '../data/seed';
import type {
  GhiAnhCoThe,
  GhiCanNang,
  LoTrinhCuaToi,
  NhiemVuHomNay,
} from '../types';

/** Áp cân nặng vừa ghi lên nhiệm vụ cân nặng: ghi xong là "đã check" (không qua PT duyệt, N16). */
function apCanNang(nhiemVu: NhiemVuHomNay, ghi: GhiCanNang | undefined): NhiemVuHomNay {
  if (!ghi || nhiemVu.loai !== 'can_nang') return nhiemVu;
  return { ...nhiemVu, trangThai: 'da_check', canNangGhi: ghi };
}

/** Áp ảnh cơ thể vừa ghi lên nhiệm vụ ảnh cơ thể: ghi xong là "đã check" (không qua PT duyệt, N16). */
function apAnhCoThe(nhiemVu: NhiemVuHomNay, ghi: GhiAnhCoThe | undefined): NhiemVuHomNay {
  if (!ghi || nhiemVu.loai !== 'anh_co_the') return nhiemVu;
  return { ...nhiemVu, trangThai: 'da_check', anhCoTheGhi: ghi };
}

/**
 * Nguồn dữ liệu của màn Lộ trình. Hiện trả dữ liệu mẫu đồng bộ (kèm số đo vừa ghi trong phiên); giữ hình dạng của một
 * query để sau đổi sang API mà màn hình không phải sửa.
 */
// TODO(ROUTE): chuyển sang useQuery gọi API lộ trình; thêm isPending, isError, phân trang theo bộ lọc (trạng thái, tháng).
export function useLoTrinh() {
  const canNangDaGhi = useCanNangDaGhi();
  const anhDaGhi = useAnhCoTheDaGhi();
  const daDong = useLoTrinhDaDong();
  const goc = useMemo(() => {
    const homNay = new Date();
    return { homNay, ...taoDuLieuMau(homNay) };
  }, []);
  return useMemo(
    () => ({
      ...goc,
      cuaToi: goc.cuaToi.map((lo): LoTrinhCuaToi => ({
        ...lo,
        nhiemVuHomNay: lo.nhiemVuHomNay.map((nv) =>
          apAnhCoThe(apCanNang(nv, canNangDaGhi[nv.id]), anhDaGhi[nv.id]),
        ),
      })),
      // Lộ trình PT vừa đóng trong phiên: đổi trạng thái và ghi lý do (N28).
      quanLy: goc.quanLy.map((lo) => {
        const dong = daDong[lo.id];
        return dong ? { ...lo, trangThai: dong.trangThai, lyDoDong: dong.lyDo } : lo;
      }),
    }),
    [goc, canNangDaGhi, anhDaGhi, daDong],
  );
}

/** Chi tiết một lộ trình của học viên kèm số liệu tiến độ; trả `null` khi không có lộ trình mang id đó. */
// TODO(ROUTE): chuyển sang useQuery gọi API chi tiết lộ trình theo id; thêm isPending, isError.
export function useChiTietLoTrinh(id: string | undefined) {
  const { homNay, cuaToi } = useLoTrinh();
  return useMemo(() => {
    const loTrinh = cuaToi.find((lo) => lo.id === id);
    return loTrinh ? { homNay, loTrinh, tienDo: taoTienDoMau(loTrinh) } : null;
  }, [homNay, cuaToi, id]);
}

/** Chi tiết một lộ trình ở góc nhìn PT (PT-03); trả `null` khi không có lộ trình mang id đó. */
// TODO(ROUTE): chuyển sang useQuery gọi API chi tiết lộ trình của PT theo id; thêm isPending, isError.
export function useChiTietQuanLy(id: string | undefined) {
  const { homNay, quanLy } = useLoTrinh();
  return useMemo(() => {
    const lo = quanLy.find((l) => l.id === id);
    return lo ? taoChiTietQuanLyMau(lo, homNay) : null;
  }, [homNay, quanLy, id]);
}

/** Lịch sử check-in của một lộ trình học viên (N42); `null` khi không có lộ trình mang id đó. */
export function useLichSuCheckIn(id: string | undefined) {
  const chiTiet = useChiTietLoTrinh(id);
  return useMemo(
    () =>
      chiTiet
        ? {
            loTrinh: chiTiet.loTrinh,
            tienDo: chiTiet.tienDo,
            muc: taoLichSuMau(chiTiet.loTrinh, chiTiet.tienDo, chiTiet.homNay),
          }
        : null,
    [chiTiet],
  );
}

/**
 * Nhiệm vụ cân nặng của một lộ trình: cân nặng đã ghi (nếu có), lần cân gần nhất trước đó và mục tiêu để màn ghi so sánh.
 * `null` khi không tìm thấy hoặc không phải nhiệm vụ cân nặng.
 */
// TODO(ROUTE): chuyển sang useQuery gọi API (chi_so_co_the gần nhất của lộ trình, K7) theo id nhiệm vụ.
export function useNhiemVuCanNang(loTrinhId: string | undefined, nhiemVuId: string | undefined) {
  const { cuaToi } = useLoTrinh();
  return useMemo(() => {
    const loTrinh = cuaToi.find((lo) => lo.id === loTrinhId);
    const nhiemVu = loTrinh?.nhiemVuHomNay.find((nv) => nv.id === nhiemVuId);
    if (!loTrinh || nhiemVu?.loai !== 'can_nang') return null;
    return {
      loTrinh,
      nhiemVu,
      ghi: nhiemVu.canNangGhi,
      lanTruoc: taoTienDoMau(loTrinh).canNang.at(-1),
    };
  }, [cuaToi, loTrinhId, nhiemVuId]);
}

/**
 * Nhiệm vụ ảnh cơ thể của một lộ trình: ảnh đã ghi (nếu có) và ảnh mốc trước để so sánh. `null` khi không tìm thấy hoặc
 * không phải nhiệm vụ ảnh cơ thể.
 */
// TODO(ROUTE): chuyển sang useQuery gọi API (ảnh mốc gần nhất của lộ trình, K7) theo id nhiệm vụ.
export function useNhiemVuAnhCoThe(loTrinhId: string | undefined, nhiemVuId: string | undefined) {
  const { cuaToi } = useLoTrinh();
  return useMemo(() => {
    const loTrinh = cuaToi.find((lo) => lo.id === loTrinhId);
    const nhiemVu = loTrinh?.nhiemVuHomNay.find((nv) => nv.id === nhiemVuId);
    if (!loTrinh || nhiemVu?.loai !== 'anh_co_the') return null;
    return {
      loTrinh,
      nhiemVu,
      ghi: nhiemVu.anhCoTheGhi,
      anhMocTruoc: taoTienDoMau(loTrinh).anhMoc[0],
    };
  }, [cuaToi, loTrinhId, nhiemVuId]);
}

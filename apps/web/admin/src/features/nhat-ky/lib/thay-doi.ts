import { hienGiaTriEnum, TEN_TRUONG } from '../config/nhan-nhat-ky';

export type ThayDoi = { ten: string; truoc: string | null; sau: string | null };

const laDoiTuong = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const hienGiaTri = (value: unknown, dich: (giaTri: string) => string): string | null => {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'boolean') return value ? 'Có' : 'Không';
  if (Array.isArray(value)) {
    return (
      value
        .map((phanTu) => hienGiaTri(phanTu, dich))
        .filter(Boolean)
        .join(', ') || null
    );
  }
  if (typeof value === 'object') return JSON.stringify(value);
  return dich(String(value));
};

/** So dữ liệu trước và sau của một dòng nhật ký, bỏ các trường không đổi. */
export function soSanh(loaiDoiTuong: string, truoc: unknown, sau: unknown): ThayDoi[] {
  const a = laDoiTuong(truoc) ? truoc : {};
  const b = laDoiTuong(sau) ? sau : {};
  return [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .map((khoa) => {
      const dich = (giaTri: string) => hienGiaTriEnum(loaiDoiTuong, khoa, giaTri);
      return {
        ten: TEN_TRUONG[khoa] ?? khoa,
        truoc: hienGiaTri(a[khoa], dich),
        sau: hienGiaTri(b[khoa], dich),
      };
    })
    .filter((thayDoi) => thayDoi.truoc !== thayDoi.sau);
}

const haiSo = (n: number) => String(n).padStart(2, '0');

/** Giờ gửi theo giờ máy, "08:05"; chuỗi hỏng thì rỗng. */
export function dinhDangGio(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${haiSo(d.getHours())}:${haiSo(d.getMinutes())}`;
}

/** Nhãn ngăn ngày trong khung chat: "Hôm nay", "Hôm qua" hoặc "05/12/2026". */
export function nhanNgay(iso: string, bayGio = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const homQua = new Date(bayGio);
  homQua.setDate(bayGio.getDate() - 1);
  if (d.toDateString() === bayGio.toDateString()) return 'Hôm nay';
  if (d.toDateString() === homQua.toDateString()) return 'Hôm qua';
  return `${haiSo(d.getDate())}/${haiSo(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/**
 * Các vị trí cần nhãn ngày trong danh sách xếp mới nhất trước: tin cũ nhất của mỗi ngày (nhãn nằm phía trên tin đó).
 */
export function viTriDauNgay(ngayGuis: readonly string[]): Set<number> {
  const ngay = ngayGuis.map((iso) => new Date(iso).toDateString());
  return new Set(ngay.flatMap((n, i) => (n !== ngay[i + 1] ? [i] : [])));
}

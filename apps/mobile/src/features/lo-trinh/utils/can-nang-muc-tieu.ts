export const CAN_NANG_TOI_THIEU = 20;
export const CAN_NANG_TOI_DA = 300;

/** Mục mà tên chứa "tăng" hoặc "giảm" (ví dụ "Tăng cơ", "Giảm mỡ") thì có cân nặng đầu và đích. */
export function mucTieuCoCanNang(tenMucTieu: string | undefined): boolean {
  const ten = tenMucTieu?.toLowerCase() ?? '';
  return ten.includes('tăng') || ten.includes('giảm');
}

/** Chỉ giữ chữ số và một dấu thập phân (nhận cả dấu phẩy), tối đa 5 ký tự như "100.5". */
export function chuanHoaCanNangDangNhap(chu: string): string {
  const [nguyen = '', ...phanLe] = chu.replace(',', '.').replace(/[^\d.]/g, '').split('.');
  const ghep = phanLe.length > 0 ? `${nguyen}.${phanLe.join('')}` : nguyen;
  return ghep.slice(0, 5);
}

/** Số kg trong khoảng cho phép, hoặc `undefined` khi trống hay không hợp lệ. */
export function docCanNang(chu: string | undefined): number | undefined {
  if (!chu?.trim()) return undefined;
  const so = Number(chu);
  return Number.isFinite(so) && so >= CAN_NANG_TOI_THIEU && so <= CAN_NANG_TOI_DA ? so : undefined;
}

/**
 * Lỗi của hai ô cân nặng. Để trống cả hai thì không có mục tiêu cân nặng; nhập một ô thì phải nhập cả hai và cùng hợp lệ.
 */
export function loiCanNang(hienTai: string, mucTieu: string): string | undefined {
  if (!hienTai.trim() && !mucTieu.trim()) return undefined;
  if (docCanNang(hienTai) === undefined || docCanNang(mucTieu) === undefined) {
    return `Nhập đủ cả hai cân nặng, từ ${CAN_NANG_TOI_THIEU} đến ${CAN_NANG_TOI_DA} kg.`;
  }
  return undefined;
}

export const CAN_NANG_TOI_THIEU = 20;
export const CAN_NANG_TOI_DA = 300;

/** Mục mà tên chứa "tăng" hoặc "giảm" (ví dụ "Tăng cơ", "Giảm mỡ") thì có cân nặng đầu và đích. */
export function mucTieuCoCanNang(tenMucTieu: string | undefined): boolean {
  const ten = tenMucTieu?.toLowerCase() ?? '';
  return ten.includes('tăng') || ten.includes('giảm');
}

/** Chỉ giữ chữ số và một dấu phẩy thập phân (gõ dấu chấm cũng được), tối đa 5 ký tự như "100,5". */
export function chuanHoaCanNangDangNhap(chu: string): string {
  const [nguyen = '', ...phanLe] = chu.replace(/[^\d.,]/g, '').split(/[.,]/);
  const ghep = phanLe.length > 0 ? `${nguyen},${phanLe.join('')}` : nguyen;
  return ghep.slice(0, 5);
}

/** Số kg trong khoảng cho phép (nhận cả dấu phẩy và dấu chấm), hoặc `undefined` khi trống hay không hợp lệ. */
export function docCanNang(chu: string | undefined): number | undefined {
  if (!chu?.trim()) return undefined;
  const so = Number(chu.replace(',', '.'));
  return Number.isFinite(so) && so >= CAN_NANG_TOI_THIEU && so <= CAN_NANG_TOI_DA ? so : undefined;
}

/** Mục tiêu bắt buộc cân nặng đi một chiều, theo mã danh mục (cùng luật với API); mục tiêu khác thì tăng hay giảm đều được. */
const CHIEU_CAN_NANG: Partial<
  Record<string, { dung(tu: number, den: number): boolean; loi: string }>
> = {
  giam_mo: {
    dung: (tu, den) => den < tu,
    loi: 'Mục tiêu giảm mỡ cần cân nặng mục tiêu thấp hơn cân nặng hiện tại.',
  },
  tang_co: {
    dung: (tu, den) => den > tu,
    loi: 'Mục tiêu tăng cơ cần cân nặng mục tiêu cao hơn cân nặng hiện tại.',
  },
};

/**
 * Lỗi của hai ô cân nặng. Để trống cả hai thì không có mục tiêu cân nặng; nhập một ô thì phải nhập cả hai và cùng hợp lệ.
 * `maMucTieu` là mã mục tiêu tập luyện: giảm mỡ, tăng cơ thì cân nặng đích phải đi đúng chiều.
 */
export function loiCanNang(
  hienTai: string,
  mucTieu: string,
  maMucTieu?: string | null,
): string | undefined {
  if (!hienTai.trim() && !mucTieu.trim()) return undefined;
  const tu = docCanNang(hienTai);
  const den = docCanNang(mucTieu);
  if (tu === undefined || den === undefined) {
    return `Nhập đủ cả hai cân nặng, từ ${CAN_NANG_TOI_THIEU} đến ${CAN_NANG_TOI_DA} kg.`;
  }
  const chieu = maMucTieu ? CHIEU_CAN_NANG[maMucTieu] : undefined;
  return chieu && !chieu.dung(tu, den) ? chieu.loi : undefined;
}

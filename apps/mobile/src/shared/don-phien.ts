const viecDon = new Set<() => void>();

/**
 * Đăng ký một việc dọn dữ liệu trong bộ nhớ của người vừa đăng xuất. Dùng cho kho nằm ngoài màn hình: màn bị gỡ (vd thoát app
 * bằng nút Back rồi mở lại) chưa phải là đăng xuất nên không được dọn theo màn.
 */
export function dangKyDonPhien(viec: () => void): void {
  viecDon.add(viec);
}

export function donPhienTrongBoNho(): void {
  viecDon.forEach((viec) => viec());
}

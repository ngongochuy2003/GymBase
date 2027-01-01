/**
 * Bỏ mục trùng khóa khi ghép các trang: danh sách đổi giữa hai lần tải thì một mục có thể nằm ở cả hai trang. Giữ vị trí
 * đầu tiên và bản mới nhất.
 */
export function khuTrung<T>(danhSach: readonly T[], khoa: (muc: T) => string): T[] {
  return [...new Map(danhSach.map((muc) => [khoa(muc), muc])).values()];
}

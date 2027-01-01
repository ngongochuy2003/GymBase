/** Ô vừa gõ rồi xóa trắng coi như chưa nhập. */
const boChuTrong = (_: string, giaTri: unknown) => (giaTri === '' ? undefined : giaTri);

/** Nội dung form thành chữ để so xem có đổi không. */
export function chuSoSanh(noiDung: unknown): string {
  return JSON.stringify(noiDung, boChuTrong);
}

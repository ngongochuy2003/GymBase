/** Thời lượng dạng phút:giây, ví dụ 65 giây là "1:05". */
export function dinhDangThoiLuong(giay: number): string {
  const tron = Math.max(0, Math.round(giay));
  return `${Math.floor(tron / 60)}:${String(tron % 60).padStart(2, '0')}`;
}

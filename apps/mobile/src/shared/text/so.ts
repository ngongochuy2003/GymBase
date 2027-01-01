/** Số hiện cho người dùng: dấu phẩy thập phân, tối đa một chữ số lẻ, không thừa ",0" (68.5 → "68,5", 170 → "170"). */
export function soGon(so: number): string {
  return String(Math.round(so * 10) / 10).replace('.', ',');
}

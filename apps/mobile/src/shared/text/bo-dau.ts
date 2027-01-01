/** Chữ thường, bỏ dấu tiếng Việt, để gõ "ngo" vẫn tìm ra "Ngô", "ba dinh" ra "Phường Ba Đình". */
export function boDau(chu: string): string {
  return chu
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();
}

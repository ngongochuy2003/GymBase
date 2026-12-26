import { formatDate } from '@gymbase/web-shared/lib';

/** API lưu lúc gói hết hiệu lực (đầu ngày hôm sau); người đọc cần ngày cuối cùng còn dùng được. */
export const formatHanGoi = (ngayKetThuc: string) => {
  const thoiDiem = Date.parse(ngayKetThuc);
  return formatDate(Number.isNaN(thoiDiem) ? ngayKetThuc : new Date(thoiDiem - 1).toISOString());
};

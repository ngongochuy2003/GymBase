/** Các loại có hai cấp, mở từng mục để xem mục con. */
const LOAI_NHIEU_CAP = ['khu_vuc'];
export const laNhieuCap = (loai: string) => LOAI_NHIEU_CAP.includes(loai);

export const TINH_TRANG_OPTIONS = [
  { value: 'true', label: 'Đang dùng' },
  { value: 'false', label: 'Đang ẩn' },
];

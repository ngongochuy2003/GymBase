import { taoBoNhan } from '@/core/nhan';

export const TRANG_THAI_LO_TRINH = taoBoNhan({
  dang_hoat_dong: { label: 'Đang chạy', badge: 'success' },
  tam_dung: { label: 'Tạm dừng', badge: 'warning' },
  hoan_thanh: { label: 'Hoàn thành', badge: 'info' },
  that_bai: { label: 'Thất bại', badge: 'destructive' },
});

export const LOAI_LO_TRINH = taoBoNhan({
  don: { label: 'Cá nhân', badge: 'neutral' },
  nhom: { label: 'Nhóm', badge: 'neutral' },
});

export const CO_PT_OPTIONS = [
  { value: 'true', label: 'Có PT' },
  { value: 'false', label: 'Học viên tự tạo' },
];

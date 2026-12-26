import { taoBoNhan } from '@/core/nhan';

export const HOAN_TAT = 'hoan_tat';

export const TRANG_THAI_GUI = taoBoNhan({
  cho_gui: { label: 'Chờ gửi', badge: 'neutral' },
  dang_gui: { label: 'Đang gửi', badge: 'warning' },
  [HOAN_TAT]: { label: 'Đã gửi', badge: 'success' },
});

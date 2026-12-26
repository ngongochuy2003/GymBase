import type { FilterTab } from '@gymbase/web-shared/components';
import { taoBoNhan } from '@/core/nhan';

/** `cho_duyet` là nhóm gồm hồ sơ mới gửi và hồ sơ gửi lại. */
export const TRANG_THAI_MAC_DINH = 'cho_duyet';

export const TRANG_THAI_TABS: readonly FilterTab[] = [
  { value: TRANG_THAI_MAC_DINH, label: 'Chờ duyệt' },
  { value: 'da_xac_minh', label: 'Đã xác minh' },
  { value: 'tu_choi', label: 'Bị từ chối' },
];

export const HINH_THUC = taoBoNhan({
  online: { label: 'Online', badge: 'neutral' },
  offline: { label: 'Trực tiếp', badge: 'neutral' },
  ca_hai: { label: 'Online và trực tiếp', badge: 'neutral' },
});

export const LY_DO_TU_CHOI_GOI_Y = [
  'Chưa có chứng chỉ huấn luyện viên.',
  'Ảnh chứng chỉ mờ, không đọc được.',
  'Chứng chỉ không đúng tên trong hồ sơ.',
  'Phần giới thiệu và kinh nghiệm còn thiếu.',
] as const;

export const LY_DO_THU_HOI_GOI_Y = [
  'Chứng chỉ đã hết hạn.',
  'Bị nhiều học viên báo cáo.',
  'Thông tin trong hồ sơ không đúng sự thật.',
] as const;

import type { BadgeVariant, SelectOption } from '@gymbase/web-shared/ui';

/** Vai trò hệ thống, khớp `AppRoles` của backend (GLOSSARY.md: chỉ `Admin` hoặc `User`). */
export const VAI_TRO = ['Admin', 'User'] as const;
export type VaiTro = (typeof VAI_TRO)[number];

const HIEN_THI: Record<VaiTro, { label: string; badge: BadgeVariant }> = {
  Admin: { label: 'Quản trị', badge: 'primary' },
  User: { label: 'Người dùng', badge: 'neutral' },
};

export const VAI_TRO_OPTIONS: readonly SelectOption[] = VAI_TRO.map((value) => ({
  value,
  label: HIEN_THI[value].label,
}));

/** Vai trò lạ (backend thêm mới mà web chưa cập nhật) hiện nguyên giá trị thay vì vỡ màn. */
export const hienThiVaiTro = (vaiTro: string) =>
  HIEN_THI[vaiTro as VaiTro] ?? { label: vaiTro, badge: 'neutral' as const };

export const TRANG_THAI_OPTIONS: readonly SelectOption[] = [
  { value: 'true', label: 'Đang hoạt động' },
  { value: 'false', label: 'Đã khóa' },
];

import { Users, type LucideIcon } from 'lucide-react';
import type { ComponentType } from 'react';

export const LOGIN_PATH = '/dang-nhap';

type NavItem = {
  path: string;
  label: string;
  icon: LucideIcon;
  /** Trang được tải khi mở, để mỗi màn nằm ở một phần bundle riêng. */
  load(): Promise<{ Component: ComponentType }>;
};

/**
 * Các màn của app quản trị. Thêm màn mới chỉ thêm một dòng ở đây: menu bên trái và bảng route
 * cùng đọc từ danh sách này.
 */
export const NAV_ITEMS: readonly NavItem[] = [
  {
    path: '/tai-khoan',
    label: 'Tài khoản',
    icon: Users,
    load: async () => ({ Component: (await import('@/features/tai-khoan')).TaiKhoanPage }),
  },
];

/** Màn mở sau khi đăng nhập: mục đầu tiên của menu. */
export const HOME_PATH = NAV_ITEMS[0]?.path ?? '/';

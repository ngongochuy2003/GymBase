import {
  Bell,
  ClipboardList,
  FileText,
  Flag,
  History,
  LayoutDashboard,
  List,
  Package,
  ShieldCheck,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type { ViecCho } from '@/features/viec-cho';

export const LOGIN_PATH = '/dang-nhap';
export const SECURITY_PATH = '/bao-mat';

type Page = {
  path: string;
  /** Trang được tải khi mở, để mỗi màn nằm ở một phần bundle riêng. */
  load(): Promise<{ Component: ComponentType }>;
};

export type NavItem = Page & {
  label: string;
  icon: LucideIcon;
  /** Số việc đang chờ hiện cạnh tên màn. */
  badge?(viecCho: ViecCho): number;
};

export type NavGroup = { label?: string; items: readonly NavItem[] };

/**
 * Các màn của app quản trị. Thêm màn mới chỉ thêm một mục ở đây: menu bên trái và bảng route
 * cùng đọc từ danh sách này.
 */
export const NAV_GROUPS: readonly NavGroup[] = [
  {
    items: [
      {
        path: '/tong-quan',
        label: 'Tổng quan',
        icon: LayoutDashboard,
        load: async () => ({ Component: (await import('@/features/tong-quan')).TongQuanPage }),
      },
    ],
  },
  {
    label: 'Người dùng',
    items: [
      {
        path: '/tai-khoan',
        label: 'Tài khoản',
        icon: Users,
        load: async () => ({ Component: (await import('@/features/tai-khoan')).TaiKhoanPage }),
      },
      {
        path: '/duyet-pt',
        label: 'Duyệt PT',
        icon: UserCheck,
        badge: (viecCho) => viecCho.pt_cho_duyet,
        load: async () => ({ Component: (await import('@/features/duyet-pt')).DuyetPtPage }),
      },
    ],
  },
  {
    label: 'Nội dung',
    items: [
      {
        path: '/kiem-duyet',
        label: 'Kiểm duyệt',
        icon: ShieldCheck,
        badge: (viecCho) => viecCho.kiem_duyet,
        load: async () => ({ Component: (await import('@/features/kiem-duyet')).KiemDuyetPage }),
      },
      {
        path: '/bao-cao',
        label: 'Báo cáo',
        icon: Flag,
        badge: (viecCho) => viecCho.bao_cao,
        load: async () => ({ Component: (await import('@/features/bao-cao')).BaoCaoPage }),
      },
      {
        path: '/bai-viet',
        label: 'Bài viết',
        icon: FileText,
        load: async () => ({ Component: (await import('@/features/bai-viet')).BaiVietPage }),
      },
    ],
  },
  {
    label: 'Vận hành',
    items: [
      {
        path: '/danh-muc',
        label: 'Danh mục',
        icon: List,
        load: async () => ({ Component: (await import('@/features/danh-muc')).DanhMucPage }),
      },
      {
        path: '/goi-dich-vu',
        label: 'Gói dịch vụ',
        icon: Package,
        load: async () => ({ Component: (await import('@/features/goi-dich-vu')).GoiDichVuPage }),
      },
      {
        path: '/lo-trinh',
        label: 'Lộ trình',
        icon: ClipboardList,
        load: async () => ({ Component: (await import('@/features/lo-trinh')).LoTrinhPage }),
      },
      {
        path: '/thong-bao',
        label: 'Thông báo',
        icon: Bell,
        load: async () => ({ Component: (await import('@/features/thong-bao')).ThongBaoPage }),
      },
      {
        path: '/nhat-ky',
        label: 'Nhật ký',
        icon: History,
        load: async () => ({ Component: (await import('@/features/nhat-ky')).NhatKyPage }),
      },
    ],
  },
];

/** Các màn không có trong menu: màn chi tiết và màn mở từ khu tài khoản của chính Admin. */
const OTHER_PAGES: readonly Page[] = [
  {
    path: '/tai-khoan/:id',
    load: async () => ({ Component: (await import('@/features/tai-khoan')).ChiTietTaiKhoanPage }),
  },
  {
    path: SECURITY_PATH,
    load: async () => ({ Component: (await import('@/features/bao-mat')).BaoMatPage }),
  },
];

export const PAGES: readonly Page[] = [
  ...NAV_GROUPS.flatMap((group) => group.items),
  ...OTHER_PAGES,
];

/** Màn mở sau khi đăng nhập: mục đầu tiên của menu. */
export const HOME_PATH = NAV_GROUPS[0]?.items[0]?.path ?? '/';

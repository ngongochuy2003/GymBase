import type { Tone } from '@gymbase/web-shared/lib';
import {
  Bell,
  ClipboardList,
  FileText,
  Flag,
  History,
  LayoutDashboard,
  List,
  LockKeyhole,
  LockKeyholeOpen,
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

/** Một khu trên menu: tên, biểu tượng và tông màu dùng chung cho menu và đầu trang. */
export type NavSection = { path: string; label: string; icon: LucideIcon; tone: Tone };

export type NavItem = Page &
  NavSection & {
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
        tone: 'green',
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
        tone: 'blue',
        load: async () => ({ Component: (await import('@/features/tai-khoan')).TaiKhoanPage }),
      },
      {
        path: '/duyet-pt',
        label: 'Duyệt PT',
        icon: UserCheck,
        tone: 'teal',
        badge: (viecCho) => viecCho.pt_cho_duyet,
        load: async () => ({ Component: (await import('@/features/duyet-pt')).DuyetPtPage }),
      },
      {
        path: '/khang-cao',
        label: 'Kháng cáo',
        icon: LockKeyholeOpen,
        tone: 'orange',
        load: async () => ({ Component: (await import('@/features/khang-cao')).KhangCaoPage }),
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
        tone: 'violet',
        badge: (viecCho) => viecCho.kiem_duyet,
        load: async () => ({ Component: (await import('@/features/kiem-duyet')).KiemDuyetPage }),
      },
      {
        path: '/bao-cao',
        label: 'Báo cáo',
        icon: Flag,
        tone: 'orange',
        badge: (viecCho) => viecCho.bao_cao,
        load: async () => ({ Component: (await import('@/features/bao-cao')).BaoCaoPage }),
      },
      {
        path: '/bai-viet',
        label: 'Bài viết',
        icon: FileText,
        tone: 'rose',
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
        tone: 'teal',
        load: async () => ({ Component: (await import('@/features/danh-muc')).DanhMucPage }),
      },
      {
        path: '/goi-dich-vu',
        label: 'Gói dịch vụ',
        icon: Package,
        tone: 'amber',
        load: async () => ({ Component: (await import('@/features/goi-dich-vu')).GoiDichVuPage }),
      },
      {
        path: '/lo-trinh',
        label: 'Lộ trình',
        icon: ClipboardList,
        tone: 'green',
        load: async () => ({ Component: (await import('@/features/lo-trinh')).LoTrinhPage }),
      },
      {
        path: '/thong-bao',
        label: 'Thông báo',
        icon: Bell,
        tone: 'blue',
        load: async () => ({ Component: (await import('@/features/thong-bao')).ThongBaoPage }),
      },
      {
        path: '/nhat-ky',
        label: 'Nhật ký',
        icon: History,
        tone: 'violet',
        load: async () => ({ Component: (await import('@/features/nhat-ky')).NhatKyPage }),
      },
    ],
  },
];

/** Màn bảo mật của chính Admin, mở từ khu tài khoản cuối menu. */
export const SECURITY_SECTION: NavSection = {
  path: SECURITY_PATH,
  label: 'Bảo mật',
  icon: LockKeyhole,
  tone: 'orange',
};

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

const SECTIONS: readonly NavSection[] = [
  ...NAV_GROUPS.flatMap((group) => group.items),
  SECURITY_SECTION,
];

/** Khu chứa một đường dẫn; màn chi tiết thuộc khu của danh sách, ví dụ `/tai-khoan/:id`. */
export const sectionOf = (pathname: string) =>
  SECTIONS.find(({ path }) => pathname === path || pathname.startsWith(`${path}/`));

/** Màn mở sau khi đăng nhập: mục đầu tiên của menu. */
export const HOME_PATH = NAV_GROUPS[0]?.items[0]?.path ?? '/';

/**
 * Cấu hình trang pháp lý. Đổi đơn vị vận hành, email, phiên bản, ngày hiệu lực,
 * thêm tài liệu hay ngôn ngữ thì sửa ở đây; nội dung nằm trong `content/<ngôn ngữ>/<slug>.html`.
 */

/** Giá trị dùng trong nội dung qua `{{tên}}`, ví dụ `{{email}}`. */
export const site = {
  operatorName: 'Ngô Ngọc Huy',
  studioName: 'GymBase Studio',
  email: 'studiogymbase@gmail.com',
  version: 'V1.0',
  /** Ngày hiệu lực (YYYY-MM-DD). Khi nộp app lên cửa hàng, ngày này không được ở tương lai. */
  effectiveDate: '2027-01-01',
};

/** Tài liệu hiện ở trang gốc của mỗi ngôn ngữ. */
export const homeDocument = 'privacy-policy';

/** Ngôn ngữ đầu tiên là mặc định (nằm ở gốc site); `path` là thư mục của ngôn ngữ còn lại. */
export const languages = [
  {
    code: 'vi',
    path: '',
    name: 'Tiếng Việt',
    tocLabel: 'Mục lục',
    effectiveLabel: 'Có hiệu lực từ',
    dateLocale: 'vi-VN',
    dateFormat: { day: '2-digit', month: '2-digit', year: 'numeric' },
  },
  {
    code: 'en',
    path: 'en',
    name: 'English',
    tocLabel: 'Contents',
    effectiveLabel: 'Effective',
    dateLocale: 'en-GB',
    dateFormat: { day: 'numeric', month: 'long', year: 'numeric' },
  },
];

/** Thứ tự ở đây là thứ tự trên thanh điều hướng. `slug` là đường dẫn công khai, đổi là đổi URL. */
export const documents = [
  {
    slug: 'privacy-policy',
    title: { vi: 'Chính sách quyền riêng tư', en: 'Privacy Policy' },
  },
  {
    slug: 'terms-of-service',
    title: { vi: 'Điều khoản sử dụng', en: 'Terms of Service' },
  },
  {
    slug: 'community-guidelines',
    title: { vi: 'Tiêu chuẩn cộng đồng', en: 'Community Guidelines' },
  },
  {
    slug: 'delete-account',
    title: { vi: 'Xóa tài khoản và dữ liệu', en: 'Account and Data Deletion' },
  },
];

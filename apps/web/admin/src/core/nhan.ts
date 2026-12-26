import type { BadgeVariant, SelectOption } from '@gymbase/web-shared/ui';

/** Cách hiện một giá trị enum của API: chữ tiếng Việt và màu của huy hiệu. */
export type Nhan = { label: string; badge: BadgeVariant };

export type BoNhan = {
  /** Dùng cho ô chọn và hàng nút lọc, theo đúng thứ tự khai báo. */
  options: readonly SelectOption[];
  /** Giá trị lạ (backend thêm mới mà web chưa cập nhật) hiện nguyên giá trị thay vì vỡ màn. */
  get(value: string): Nhan;
};

export function taoBoNhan(nhans: Record<string, Nhan>): BoNhan {
  return {
    options: Object.entries(nhans).map(([value, { label }]) => ({ value, label })),
    get: (value) => nhans[value] ?? { label: value, badge: 'neutral' },
  };
}

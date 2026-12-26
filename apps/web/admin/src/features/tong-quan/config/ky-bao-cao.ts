import type { FilterTab } from '@gymbase/web-shared/components';

export const KY_MAC_DINH = 30;

export const KY_OPTIONS: readonly FilterTab[] = [7, KY_MAC_DINH, 90].map((soNgay) => ({
  value: String(soNgay),
  label: `${soNgay} ngày`,
}));

/** Kỳ lấy từ URL; giá trị lạ thì về mặc định. */
export const docKy = (text: string) =>
  KY_OPTIONS.some((option) => option.value === text) ? Number(text) : KY_MAC_DINH;

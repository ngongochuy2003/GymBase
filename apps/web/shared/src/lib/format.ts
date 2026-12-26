const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short' });
const number = new Intl.NumberFormat('vi-VN');

const EMPTY = '—';

const format = (formatter: Intl.DateTimeFormat, iso: string | null | undefined) => {
  if (!iso) return EMPTY;
  const value = new Date(iso);
  return Number.isNaN(value.getTime()) ? EMPTY : formatter.format(value);
};

/** API trả giờ UTC (hậu tố `Z`); hiển thị theo giờ của trình duyệt. */
export const formatDateTime = (iso: string | null | undefined) => format(dateTime, iso);
export const formatDate = (iso: string | null | undefined) => format(date, iso);
export const formatNumber = (value: number) => number.format(value);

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
const relative = new Intl.RelativeTimeFormat('vi-VN', { numeric: 'auto' });
const MINUTE = 60;
const RELATIVE_STEPS = [
  { unit: 'day', seconds: 24 * 60 * MINUTE },
  { unit: 'hour', seconds: 60 * MINUTE },
  { unit: 'minute', seconds: MINUTE },
] as const;

/** Khoảng cách so với hiện tại: "3 ngày trước", "2 giờ trước", dưới một phút là "vừa xong". */
export function formatRelative(iso: string | null | undefined, now = Date.now()) {
  const time = iso ? new Date(iso).getTime() : Number.NaN;
  if (Number.isNaN(time)) return EMPTY;
  const seconds = (time - now) / 1000;
  const step = RELATIVE_STEPS.find((item) => Math.abs(seconds) >= item.seconds);
  if (!step) return 'vừa xong';
  // Tiếng Việt trả "Hôm qua" viết hoa, trong khi chuỗi này hay nằm giữa câu.
  return relative.format(Math.trunc(seconds / step.seconds), step.unit).toLocaleLowerCase('vi');
}

export const formatNumber = (value: number) => number.format(value);

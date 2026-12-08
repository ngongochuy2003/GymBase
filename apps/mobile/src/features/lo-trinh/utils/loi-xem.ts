import { ApiError } from '@/core/api/api-error';

/** Server trả lời là không có hoặc người này không xem được, khác lỗi tải tạm thời. */
export function laKhongXemDuoc(loi: unknown): boolean {
  return loi instanceof ApiError && (loi.status === 403 || loi.status === 404);
}
